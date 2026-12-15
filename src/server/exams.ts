import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { claimBlobUpload, readUpload, removeStored, saveTaskFile } from "./files";
import type { Exam, ExamFile } from "@/lib/types";

/** Most papers Mum can keep for one exam and subject. */
const MAX_FILES_PER_SUBJECT = 30;
/** Most files in one upload. */
const MAX_FILES_PER_UPLOAD = 10;

type StoredUpload = { pathname: string; name: string; kind: "IMAGE" | "PDF" };

function tidyName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

export async function listExams(): Promise<Exam[]> {
  const exams = await prisma.exam.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, _count: { select: { tasks: { where: { isImportant: true } }, files: true } } },
  });
  return exams.map((exam) => ({ id: exam.id, name: exam.name, taskCount: exam._count.tasks, fileCount: exam._count.files }));
}

function duplicate(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createExam(name: string) {
  const tidy = tidyName(name);
  const existing = await prisma.exam.findFirst({ where: { name: { equals: tidy, mode: "insensitive" } } });
  if (existing) throw new ApiError(409, "That exam is already on the list");
  const last = await prisma.exam.aggregate({ _max: { sortOrder: true } });
  try {
    await prisma.exam.create({ data: { name: tidy, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
  } catch (error) {
    if (duplicate(error)) throw new ApiError(409, "That exam is already on the list");
    throw error;
  }
  return listExams();
}

export async function renameExam(id: string, name: string) {
  const tidy = tidyName(name);
  const existing = await prisma.exam.findFirst({ where: { name: { equals: tidy, mode: "insensitive" }, NOT: { id } } });
  if (existing) throw new ApiError(409, "That exam is already on the list");
  try {
    await prisma.exam.update({ where: { id }, data: { name: tidy } });
  } catch (error) {
    if (duplicate(error)) throw new ApiError(409, "That exam is already on the list");
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") throw new ApiError(404, "Exam not found");
    throw error;
  }
  return listExams();
}

/** Removes an exam and its papers. Its starred tasks stay, under "No exam yet". */
export async function deleteExam(id: string) {
  const exam = await prisma.exam.findUnique({ where: { id }, include: { files: { select: { filePath: true } } } });
  if (!exam) throw new ApiError(404, "Exam not found");
  await prisma.exam.delete({ where: { id } });
  await Promise.all(exam.files.map((file) => removeStored(file.filePath)));
  return listExams();
}

export async function listExamFiles(examId: string): Promise<ExamFile[]> {
  const files = await prisma.examFile.findMany({
    where: { examId },
    omit: { content: true },
    include: { subject: { select: { id: true, name: true, sortOrder: true } } },
    orderBy: [{ subject: { sortOrder: "asc" } }, { createdAt: "desc" }],
  });
  return files.map((file) => ({
    id: file.id,
    examId: file.examId,
    fileName: file.fileName,
    fileType: file.fileType,
    kind: file.kind,
    sizeBytes: file.sizeBytes,
    url: `/api/files/${file.id}`,
    subject: { id: file.subject.id, name: file.subject.name },
  }));
}

/** Saves Mum's papers for an exam and subject: sent directly, or already uploaded to Blob storage. */
export async function addExamFiles(examId: string, subjectId: string, images: File[], pdfs: File[], stored: StoredUpload[]) {
  const [exam, subject] = await Promise.all([
    prisma.exam.findUnique({ where: { id: examId } }),
    prisma.subject.findUnique({ where: { id: subjectId } }),
  ]);
  if (!exam) throw new ApiError(404, "Exam not found");
  if (!subject) throw new ApiError(422, "Choose a subject", { subjectId: "Choose a subject" });
  if ((images.length > 0 || pdfs.length > 0) && stored.length > 0) throw new ApiError(400, "Send each file once");
  const adding = stored.length > 0 ? stored.length : images.length + pdfs.length;
  if (adding === 0) throw new ApiError(400, "Choose a PDF or picture to upload");
  if (adding > MAX_FILES_PER_UPLOAD) throw new ApiError(400, `Upload up to ${MAX_FILES_PER_UPLOAD} files at a time`);
  const already = await prisma.examFile.count({ where: { examId, subjectId } });
  if (already + adding > MAX_FILES_PER_SUBJECT) {
    throw new ApiError(400, `${exam.name} ${subject.name} can keep up to ${MAX_FILES_PER_SUBJECT} files. Remove some first.`);
  }

  const folder = `exam-${examId}`;
  const saved: Prisma.ExamFileCreateManyInput[] = [];
  try {
    if (stored.length > 0) {
      for (const item of stored) {
        const file = await claimBlobUpload(item);
        saved.push({ examId, subjectId, ...file });
      }
    } else {
      for (const [list, kind] of [
        [images, "IMAGE"],
        [pdfs, "PDF"],
      ] as const) {
        for (const file of list) {
          const parsed = await readUpload(file, kind === "IMAGE" ? "image" : "pdf");
          const kept = await saveTaskFile(folder, parsed.name, parsed.bytes, parsed.mime);
          saved.push({ examId, subjectId, kind, ...kept });
        }
      }
    }
    await prisma.examFile.createMany({ data: saved });
  } catch (error) {
    await Promise.all(saved.map((file) => removeStored(file.filePath)));
    throw error;
  }
  return listExamFiles(examId);
}

export async function deleteExamFile(examId: string, fileId: string) {
  const file = await prisma.examFile.findFirst({ where: { id: fileId, examId } });
  if (!file) throw new ApiError(404, "File not found");
  await prisma.examFile.delete({ where: { id: file.id } });
  await removeStored(file.filePath);
  return listExamFiles(examId);
}


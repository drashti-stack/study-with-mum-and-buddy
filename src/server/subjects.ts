import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { removeStored, removeTaskFolder } from "./files";

function tidyName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

export async function listSubjects() {
  const subjects = await prisma.subject.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, _count: { select: { tasks: true } } },
  });
  return subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    taskCount: subject._count.tasks,
  }));
}

export async function createSubject(name: string) {
  const tidy = tidyName(name);
  const existing = await prisma.subject.findFirst({
    where: { name: { equals: tidy, mode: "insensitive" } },
  });
  if (existing) throw new ApiError(409, "That subject is already on the list");
  const last = await prisma.subject.aggregate({ _max: { sortOrder: true } });
  try {
    const subject = await prisma.subject.create({
      data: { name: tidy, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    });
    return { id: subject.id, name: subject.name, taskCount: 0 };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "That subject is already on the list");
    }
    throw error;
  }
}

export async function deleteSubject(id: string, withTasks: boolean) {
  const subject = await prisma.subject.findUnique({
    where: { id },
    include: { tasks: { select: { id: true, attachments: { select: { filePath: true } } } } },
  });
  if (!subject) throw new ApiError(404, "Subject not found");
  const taskIds = subject.tasks.map((task) => task.id);
  const filePaths = subject.tasks.flatMap((task) => task.attachments.map((item) => item.filePath));
  if (taskIds.length > 0 && !withTasks) {
    const label = taskIds.length === 1 ? "1 task" : `${taskIds.length} tasks`;
    throw new ApiError(409, `${subject.name} still has ${label}. Confirm to remove those tasks too.`);
  }
  const examFiles = await prisma.examFile.findMany({ where: { subjectId: id }, select: { filePath: true } });
  await prisma.$transaction(async (tx) => {
    if (taskIds.length > 0) {
      await tx.task.deleteMany({ where: { subjectId: id } });
    }
    await tx.subject.delete({ where: { id } });
  });
  await Promise.all([...filePaths, ...examFiles.map((file) => file.filePath)].map((filePath) => removeStored(filePath)));
  await Promise.all(taskIds.map((taskId) => removeTaskFolder(taskId)));
}

import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { assertSameOrigin, handleError } from "@/server/errors";
import { createExam, listExams } from "@/server/exams";
import { examSchema } from "@/server/validators";

export async function GET() {
  try {
    await requireUser();
    // Starred tasks without an exam yet (starred before exams existed) get their own tab.
    const [exams, unassigned] = await Promise.all([listExams(), prisma.task.count({ where: { isImportant: true, examId: null } })]);
    return NextResponse.json({ exams, unassigned });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { name } = examSchema.parse(await request.json());
    return NextResponse.json({ exams: await createExam(name) }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

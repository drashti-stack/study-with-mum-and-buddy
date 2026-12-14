import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { prisma } from "@/server/db";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { templateSchema } from "@/server/validators";
import type { TaskTemplate } from "@/lib/types";

async function list(): Promise<TaskTemplate[]> {
  const items = await prisma.taskTemplate.findMany({ include: { subject: true }, orderBy: { name: "asc" } });
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    title: item.title,
    description: item.description,
    type: item.type,
    subjectId: item.subjectId,
    subjectName: item.subject.name,
    isImportant: item.isImportant,
    timerMinutes: item.timerMinutes,
  }));
}

export async function GET() {
  try {
    await requireMother();
    return NextResponse.json({ templates: await list() });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const input = templateSchema.parse(await request.json());
    const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
    if (!subject) throw new ApiError(422, "Choose a valid subject");
    await prisma.taskTemplate.create({ data: input });
    return NextResponse.json({ templates: await list() }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

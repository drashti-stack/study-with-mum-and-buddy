import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { createSubject, listSubjects } from "@/server/subjects";
import { subjectSchema } from "@/server/validators";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ subjects: await listSubjects() });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const body = await request.json();
    const input = subjectSchema.parse(body);
    const subject = await createSubject(input.name);
    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

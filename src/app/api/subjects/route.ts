import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/lib/auth";
import { assertSameOrigin, handleError } from "@/lib/errors";
import { createSubject, listSubjects } from "@/lib/subjects";
import { subjectSchema } from "@/lib/validators";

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

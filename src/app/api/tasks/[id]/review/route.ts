import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { reviewTask } from "@/server/tasks";
import { reviewSchema } from "@/server/validators";

type Context = { params: Promise<{ id: string }> };

/** Mum looks at the photo: "Looks good", or "Please redo" with a note. */
export async function POST(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const input = reviewSchema.parse(await request.json());
    return NextResponse.json({ task: await reviewTask(id, input.decision, input.note) });
  } catch (error) {
    return handleError(error);
  }
}

import { NextResponse } from "next/server";
import { requireChild } from "@/lib/auth";
import { assertSameOrigin, handleError } from "@/lib/errors";
import { setCompletion } from "@/lib/tasks";
import { completeSchema } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    const child = await requireChild();
    const { id } = await context.params;
    const input = completeSchema.parse(await request.json());
    const task = await setCompletion(id, child.id, input.action);
    return NextResponse.json({ task });
  } catch (error) {
    return handleError(error);
  }
}

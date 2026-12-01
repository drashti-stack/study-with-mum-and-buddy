import { NextResponse } from "next/server";
import { requireChild } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { setCompletion } from "@/server/tasks";
import { completeSchema } from "@/server/validators";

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

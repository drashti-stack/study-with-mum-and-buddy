import { NextResponse } from "next/server";
import { requireMother, requireUser } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { deleteTask, getTask, updateTask } from "@/server/tasks";
import { taskSchema } from "@/server/validators";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    return NextResponse.json({ task: await getTask(id) });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const body = await request.json();
    const input = taskSchema.parse(body);
    return NextResponse.json({ task: await updateTask(id, input) });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    await deleteTask(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}

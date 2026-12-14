import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { copyTask } from "@/server/tasks";
import { copySchema } from "@/server/validators";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const { id } = await context.params;
    const { dates } = copySchema.parse(await request.json());
    return NextResponse.json({ copies: await copyTask(id, dates) });
  } catch (error) {
    return handleError(error);
  }
}

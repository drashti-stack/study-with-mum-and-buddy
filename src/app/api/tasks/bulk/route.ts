import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { assertSameOrigin, handleError } from "@/server/errors";
import { bulkTasks } from "@/server/tasks";
import { bulkSchema } from "@/server/validators";

/** Move several tasks to one date, or delete them. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    const input = bulkSchema.parse(await request.json());
    return NextResponse.json({ count: await bulkTasks(input.ids, input.action, input.date) });
  } catch (error) {
    return handleError(error);
  }
}

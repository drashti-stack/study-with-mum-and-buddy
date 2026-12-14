import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleError } from "@/server/errors";
import { childRewards, getChildId } from "@/server/tasks";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json(await childRewards(await getChildId()));
  } catch (error) {
    return handleError(error);
  }
}

import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { handleError } from "@/server/errors";
import { progressReport } from "@/server/tasks";

export async function GET() {
  try {
    await requireMother();
    return NextResponse.json(await progressReport());
  } catch (error) {
    return handleError(error);
  }
}

import { NextResponse } from "next/server";
import { requireMother } from "@/lib/auth";
import { handleError } from "@/lib/errors";
import { progressReport } from "@/lib/tasks";

export async function GET() {
  try {
    await requireMother();
    return NextResponse.json(await progressReport());
  } catch (error) {
    return handleError(error);
  }
}

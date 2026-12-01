import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { handleError } from "@/server/errors";
import { blobEnabled } from "@/server/files";

export async function GET() {
  try {
    await requireMother();
    return NextResponse.json({ blob: blobEnabled() });
  } catch (error) {
    return handleError(error);
  }
}

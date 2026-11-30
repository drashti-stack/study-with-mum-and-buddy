import { NextResponse } from "next/server";
import { requireMother } from "@/lib/auth";
import { handleError } from "@/lib/errors";
import { blobEnabled } from "@/lib/files";

export async function GET() {
  try {
    await requireMother();
    return NextResponse.json({ blob: blobEnabled() });
  } catch (error) {
    return handleError(error);
  }
}

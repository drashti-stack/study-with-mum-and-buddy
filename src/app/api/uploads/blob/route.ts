import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { requireMother } from "@/server/auth";
import { ApiError, assertSameOrigin, handleError } from "@/server/errors";
import { blobEnabled } from "@/server/files";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireMother();
    if (!blobEnabled()) throw new ApiError(400, "File storage is not configured");
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("uploads/") || pathname.includes("..")) {
          throw new ApiError(400, "That file could not be saved");
        }
        return {
          allowedContentTypes: TYPES,
          maximumSizeInBytes: 10 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error);
  }
}

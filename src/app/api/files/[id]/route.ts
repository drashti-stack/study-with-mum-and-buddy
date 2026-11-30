import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handleError } from "@/lib/errors";
import { readStoredBytes } from "@/lib/files";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    const attachment = await prisma.attachment.findUnique({ where: { id } });
    if (!attachment) throw new ApiError(404, "File not found");
    const bytes = await readStoredBytes(attachment.filePath);
    if (!bytes) throw new ApiError(404, "File not found");
    const safeName = attachment.fileName.replace(/["\r\n]/g, "");
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": attachment.fileType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

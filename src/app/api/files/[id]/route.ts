import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { ApiError, handleError } from "@/server/errors";
import { readStoredBytes } from "@/server/files";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    // A task's picture or PDF, or one of Mum's exam papers.
    const attachment = (await prisma.attachment.findUnique({ where: { id } })) ?? (await prisma.examFile.findUnique({ where: { id } }));
    if (!attachment) throw new ApiError(404, "File not found");
    const bytes = attachment.content ? Buffer.from(attachment.content) : await readStoredBytes(attachment.filePath);
    if (!bytes) throw new ApiError(404, "File not found");
    const safeName = attachment.fileName.replace(/["\r\n]/g, "");
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": attachment.fileType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

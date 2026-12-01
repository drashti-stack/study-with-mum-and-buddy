import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { ApiError } from "./errors";

const BLOB_PREFIX = "vercel-blob:";

export const LIMITS = {
  imageBytes: 5 * 1024 * 1024,
  pdfBytes: 10 * 1024 * 1024,
  // Vercel rejects function request bodies over 4.5 MB. Direct uploads stay under that.
  directBytes: 4 * 1024 * 1024,
  maxImages: 8,
  maxPdfs: 3,
};

const DB_FILE = "db";

const MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
};

export function blobEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function storageRoot() {
  return path.join(process.cwd(), "storage");
}

export function resolveStored(relativePath: string) {
  const root = path.resolve(storageRoot());
  const full = path.resolve(root, relativePath);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new ApiError(400, "Invalid file path");
  }
  return full;
}

export function sniffMime(buffer: Buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "image/png";
  }
  const head = buffer.subarray(0, 6).toString("ascii");
  if (head === "GIF87a" || head === "GIF89a") return "image/gif";
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  return null;
}

export function safeFileName(name: string) {
  const base = path.basename(name).replace(/[^\w.\- ()]+/g, "").trim();
  return (base || "file").slice(0, 120);
}

export async function saveTaskFile(taskId: string, originalName: string, bytes: Buffer, mime: string) {
  const ext = MIME_EXT[mime];
  if (!ext) throw new ApiError(400, "That file type is not allowed");
  const filename = `${crypto.randomUUID()}${ext}`;
  const meta: {
    fileName: string;
    fileType: string;
    sizeBytes: number;
    content: Uint8Array<ArrayBuffer> | null;
  } = {
    fileName: safeFileName(originalName),
    fileType: mime,
    sizeBytes: bytes.length,
    content: null,
  };
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(path.posix.join("uploads", taskId, filename), bytes, {
      access: "private",
      contentType: mime,
      addRandomSuffix: false,
    });
    return { ...meta, filePath: `${BLOB_PREFIX}${blob.pathname}` };
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return { ...meta, filePath: DB_FILE, content: copy };
}

export async function claimBlobUpload(input: { pathname: string; name: string; kind: "IMAGE" | "PDF" }) {
  if (!blobEnabled()) throw new ApiError(400, "File storage is not configured");
  if (!input.pathname.startsWith("uploads/") || input.pathname.includes("..")) {
    throw new ApiError(400, "That file could not be saved");
  }
  const { head } = await import("@vercel/blob");
  const meta = await head(input.pathname).catch(() => null);
  if (!meta) throw new ApiError(400, "That file could not be saved");
  const isImage = meta.contentType.startsWith("image/");
  const isPdf = meta.contentType === "application/pdf";
  if (input.kind === "IMAGE" && (!isImage || meta.contentType === "image/svg+xml")) {
    throw new ApiError(400, "Images must be a JPG, PNG, WEBP, or GIF");
  }
  if (input.kind === "PDF" && !isPdf) throw new ApiError(400, "Documents must be a PDF");
  const max = input.kind === "IMAGE" ? LIMITS.imageBytes : LIMITS.pdfBytes;
  if (meta.size > max) {
    throw new ApiError(400, input.kind === "IMAGE" ? "Each image must be 5 MB or smaller" : "Each PDF must be 10 MB or smaller");
  }
  return {
    filePath: `${BLOB_PREFIX}${meta.pathname}`,
    fileName: safeFileName(input.name),
    fileType: meta.contentType,
    sizeBytes: meta.size,
    kind: input.kind,
  };
}

export function isDatabaseFile(filePath: string) {
  return filePath === DB_FILE;
}

export async function readStoredBytes(filePath: string) {
  if (isDatabaseFile(filePath)) return null;
  if (filePath.startsWith(BLOB_PREFIX)) {
    const { get } = await import("@vercel/blob");
    const result = await get(filePath.slice(BLOB_PREFIX.length), { access: "private" }).catch(() => null);
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  }
  return fs.readFile(resolveStored(filePath)).catch(() => null);
}

export async function removeStored(relativePath: string) {
  if (isDatabaseFile(relativePath)) return;
  if (relativePath.startsWith(BLOB_PREFIX)) {
    const { del } = await import("@vercel/blob");
    await del(relativePath.slice(BLOB_PREFIX.length)).catch(() => undefined);
    return;
  }
  await fs.rm(resolveStored(relativePath), { force: true });
}

export async function removeTaskFolder(taskId: string) {
  await fs.rm(resolveStored(path.posix.join("uploads", taskId)), { recursive: true, force: true }).catch(() => undefined);
  if (!blobEnabled()) return;
  const { del, list } = await import("@vercel/blob");
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: `uploads/${taskId}/`, cursor, limit: 1000 });
    if (page.blobs.length > 0) await del(page.blobs.map((blob) => blob.url)).catch(() => undefined);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
}

export function readUpload(file: File, expected: "image" | "pdf") {
  return file.arrayBuffer().then((buffer) => {
    const bytes = Buffer.from(buffer);
    if (bytes.length === 0) throw new ApiError(400, "Empty files are not allowed");
    const mime = sniffMime(bytes);
    const isImage = mime?.startsWith("image/") ?? false;
    const isPdf = mime === "application/pdf";
    const cap = blobEnabled()
      ? expected === "image"
        ? LIMITS.imageBytes
        : LIMITS.pdfBytes
      : LIMITS.directBytes;
    const mb = cap / (1024 * 1024);
    if (expected === "image") {
      if (!isImage) throw new ApiError(400, `${file.name || "An image"} must be a JPG, PNG, WEBP, or GIF`);
      if (bytes.length > cap) throw new ApiError(400, `Each image must be ${mb} MB or smaller`);
    } else {
      if (!isPdf) throw new ApiError(400, `${file.name || "A document"} must be a PDF`);
      if (bytes.length > cap) throw new ApiError(400, `Each PDF must be ${mb} MB or smaller`);
    }
    return { bytes, mime: mime!, name: file.name || (expected === "pdf" ? "document.pdf" : "image") };
  });
}

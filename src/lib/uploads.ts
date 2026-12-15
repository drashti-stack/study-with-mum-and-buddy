"use client";

import { upload } from "@vercel/blob/client";

function uploadPath(name: string) {
  const clean = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "file";
  return `uploads/${crypto.randomUUID()}-${clean}`;
}

/**
 * Puts Mum's files on a form: sent with the form, or (when Blob storage is on) uploaded
 * first and sent as a "stored" list, since big files can't go through the server.
 */
export async function addFilesToForm(form: FormData, files: File[], useBlob: boolean) {
  const isPdf = (file: File) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!useBlob) {
    for (const file of files) form.append(isPdf(file) ? "pdfs" : "images", file);
    return;
  }
  const stored: { pathname: string; name: string; kind: "IMAGE" | "PDF" }[] = [];
  for (const file of files) {
    const pdf = isPdf(file);
    const blob = await upload(uploadPath(file.name), file, {
      access: "private",
      handleUploadUrl: "/api/uploads/blob",
      contentType: pdf ? "application/pdf" : file.type || "image/jpeg",
      multipart: file.size > 4 * 1024 * 1024,
    });
    stored.push({ pathname: blob.pathname, name: file.name, kind: pdf ? "PDF" : "IMAGE" });
  }
  form.set("stored", JSON.stringify(stored));
}

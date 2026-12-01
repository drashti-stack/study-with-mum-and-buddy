-- Store uploaded pictures and PDFs in the database when Vercel Blob is not configured.
ALTER TABLE "task_attachments" ADD COLUMN "content" BYTEA;

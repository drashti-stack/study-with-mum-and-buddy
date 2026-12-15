-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "exam_id" TEXT;

-- CreateTable
CREATE TABLE "exams" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_files" (
    "id" TEXT NOT NULL,
    "exam_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "file_path" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_type" TEXT NOT NULL,
    "kind" "AttachmentKind" NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "content" BYTEA,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "exams_name_key" ON "exams"("name");

-- CreateIndex
CREATE INDEX "exam_files_exam_id_idx" ON "exam_files"("exam_id");

-- CreateIndex
CREATE INDEX "exam_files_subject_id_idx" ON "exam_files"("subject_id");

-- CreateIndex
CREATE INDEX "tasks_exam_id_idx" ON "tasks"("exam_id");

-- AddForeignKey
ALTER TABLE "exam_files" ADD CONSTRAINT "exam_files_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_files" ADD CONSTRAINT "exam_files_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Starting exams; Mum can rename, add or remove them in Settings.
INSERT INTO "exams" ("id", "name", "sort_order") VALUES
  ('exam_fa1', 'FA1', 1),
  ('exam_fa2', 'FA2', 2),
  ('exam_sa1', 'SA1', 3),
  ('exam_fa3', 'FA3', 4),
  ('exam_fa4', 'FA4', 5),
  ('exam_sa2', 'SA2', 6);

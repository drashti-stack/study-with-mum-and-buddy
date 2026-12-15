-- CBSE has FA1, FA2, SA1 and SA2. Remove the extra starting exams FA3 and FA4,
-- unless Mum has already used them for starred tasks or papers.
DELETE FROM "exams" e
WHERE e."id" IN ('exam_fa3', 'exam_fa4')
  AND NOT EXISTS (SELECT 1 FROM "tasks" t WHERE t."exam_id" = e."id")
  AND NOT EXISTS (SELECT 1 FROM "exam_files" f WHERE f."exam_id" = e."id");

-- Keep the four in order.
UPDATE "exams" SET "sort_order" = 1 WHERE "id" = 'exam_fa1';
UPDATE "exams" SET "sort_order" = 2 WHERE "id" = 'exam_fa2';
UPDATE "exams" SET "sort_order" = 3 WHERE "id" = 'exam_sa1';
UPDATE "exams" SET "sort_order" = 4 WHERE "id" = 'exam_sa2';

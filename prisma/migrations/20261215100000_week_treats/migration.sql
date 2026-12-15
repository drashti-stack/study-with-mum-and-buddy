-- AlterEnum
ALTER TYPE "RewardKind" ADD VALUE 'WEEK';

-- AlterTable
ALTER TABLE "rewards" ADD COLUMN     "start_date" DATE,
ADD COLUMN     "end_date" DATE;

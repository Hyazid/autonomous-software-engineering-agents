-- AlterTable
ALTER TABLE "ImplementationPlan" ADD COLUMN     "validation" JSONB;

-- AlterTable
ALTER TABLE "PlanStep" ADD COLUMN     "acceptanceCriteriaCoverage" JSONB,
ADD COLUMN     "newFiles" TEXT[] DEFAULT ARRAY[]::TEXT[];

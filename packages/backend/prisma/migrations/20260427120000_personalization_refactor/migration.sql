-- Personalization refactor — per-student adaptations, StudentDocument, teacherNotes, profile reduction
--
-- This migration performs irreversible data cleanup before applying schema changes.
-- Counts are emitted via RAISE NOTICE so the operator sees what was wiped.

-- ─── Pre-flight data cleanup ────────────────────────────────────────
DO $$
DECLARE
    orphan_count INTEGER;
    retired_adaptation_count INTEGER;
    retired_profile_assignment_count INTEGER;
    retired_profile_count INTEGER;
BEGIN
    -- 1. Orphan adaptations (studentId IS NULL) — invalid under new schema
    SELECT COUNT(*) INTO orphan_count FROM "Adaptation" WHERE "studentId" IS NULL;
    DELETE FROM "Adaptation" WHERE "studentId" IS NULL;
    RAISE NOTICE 'Personalization refactor: deleted % orphan adaptations (studentId IS NULL)', orphan_count;

    -- 2. Adaptations referencing retired profile types (AUTISM/ESL/VISUAL/HEARING)
    SELECT COUNT(*) INTO retired_adaptation_count
    FROM "Adaptation"
    WHERE "profileType"::text IN ('AUTISM', 'ESL', 'VISUAL', 'HEARING');
    DELETE FROM "Adaptation"
    WHERE "profileType"::text IN ('AUTISM', 'ESL', 'VISUAL', 'HEARING');
    RAISE NOTICE 'Personalization refactor: deleted % adaptations for retired profile types', retired_adaptation_count;

    -- 3. StudentProfile assignments to retired profile types
    SELECT COUNT(*) INTO retired_profile_assignment_count
    FROM "StudentProfile" sp
    JOIN "LearnerProfile" lp ON lp.id = sp."profileId"
    WHERE lp."type"::text IN ('AUTISM', 'ESL', 'VISUAL', 'HEARING');
    DELETE FROM "StudentProfile"
    WHERE "profileId" IN (
        SELECT id FROM "LearnerProfile"
        WHERE "type"::text IN ('AUTISM', 'ESL', 'VISUAL', 'HEARING')
    );
    RAISE NOTICE 'Personalization refactor: deleted % StudentProfile assignments for retired profile types', retired_profile_assignment_count;

    -- 4. LearnerProfile rows for retired types
    SELECT COUNT(*) INTO retired_profile_count
    FROM "LearnerProfile"
    WHERE "type"::text IN ('AUTISM', 'ESL', 'VISUAL', 'HEARING');
    DELETE FROM "LearnerProfile"
    WHERE "type"::text IN ('AUTISM', 'ESL', 'VISUAL', 'HEARING');
    RAISE NOTICE 'Personalization refactor: deleted % LearnerProfile rows for retired profile types', retired_profile_count;
END $$;

-- ─── Schema changes ─────────────────────────────────────────────────

-- CreateEnum
CREATE TYPE "StudentDocumentCategory" AS ENUM ('ASSESSMENT', 'IEP', 'MEDICAL', 'BEHAVIORAL', 'WORK_SAMPLE', 'OTHER');

-- CreateEnum
CREATE TYPE "ExtractionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- AlterEnum: shrink ProfileType to (DYSLEXIA, ADHD)
BEGIN;
CREATE TYPE "ProfileType_new" AS ENUM ('DYSLEXIA', 'ADHD');
ALTER TABLE "LearnerProfile" ALTER COLUMN "type" TYPE "ProfileType_new" USING ("type"::text::"ProfileType_new");
ALTER TABLE "Adaptation" ALTER COLUMN "profileType" TYPE "ProfileType_new" USING ("profileType"::text::"ProfileType_new");
ALTER TYPE "ProfileType" RENAME TO "ProfileType_old";
ALTER TYPE "ProfileType_new" RENAME TO "ProfileType";
DROP TYPE "ProfileType_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "Adaptation" DROP CONSTRAINT "Adaptation_studentId_fkey";

-- AlterTable
ALTER TABLE "Adaptation" ADD COLUMN     "personalContext" JSONB,
ALTER COLUMN "profileType" DROP NOT NULL,
ALTER COLUMN "studentId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "teacherNotes" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "StudentDocument" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "originalFileUrl" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "category" "StudentDocumentCategory" NOT NULL DEFAULT 'OTHER',
    "extractedText" JSONB,
    "extractionStatus" "ExtractionStatus" NOT NULL DEFAULT 'PENDING',
    "extractionError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudentDocument_studentId_idx" ON "StudentDocument"("studentId");

-- CreateIndex
CREATE INDEX "StudentDocument_uploadedById_idx" ON "StudentDocument"("uploadedById");

-- CreateIndex
CREATE INDEX "Adaptation_lessonId_studentId_idx" ON "Adaptation"("lessonId", "studentId");

-- AddForeignKey
ALTER TABLE "StudentDocument" ADD CONSTRAINT "StudentDocument_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentDocument" ADD CONSTRAINT "StudentDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Adaptation" ADD CONSTRAINT "Adaptation_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

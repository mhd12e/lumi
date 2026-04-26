-- CreateTable (before dropping classId so we can migrate data)
CREATE TABLE "ClassStudent" (
    "studentId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,

    CONSTRAINT "ClassStudent_pkey" PRIMARY KEY ("studentId","classId")
);

-- CreateIndex
CREATE INDEX "ClassStudent_classId_idx" ON "ClassStudent"("classId");

-- CreateIndex
CREATE INDEX "ClassStudent_studentId_idx" ON "ClassStudent"("studentId");

-- AddForeignKey
ALTER TABLE "ClassStudent" ADD CONSTRAINT "ClassStudent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassStudent" ADD CONSTRAINT "ClassStudent_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate existing data: copy Student.classId into ClassStudent junction table
INSERT INTO "ClassStudent" ("studentId", "classId")
SELECT "id", "classId" FROM "Student" WHERE "classId" IS NOT NULL;

-- Now safe to drop the old column
-- DropForeignKey
ALTER TABLE "Student" DROP CONSTRAINT IF EXISTS "Student_classId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "Student_classId_idx";

-- AlterTable
ALTER TABLE "Student" DROP COLUMN IF EXISTS "classId";

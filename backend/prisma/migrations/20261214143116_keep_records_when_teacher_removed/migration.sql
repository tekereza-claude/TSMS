-- DropForeignKey
ALTER TABLE "discipline_records" DROP CONSTRAINT "discipline_records_teacherId_fkey";

-- DropForeignKey
ALTER TABLE "marks" DROP CONSTRAINT "marks_subjectId_fkey";

-- DropForeignKey
ALTER TABLE "marks" DROP CONSTRAINT "marks_teacherId_fkey";

-- AlterTable
ALTER TABLE "discipline_records" ALTER COLUMN "teacherId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "marks" ALTER COLUMN "teacherId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "marks" ADD CONSTRAINT "marks_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marks" ADD CONSTRAINT "marks_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discipline_records" ADD CONSTRAINT "discipline_records_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

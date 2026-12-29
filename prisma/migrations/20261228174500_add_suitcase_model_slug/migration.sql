-- AlterTable
ALTER TABLE "suitcase_models" ADD COLUMN     "slug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "suitcase_models_slug_key" ON "suitcase_models"("slug");

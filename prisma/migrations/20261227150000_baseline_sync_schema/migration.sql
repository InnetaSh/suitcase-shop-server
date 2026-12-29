-- DropForeignKey
ALTER TABLE "favorites" DROP CONSTRAINT "favorites_suitcaseId_fkey";

-- DropForeignKey
ALTER TABLE "favorites" DROP CONSTRAINT "favorites_userId_fkey";

-- DropIndex
DROP INDEX "suitcase_models_brand_idx";

-- DropIndex
DROP INDEX "suitcase_models_category_idx";

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "discount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "shippingCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "subtotal" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "suitcase_models" ADD COLUMN     "avgRating" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "reviewsCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "phone" TEXT,
ADD COLUMN     "shippingAddress" TEXT;

-- DropTable
DROP TABLE "favorites";

-- CreateIndex
CREATE INDEX "suitcase_models_avgRating_idx" ON "suitcase_models"("avgRating" DESC);

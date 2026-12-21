/*
  Warnings:

  - You are about to drop the column `rating` on the `suitcase_variants` table. All the data in the column will be lost.
  - You are about to alter the column `price` on the `suitcase_variants` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(10,2)`.

*/
-- CreateEnum
CREATE TYPE "CleanupJobType" AS ENUM ('DELETE_REVIEWS', 'DELETE_CLOUDINARY_IMAGE');

-- CreateEnum
CREATE TYPE "CleanupJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'DONE', 'FAILED');

-- AlterTable
ALTER TABLE "suitcase_variants" DROP COLUMN "rating",
ALTER COLUMN "price" SET DATA TYPE DECIMAL(10,2);

-- CreateTable
CREATE TABLE "CleanupJob" (
    "id" TEXT NOT NULL,
    "type" "CleanupJobType" NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "CleanupJobStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "nextRunAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CleanupJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CleanupJob_status_nextRunAt_idx" ON "CleanupJob"("status", "nextRunAt");

-- CreateIndex
CREATE INDEX "order_items_orderId_idx" ON "order_items"("orderId");

-- CreateIndex
CREATE INDEX "order_items_variantId_idx" ON "order_items"("variantId");

-- CreateIndex
CREATE INDEX "orders_status_idx" ON "orders"("status");

-- CreateIndex
CREATE INDEX "suitcase_variants_modelId_idx" ON "suitcase_variants"("modelId");

-- CreateIndex
CREATE INDEX "suitcase_variants_color_size_idx" ON "suitcase_variants"("color", "size");

-- CreateIndex
CREATE INDEX "suitcase_variants_price_idx" ON "suitcase_variants"("price");

/*
  Warnings:

  - You are about to drop the column `imageUrl` on the `suitcase_variants` table. All the data in the column will be lost.
  - You are about to drop the `suitcase_images` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "suitcase_images" DROP CONSTRAINT "suitcase_images_modelId_fkey";

-- AlterTable
ALTER TABLE "suitcase_models" ADD COLUMN     "mainImage" TEXT;

-- AlterTable
ALTER TABLE "suitcase_variants" DROP COLUMN "imageUrl",
ADD COLUMN     "gallery" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "mainImage" TEXT;

-- DropTable
DROP TABLE "suitcase_images";

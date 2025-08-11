/*
  Warnings:

  - You are about to drop the column `errorMessage` on the `Receipt` table. All the data in the column will be lost.
  - You are about to drop the column `extractedData` on the `Receipt` table. All the data in the column will be lost.
  - You are about to drop the column `lineItems` on the `Receipt` table. All the data in the column will be lost.
  - You are about to drop the column `ocrText` on the `Receipt` table. All the data in the column will be lost.
  - You are about to drop the column `zohoResponse` on the `Receipt` table. All the data in the column will be lost.
  - Added the required column `items` to the `Receipt` table without a default value. This is not possible if the table is not empty.
  - Made the column `taxAmount` on table `Receipt` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "public"."Receipt" DROP COLUMN "errorMessage",
DROP COLUMN "extractedData",
DROP COLUMN "lineItems",
DROP COLUMN "ocrText",
DROP COLUMN "zohoResponse",
ADD COLUMN     "gstPercentage" DOUBLE PRECISION,
ADD COLUMN     "items" JSONB NOT NULL,
ADD COLUMN     "vendorGstin" DOUBLE PRECISION,
ALTER COLUMN "taxAmount" SET NOT NULL;

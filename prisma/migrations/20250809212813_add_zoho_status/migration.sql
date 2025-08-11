/*
  Warnings:

  - A unique constraint covering the columns `[zohoId,userId]` on the table `Customer` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[zohoId,userId]` on the table `Item` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[zohoId,userId]` on the table `Organization` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `zohoStatus` to the `Receipt` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "public"."Receipt" ADD COLUMN     "zohoStatus" BOOLEAN NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_zohoId_userId_key" ON "public"."Customer"("zohoId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Item_zohoId_userId_key" ON "public"."Item"("zohoId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_zohoId_userId_key" ON "public"."Organization"("zohoId", "userId");

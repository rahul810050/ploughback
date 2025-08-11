/*
  Warnings:

  - A unique constraint covering the columns `[custoId]` on the table `Customer` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "public"."Customer" ADD COLUMN     "custoId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_custoId_key" ON "public"."Customer"("custoId");

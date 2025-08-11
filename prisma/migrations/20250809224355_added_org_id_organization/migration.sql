/*
  Warnings:

  - A unique constraint covering the columns `[orgId]` on the table `Organization` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "public"."Organization" ADD COLUMN     "orgId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Organization_orgId_key" ON "public"."Organization"("orgId");

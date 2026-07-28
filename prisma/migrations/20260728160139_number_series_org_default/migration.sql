/*
  Warnings:

  - Made the column `organisationId` on table `NumberSeries` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE `NumberSeries` MODIFY `organisationId` VARCHAR(191) NOT NULL DEFAULT 'GLOBAL';

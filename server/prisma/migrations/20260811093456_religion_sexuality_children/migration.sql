-- CreateEnum
CREATE TYPE "Religion" AS ENUM ('HINDU', 'MUSLIM', 'CHRISTIAN', 'SIKH', 'BUDDHIST', 'JAIN', 'SPIRITUAL_NOT_RELIGIOUS', 'NO_RELIGION', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "Sexuality" AS ENUM ('STRAIGHT', 'GAY', 'LESBIAN', 'BISEXUAL', 'ASEXUAL', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "HasChildren" AS ENUM ('YES', 'NO', 'PREFER_NOT_TO_SAY');

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "hasChildren" "HasChildren",
ADD COLUMN     "religion" "Religion",
ADD COLUMN     "sexuality" "Sexuality";

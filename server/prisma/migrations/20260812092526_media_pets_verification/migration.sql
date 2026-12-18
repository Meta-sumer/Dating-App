-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "Pets" AS ENUM ('DOG', 'CAT', 'BOTH', 'OTHER', 'NONE', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Photo" ADD COLUMN     "durationMs" INTEGER,
ADD COLUMN     "kind" "MediaKind" NOT NULL DEFAULT 'IMAGE',
ADD COLUMN     "thumbnailUrl" VARCHAR(500);

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "pets" "Pets",
ADD COLUMN     "verification" "VerificationStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "verificationPhotoUrl" VARCHAR(500),
ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "CoupleLink" ADD COLUMN     "partnerBirthLatitude" DOUBLE PRECISION,
ADD COLUMN     "partnerBirthLongitude" DOUBLE PRECISION,
ADD COLUMN     "partnerBirthPlace" VARCHAR(120),
ADD COLUMN     "partnerBirthTimeMinutes" INTEGER,
ADD COLUMN     "partnerBirthTzOffsetMinutes" INTEGER,
ADD COLUMN     "partnerDateOfBirth" DATE,
ADD COLUMN     "partnerName" VARCHAR(50);

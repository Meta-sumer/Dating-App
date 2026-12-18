-- CreateEnum
CREATE TYPE "MessageKind" AS ENUM ('TEXT', 'IMAGE', 'AUDIO');

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "kind" "MessageKind" NOT NULL DEFAULT 'TEXT',
ADD COLUMN     "mediaDurationMs" INTEGER,
ADD COLUMN     "mediaHeight" INTEGER,
ADD COLUMN     "mediaUrl" VARCHAR(500),
ADD COLUMN     "mediaWidth" INTEGER;

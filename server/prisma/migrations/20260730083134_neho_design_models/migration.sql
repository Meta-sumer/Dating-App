-- CreateEnum
CREATE TYPE "Intent" AS ENUM ('DATING', 'COUPLE');

-- CreateEnum
CREATE TYPE "Frequency" AS ENUM ('NEVER', 'RARELY', 'SOCIALLY', 'OFTEN');

-- CreateEnum
CREATE TYPE "KidsPreference" AS ENUM ('WANT', 'DONT_WANT', 'HAVE_AND_WANT_MORE', 'HAVE_AND_DONT_WANT', 'UNSURE');

-- CreateEnum
CREATE TYPE "EducationLevel" AS ENUM ('HIGH_SCHOOL', 'UNDERGRADUATE', 'POSTGRADUATE', 'DOCTORATE', 'OTHER');

-- CreateEnum
CREATE TYPE "DiscoveryMode" AS ENUM ('TERRA', 'COSMIC');

-- CreateEnum
CREATE TYPE "KarmaReason" AS ENUM ('PROFILE_COMPLETED', 'AUDIT_COMPLETED', 'FIRST_MESSAGE', 'REPLIED_QUICKLY', 'REPORTED_CONTENT_UPHELD', 'REPORTED_CONTENT_AGAINST', 'DAILY_ACTIVE', 'UNMATCH_PENALTY');

-- CreateEnum
CREATE TYPE "CoupleLinkStatus" AS ENUM ('PENDING', 'ACTIVE', 'ENDED');

-- CreateEnum
CREATE TYPE "SubscriptionTier" AS ENUM ('FREE', 'PLUS', 'PREMIUM');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('MATCH_NEW', 'MESSAGE_NEW', 'LIKE_RECEIVED', 'COUPLE_INVITE', 'AUDIT_REMINDER', 'SYSTEM');

-- AlterTable
ALTER TABLE "Preference" ADD COLUMN     "drinkingIn" "Frequency"[],
ADD COLUMN     "educationIn" "EducationLevel"[],
ADD COLUMN     "kidsIn" "KidsPreference"[],
ADD COLUMN     "maxHeightCm" INTEGER,
ADD COLUMN     "minHeightCm" INTEGER,
ADD COLUMN     "mode" "DiscoveryMode" NOT NULL DEFAULT 'TERRA',
ADD COLUMN     "requirePrompts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "smokingIn" "Frequency"[];

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "birthLatitude" DOUBLE PRECISION,
ADD COLUMN     "birthLongitude" DOUBLE PRECISION,
ADD COLUMN     "birthPlace" VARCHAR(120),
ADD COLUMN     "birthTimeMinutes" INTEGER,
ADD COLUMN     "drinking" "Frequency",
ADD COLUMN     "educationLevel" "EducationLevel",
ADD COLUMN     "intent" "Intent" NOT NULL DEFAULT 'DATING',
ADD COLUMN     "kids" "KidsPreference",
ADD COLUMN     "pronouns" VARCHAR(30),
ADD COLUMN     "smoking" "Frequency",
ADD COLUMN     "sunSign" VARCHAR(20),
ADD COLUMN     "workout" "Frequency";

-- CreateTable
CREATE TABLE "Prompt" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "question" VARCHAR(120) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Prompt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfilePrompt" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "promptId" UUID NOT NULL,
    "answer" VARCHAR(300) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfilePrompt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditQuestion" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "prompt" VARCHAR(200) NOT NULL,
    "trait" VARCHAR(40) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "AuditQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditOption" (
    "id" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "weight" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AuditOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditResponse" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "optionId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuditResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Compatibility" (
    "id" UUID NOT NULL,
    "viewerId" UUID NOT NULL,
    "targetId" UUID NOT NULL,
    "mode" "DiscoveryMode" NOT NULL,
    "score" INTEGER NOT NULL,
    "facets" JSONB NOT NULL,
    "inputsHash" VARCHAR(64) NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Compatibility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoupleLink" (
    "id" UUID NOT NULL,
    "initiatorId" UUID NOT NULL,
    "partnerId" UUID,
    "inviteCode" VARCHAR(12) NOT NULL,
    "status" "CoupleLinkStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "CoupleLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KarmaEvent" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "reason" "KarmaReason" NOT NULL,
    "delta" INTEGER NOT NULL,
    "note" VARCHAR(200),
    "idempotencyKey" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KarmaEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tier" "SubscriptionTier" NOT NULL DEFAULT 'FREE',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "externalRef" VARCHAR(120),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(300),
    "data" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Prompt_slug_key" ON "Prompt"("slug");

-- CreateIndex
CREATE INDEX "Prompt_isActive_position_idx" ON "Prompt"("isActive", "position");

-- CreateIndex
CREATE INDEX "ProfilePrompt_promptId_idx" ON "ProfilePrompt"("promptId");

-- CreateIndex
CREATE UNIQUE INDEX "ProfilePrompt_profileId_promptId_key" ON "ProfilePrompt"("profileId", "promptId");

-- CreateIndex
CREATE UNIQUE INDEX "ProfilePrompt_profileId_position_key" ON "ProfilePrompt"("profileId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "AuditQuestion_slug_key" ON "AuditQuestion"("slug");

-- CreateIndex
CREATE INDEX "AuditQuestion_isActive_position_idx" ON "AuditQuestion"("isActive", "position");

-- CreateIndex
CREATE INDEX "AuditOption_questionId_idx" ON "AuditOption"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditOption_questionId_position_key" ON "AuditOption"("questionId", "position");

-- CreateIndex
CREATE INDEX "AuditResponse_questionId_idx" ON "AuditResponse"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditResponse_userId_questionId_key" ON "AuditResponse"("userId", "questionId");

-- CreateIndex
CREATE INDEX "Compatibility_targetId_idx" ON "Compatibility"("targetId");

-- CreateIndex
CREATE UNIQUE INDEX "Compatibility_viewerId_targetId_mode_key" ON "Compatibility"("viewerId", "targetId", "mode");

-- CreateIndex
CREATE UNIQUE INDEX "CoupleLink_inviteCode_key" ON "CoupleLink"("inviteCode");

-- CreateIndex
CREATE INDEX "CoupleLink_initiatorId_status_idx" ON "CoupleLink"("initiatorId", "status");

-- CreateIndex
CREATE INDEX "CoupleLink_partnerId_status_idx" ON "CoupleLink"("partnerId", "status");

-- CreateIndex
CREATE INDEX "KarmaEvent_userId_createdAt_idx" ON "KarmaEvent"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "KarmaEvent_userId_idempotencyKey_key" ON "KarmaEvent"("userId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_userId_key" ON "Subscription"("userId");

-- CreateIndex
CREATE INDEX "Subscription_status_expiresAt_idx" ON "Subscription"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "Profile_intent_isComplete_isVisible_idx" ON "Profile"("intent", "isComplete", "isVisible");

-- AddForeignKey
ALTER TABLE "ProfilePrompt" ADD CONSTRAINT "ProfilePrompt_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfilePrompt" ADD CONSTRAINT "ProfilePrompt_promptId_fkey" FOREIGN KEY ("promptId") REFERENCES "Prompt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditOption" ADD CONSTRAINT "AuditOption_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AuditQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditResponse" ADD CONSTRAINT "AuditResponse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditResponse" ADD CONSTRAINT "AuditResponse_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "AuditQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditResponse" ADD CONSTRAINT "AuditResponse_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "AuditOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoupleLink" ADD CONSTRAINT "CoupleLink_initiatorId_fkey" FOREIGN KEY ("initiatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoupleLink" ADD CONSTRAINT "CoupleLink_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KarmaEvent" ADD CONSTRAINT "KarmaEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

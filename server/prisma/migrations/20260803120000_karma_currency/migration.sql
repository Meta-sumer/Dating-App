-- Karma becomes a spendable currency: new earn/spend reasons, and an Unlock table
-- recording what a spend bought.

CREATE TYPE "UnlockKind" AS ENUM ('PROFILE_REVEAL', 'INSIGHT', 'FRICTION_REPORT', 'COMPATIBILITY_REPORT');

-- The enum gains spend reasons and renames DAILY_ACTIVE to DAILY_REWARD. Existing
-- rows carry the old value, so they are mapped across rather than cast blindly —
-- a plain `reason::text::KarmaReason_new` would fail on them.
BEGIN;
CREATE TYPE "KarmaReason_new" AS ENUM ('WELCOME_BONUS', 'PROFILE_COMPLETED', 'AUDIT_COMPLETED', 'FIRST_MESSAGE', 'REPLIED_QUICKLY', 'REPORTED_CONTENT_UPHELD', 'DAILY_REWARD', 'KARMA_PACK_PURCHASE', 'PROFILE_REVEAL', 'INSIGHT_UNLOCK', 'FRICTION_REPORT_UNLOCK', 'COMPATIBILITY_REPORT_UNLOCK', 'REPORTED_CONTENT_AGAINST', 'UNMATCH_PENALTY');

ALTER TABLE "KarmaEvent"
  ALTER COLUMN "reason" TYPE "KarmaReason_new"
  USING (
    CASE WHEN "reason"::text = 'DAILY_ACTIVE' THEN 'DAILY_REWARD' ELSE "reason"::text END
  )::"KarmaReason_new";

ALTER TYPE "KarmaReason" RENAME TO "KarmaReason_old";
ALTER TYPE "KarmaReason_new" RENAME TO "KarmaReason";
DROP TYPE "public"."KarmaReason_old";
COMMIT;

CREATE TABLE "Unlock" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "UnlockKind" NOT NULL,
    "subjectId" UUID NOT NULL,
    "cost" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Unlock_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Unlock_userId_createdAt_idx" ON "Unlock"("userId", "createdAt");
CREATE UNIQUE INDEX "Unlock_userId_kind_subjectId_key" ON "Unlock"("userId", "kind", "subjectId");

ALTER TABLE "Unlock" ADD CONSTRAINT "Unlock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

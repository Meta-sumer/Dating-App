-- One paid tier sold in three billing periods, replacing the PLUS/PREMIUM ladder.
-- Existing paid rows map to BEYOND rather than being cast blindly, which would
-- fail on any row still holding PLUS or PREMIUM.

BEGIN;
CREATE TYPE "SubscriptionTier_new" AS ENUM ('FREE', 'BEYOND');

ALTER TABLE "public"."Subscription" ALTER COLUMN "tier" DROP DEFAULT;

ALTER TABLE "Subscription"
  ALTER COLUMN "tier" TYPE "SubscriptionTier_new"
  USING (
    CASE WHEN "tier"::text IN ('PLUS', 'PREMIUM') THEN 'BEYOND' ELSE 'FREE' END
  )::"SubscriptionTier_new";

ALTER TYPE "SubscriptionTier" RENAME TO "SubscriptionTier_old";
ALTER TYPE "SubscriptionTier_new" RENAME TO "SubscriptionTier";
DROP TYPE "public"."SubscriptionTier_old";

ALTER TABLE "Subscription" ALTER COLUMN "tier" SET DEFAULT 'FREE';
COMMIT;

ALTER TABLE "Subscription" ADD COLUMN "periodMonths" INTEGER,
                           ADD COLUMN "planId" VARCHAR(40);

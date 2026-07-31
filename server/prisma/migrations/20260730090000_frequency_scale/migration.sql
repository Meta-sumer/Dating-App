-- Replace the `Frequency` enum's `SOCIALLY` member with `SOMETIMES`.
--
-- "Socially" reads naturally for drinking and absurdly for working out, and the
-- same enum backs both. Postgres cannot drop an enum member in place, so this
-- builds the new type, rewrites every dependent column through it (mapping the
-- old value across), and then swaps the names.

CREATE TYPE "Frequency_new" AS ENUM ('NEVER', 'RARELY', 'SOMETIMES', 'OFTEN');

-- Scalar columns on Profile.
ALTER TABLE "Profile"
  ALTER COLUMN "drinking" TYPE "Frequency_new"
    USING (CASE WHEN "drinking"::text = 'SOCIALLY' THEN 'SOMETIMES' ELSE "drinking"::text END)::"Frequency_new",
  ALTER COLUMN "smoking" TYPE "Frequency_new"
    USING (CASE WHEN "smoking"::text = 'SOCIALLY' THEN 'SOMETIMES' ELSE "smoking"::text END)::"Frequency_new",
  ALTER COLUMN "workout" TYPE "Frequency_new"
    USING (CASE WHEN "workout"::text = 'SOCIALLY' THEN 'SOMETIMES' ELSE "workout"::text END)::"Frequency_new";

-- Array columns on Preference. A USING clause may not contain a subquery, so the
-- mapping goes through array_replace on a text[] round-trip instead of unnest.
ALTER TABLE "Preference"
  ALTER COLUMN "drinkingIn" TYPE "Frequency_new"[]
    USING array_replace("drinkingIn"::text[], 'SOCIALLY', 'SOMETIMES')::"Frequency_new"[],
  ALTER COLUMN "smokingIn" TYPE "Frequency_new"[]
    USING array_replace("smokingIn"::text[], 'SOCIALLY', 'SOMETIMES')::"Frequency_new"[];

DROP TYPE "Frequency";
ALTER TYPE "Frequency_new" RENAME TO "Frequency";

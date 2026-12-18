-- Diet and Relationship Intentions: two more things the filter sheet offers.
-- Purely additive — every column is nullable or an empty array, so existing
-- profiles keep matching exactly as they did.

CREATE TYPE "Diet" AS ENUM ('OMNIVORE', 'VEGETARIAN', 'EGGETARIAN', 'VEGAN', 'JAIN', 'HALAL', 'OTHER');
CREATE TYPE "RelationshipIntent" AS ENUM ('LONG_TERM', 'CASUAL', 'EXPLORING');

ALTER TABLE "Profile" ADD COLUMN "diet" "Diet",
                      ADD COLUMN "relationshipIntent" "RelationshipIntent";

ALTER TABLE "Preference" ADD COLUMN "dietIn" "Diet"[],
                         ADD COLUMN "intentionsIn" "RelationshipIntent"[];

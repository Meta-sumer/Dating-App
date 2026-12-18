-- "Your Daily 10". Purely additive.
CREATE TABLE "DailyPick" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "targetId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "score" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyPick_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DailyPick_userId_day_idx" ON "DailyPick"("userId", "day");
CREATE UNIQUE INDEX "DailyPick_userId_day_position_key" ON "DailyPick"("userId", "day", "position");
CREATE UNIQUE INDEX "DailyPick_userId_day_targetId_key" ON "DailyPick"("userId", "day", "targetId");

ALTER TABLE "DailyPick" ADD CONSTRAINT "DailyPick_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DailyPick" ADD CONSTRAINT "DailyPick_targetId_fkey"
    FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

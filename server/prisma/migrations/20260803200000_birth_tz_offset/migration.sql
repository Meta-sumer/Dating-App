-- The birth place's UTC offset, for the ascendant. Additive and nullable.
ALTER TABLE "Profile" ADD COLUMN "birthTzOffsetMinutes" INTEGER;

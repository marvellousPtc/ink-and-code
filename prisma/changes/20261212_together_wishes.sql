-- One bit per activity. The first three keep their original meanings.
-- New readings use wishes alone. Keep the old form valid for 48-hour links.
ALTER TABLE "together_readings"
  DROP CONSTRAINT IF EXISTS "together_readings_wishes_check",
  ADD CONSTRAINT "together_readings_wishes_check" CHECK ("wishes" BETWEEN 0 AND 4095),
  DROP CONSTRAINT IF EXISTS "together_readings_check",
  ADD CONSTRAINT "together_readings_check" CHECK (
    ("first_answer" IS NULL AND "ending" IS NULL)
    OR ("guest_hash" IS NULL AND "first_answer" IS NOT NULL AND "ending" IS NULL)
    OR ("guest_hash" IS NOT NULL AND "first_answer" IS NULL AND "ending" IS NOT NULL)
  );

CREATE TABLE IF NOT EXISTS "together_readings" (
  "id" TEXT PRIMARY KEY,
  "host_hash" TEXT NOT NULL,
  "guest_hash" TEXT,
  "first_answer" BOOLEAN,
  "wishes" INTEGER NOT NULL CHECK ("wishes" BETWEEN 0 AND 7),
  "ending" TEXT,
  "expires_at" TIMESTAMP(3) NOT NULL,
  CHECK (
    ("guest_hash" IS NULL AND "first_answer" IS NOT NULL AND "ending" IS NULL)
    OR ("guest_hash" IS NOT NULL AND "first_answer" IS NULL AND "ending" IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS "together_readings_expires_at_idx" ON "together_readings" ("expires_at");

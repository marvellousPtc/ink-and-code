CREATE TABLE IF NOT EXISTS "reading_reflections" (
  "id" TEXT PRIMARY KEY,
  "highlight_id" TEXT NOT NULL REFERENCES "highlights"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "request_id" TEXT NOT NULL,
  "stance" TEXT NOT NULL CHECK ("stance" IN ('agree','unsure','disagree')),
  "reason" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "reading_reflections_highlight_id_request_id_key" UNIQUE ("highlight_id", "request_id")
);
CREATE INDEX IF NOT EXISTS "reading_reflections_highlight_id_created_at_idx"
  ON "reading_reflections"("highlight_id","created_at");

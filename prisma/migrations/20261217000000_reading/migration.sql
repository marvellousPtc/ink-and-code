-- The December changes were also applied manually on some installations.
-- Keep those rows and create only missing objects, using the final wishes constraints.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Additive only. Existing books, notes and posts are untouched.
CREATE TABLE IF NOT EXISTS reference_tracks (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
 book_id TEXT NOT NULL, title TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP(3) NOT NULL,
 UNIQUE(user_id,book_id)
);
CREATE TABLE IF NOT EXISTS reference_revisions (
 id TEXT PRIMARY KEY, track_id TEXT NOT NULL REFERENCES reference_tracks(id) ON DELETE CASCADE ON UPDATE CASCADE,
 number INTEGER NOT NULL, label TEXT NOT NULL, file_name TEXT NOT NULL, format TEXT NOT NULL,
 text TEXT NOT NULL, digest TEXT NOT NULL, request_id TEXT NOT NULL,
 created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(track_id,number), UNIQUE(track_id,request_id)
);
CREATE TABLE IF NOT EXISTS reference_anchors (
 id TEXT PRIMARY KEY, track_id TEXT NOT NULL REFERENCES reference_tracks(id) ON DELETE CASCADE ON UPDATE CASCADE,
 highlight_id TEXT NOT NULL, original_quote TEXT NOT NULL, original_note TEXT, quote TEXT NOT NULL,
 baseline_number INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(track_id,highlight_id)
);
CREATE TABLE IF NOT EXISTS reference_impacts (
 id TEXT PRIMARY KEY, revision_id TEXT NOT NULL REFERENCES reference_revisions(id) ON DELETE CASCADE ON UPDATE CASCADE,
 anchor_id TEXT NOT NULL REFERENCES reference_anchors(id) ON DELETE CASCADE ON UPDATE CASCADE,
 from_number INTEGER NOT NULL, analysis JSONB NOT NULL, note_snapshot TEXT, post_snapshots JSONB NOT NULL,
 decision TEXT NOT NULL DEFAULT 'pending', review_version INTEGER NOT NULL DEFAULT 0,
 UNIQUE(revision_id,anchor_id)
);
CREATE TABLE IF NOT EXISTS reference_reviews (
 id TEXT PRIMARY KEY, impact_id TEXT NOT NULL REFERENCES reference_impacts(id) ON DELETE CASCADE ON UPDATE CASCADE,
 decision TEXT NOT NULL, comment TEXT NOT NULL, created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS reference_reviews_impact_id_created_at_idx ON reference_reviews(impact_id,created_at);

-- Preserve the visibility of every existing library book.
ALTER TABLE "books" ADD COLUMN IF NOT EXISTS "is_private" BOOLEAN NOT NULL DEFAULT false;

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

CREATE TABLE IF NOT EXISTS "together_readings" (
  "id" TEXT PRIMARY KEY,
  "host_hash" TEXT NOT NULL,
  "guest_hash" TEXT,
  "first_answer" BOOLEAN,
  "wishes" INTEGER NOT NULL CHECK ("wishes" BETWEEN 0 AND 4095),
  "ending" TEXT,
  "expires_at" TIMESTAMP(3) NOT NULL,
  CHECK (
    ("first_answer" IS NULL AND "ending" IS NULL)
    OR ("guest_hash" IS NULL AND "first_answer" IS NOT NULL AND "ending" IS NULL)
    OR ("guest_hash" IS NOT NULL AND "first_answer" IS NULL AND "ending" IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS "together_readings_expires_at_idx" ON "together_readings" ("expires_at");

CREATE TABLE IF NOT EXISTS "journal_entries" (
 "id" TEXT PRIMARY KEY,
 "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "kind" TEXT NOT NULL, "body" TEXT NOT NULL, "quote" TEXT, "source" TEXT, "url" TEXT,
 "parent_id" TEXT REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "highlight_id" TEXT REFERENCES "highlights"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "book_id" TEXT REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "request_id" TEXT NOT NULL,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "journal_entries_user_id_request_id_key" ON "journal_entries"("user_id","request_id");
CREATE INDEX IF NOT EXISTS "journal_entries_user_id_created_at_idx" ON "journal_entries"("user_id","created_at");

CREATE TABLE IF NOT EXISTS "private_pdfs" (
  "book_id" TEXT PRIMARY KEY REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "content" BYTEA NOT NULL
);
CREATE TABLE IF NOT EXISTS "trial_orders" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "plan" TEXT NOT NULL,
  "days" INTEGER NOT NULL,
  "list_fen" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "trial_orders_user_id_plan_key" ON "trial_orders"("user_id","plan");

CREATE TABLE IF NOT EXISTS "support_tickets" (
  "id" TEXT PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "category" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "reply" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "replied_at" TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS "support_tickets_user_id_created_at_idx" ON "support_tickets"("user_id", "created_at");

COMMIT;

-- Additive only. Existing books, notes and posts are untouched.
BEGIN;
CREATE TABLE IF NOT EXISTS reference_tracks (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 book_id TEXT NOT NULL, title TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,book_id)
);
CREATE TABLE IF NOT EXISTS reference_revisions (
 id TEXT PRIMARY KEY, track_id TEXT NOT NULL REFERENCES reference_tracks(id) ON DELETE CASCADE,
 number INTEGER NOT NULL, label TEXT NOT NULL, file_name TEXT NOT NULL, format TEXT NOT NULL,
 text TEXT NOT NULL, digest TEXT NOT NULL, request_id TEXT NOT NULL,
 created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(track_id,number), UNIQUE(track_id,request_id)
);
CREATE TABLE IF NOT EXISTS reference_anchors (
 id TEXT PRIMARY KEY, track_id TEXT NOT NULL REFERENCES reference_tracks(id) ON DELETE CASCADE,
 highlight_id TEXT NOT NULL, original_quote TEXT NOT NULL, original_note TEXT, quote TEXT NOT NULL,
 baseline_number INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(track_id,highlight_id)
);
CREATE TABLE IF NOT EXISTS reference_impacts (
 id TEXT PRIMARY KEY, revision_id TEXT NOT NULL REFERENCES reference_revisions(id) ON DELETE CASCADE,
 anchor_id TEXT NOT NULL REFERENCES reference_anchors(id) ON DELETE CASCADE,
 from_number INTEGER NOT NULL, analysis JSONB NOT NULL, note_snapshot TEXT, post_snapshots JSONB NOT NULL,
 decision TEXT NOT NULL DEFAULT 'pending', review_version INTEGER NOT NULL DEFAULT 0,
 UNIQUE(revision_id,anchor_id)
);
CREATE TABLE IF NOT EXISTS reference_reviews (
 id TEXT PRIMARY KEY, impact_id TEXT NOT NULL REFERENCES reference_impacts(id) ON DELETE CASCADE,
 decision TEXT NOT NULL, comment TEXT NOT NULL, created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS reference_reviews_impact_id_created_at_idx ON reference_reviews(impact_id,created_at);
COMMIT;

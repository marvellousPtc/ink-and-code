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

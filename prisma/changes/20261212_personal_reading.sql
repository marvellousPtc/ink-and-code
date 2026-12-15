-- Preserve the visibility of every existing library book.
ALTER TABLE "books" ADD COLUMN IF NOT EXISTS "is_private" BOOLEAN NOT NULL DEFAULT false;

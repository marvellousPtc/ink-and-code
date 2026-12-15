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

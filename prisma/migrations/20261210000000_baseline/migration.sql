-- Legacy application schema at 17a1cd4. Existing installations verify it before adoption.
BEGIN;

CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "email_verified" TIMESTAMP(3),
    "image" TEXT,
    "username" TEXT,
    "bio" TEXT,
    "headline" TEXT,
    "banned_at" TIMESTAMP(3),
    "ban_reason" TEXT,
    "profile_hidden" BOOLEAN NOT NULL DEFAULT false,
    "is_test_account" BOOLEAN NOT NULL DEFAULT false,
    "test_login_code" TEXT,
    "is_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "follows" (
    "id" TEXT NOT NULL,
    "follower_id" TEXT NOT NULL,
    "following_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follows_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "site_configs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "site_name" TEXT,
    "site_tagline" TEXT,
    "primary_color" TEXT,
    "github_url" TEXT,
    "twitter_url" TEXT,
    "linkedin_url" TEXT,
    "website_url" TEXT,
    "oss_region" TEXT,
    "oss_bucket" TEXT,
    "oss_access_key_id" TEXT,
    "oss_access_key_secret" TEXT,
    "oss_dir" TEXT,
    "oss_domain" TEXT,
    "default_oss_used_bytes" BIGINT NOT NULL DEFAULT 0,
    "default_oss_used_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_configs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "icon" TEXT,
    "color" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "user_id" TEXT NOT NULL,
    "parent_id" TEXT,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "posts" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "excerpt" TEXT,
    "cover_image" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "published" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "banned_at" TIMESTAMP(3),
    "ban_reason" TEXT,
    "deleted_by_admin" BOOLEAN NOT NULL DEFAULT false,
    "admin_deleted_at" TIMESTAMP(3),
    "admin_note" TEXT,
    "user_id" TEXT NOT NULL,
    "category_id" TEXT,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "accounts" (
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("provider","provider_account_id")
);

CREATE TABLE "sessions" (
    "session_token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "api_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "token_prefix" TEXT NOT NULL,
    "last_used_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_tokens_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "books" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "cover" TEXT,
    "description" TEXT,
    "format" TEXT NOT NULL,
    "original_url" TEXT NOT NULL,
    "readable_url" TEXT,
    "file_size" INTEGER NOT NULL,
    "metadata" JSONB,
    "total_chapters" INTEGER,
    "total_characters" INTEGER,
    "epub_styles" TEXT,
    "parsed_at" TIMESTAMP(3),
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "books_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "book_chapters" (
    "id" TEXT NOT NULL,
    "book_id" TEXT NOT NULL,
    "chapter_index" INTEGER NOT NULL,
    "href" TEXT NOT NULL DEFAULT '',
    "html" TEXT NOT NULL,
    "char_offset" INTEGER NOT NULL DEFAULT 0,
    "char_length" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "book_chapters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "reading_progress" (
    "id" TEXT NOT NULL,
    "book_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "current_location" TEXT,
    "percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "last_read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_read_time" INTEGER NOT NULL DEFAULT 0,
    "page_number" INTEGER,
    "settings_fingerprint" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reading_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bookmarks" (
    "id" TEXT NOT NULL,
    "book_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT,
    "location" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookmarks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "highlights" (
    "id" TEXT NOT NULL,
    "book_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'yellow',
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "highlights_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "reading_settings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "font_size" INTEGER NOT NULL DEFAULT 16,
    "font_family" TEXT NOT NULL DEFAULT 'system',
    "line_height" DOUBLE PRECISION NOT NULL DEFAULT 1.8,
    "theme" TEXT NOT NULL DEFAULT 'light',
    "page_width" INTEGER NOT NULL DEFAULT 800,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reading_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_usage" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL DEFAULT 'chat',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

CREATE UNIQUE INDEX "users_test_login_code_key" ON "users"("test_login_code");

CREATE INDEX "follows_follower_id_idx" ON "follows"("follower_id");

CREATE INDEX "follows_following_id_idx" ON "follows"("following_id");

CREATE UNIQUE INDEX "follows_follower_id_following_id_key" ON "follows"("follower_id", "following_id");

CREATE UNIQUE INDEX "site_configs_user_id_key" ON "site_configs"("user_id");

CREATE INDEX "categories_user_id_idx" ON "categories"("user_id");

CREATE INDEX "categories_parent_id_idx" ON "categories"("parent_id");

CREATE UNIQUE INDEX "categories_user_id_slug_key" ON "categories"("user_id", "slug");

CREATE INDEX "posts_user_id_idx" ON "posts"("user_id");

CREATE INDEX "posts_category_id_idx" ON "posts"("category_id");

CREATE INDEX "posts_published_idx" ON "posts"("published");

CREATE INDEX "posts_title_idx" ON "posts"("title");

CREATE UNIQUE INDEX "posts_user_id_slug_key" ON "posts"("user_id", "slug");

CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

CREATE UNIQUE INDEX "api_tokens_token_key" ON "api_tokens"("token");

CREATE INDEX "api_tokens_user_id_idx" ON "api_tokens"("user_id");

CREATE INDEX "api_tokens_token_idx" ON "api_tokens"("token");

CREATE INDEX "books_user_id_idx" ON "books"("user_id");

CREATE INDEX "book_chapters_book_id_idx" ON "book_chapters"("book_id");

CREATE UNIQUE INDEX "book_chapters_book_id_chapter_index_key" ON "book_chapters"("book_id", "chapter_index");

CREATE INDEX "reading_progress_book_id_idx" ON "reading_progress"("book_id");

CREATE UNIQUE INDEX "reading_progress_user_id_book_id_key" ON "reading_progress"("user_id", "book_id");

CREATE INDEX "bookmarks_user_id_book_id_idx" ON "bookmarks"("user_id", "book_id");

CREATE INDEX "highlights_user_id_book_id_idx" ON "highlights"("user_id", "book_id");

CREATE UNIQUE INDEX "reading_settings_user_id_key" ON "reading_settings"("user_id");

CREATE INDEX "ai_usage_user_id_date_idx" ON "ai_usage"("user_id", "date");

ALTER TABLE "follows" ADD CONSTRAINT "follows_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "follows" ADD CONSTRAINT "follows_following_id_fkey" FOREIGN KEY ("following_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "site_configs" ADD CONSTRAINT "site_configs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "posts" ADD CONSTRAINT "posts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "posts" ADD CONSTRAINT "posts_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "api_tokens" ADD CONSTRAINT "api_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "books" ADD CONSTRAINT "books_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "book_chapters" ADD CONSTRAINT "book_chapters_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "highlights" ADD CONSTRAINT "highlights_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "highlights" ADD CONSTRAINT "highlights_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reading_settings" ADD CONSTRAINT "reading_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;

-- Fixed at the 17a1cd4 baseline. Only resolve it after all original tables and columns are readable.
SELECT "id", "name", "email", "email_verified", "image", "username", "bio", "headline", "banned_at", "ban_reason", "profile_hidden", "is_test_account", "test_login_code", "is_admin", "created_at", "updated_at" FROM "users" LIMIT 0;
SELECT "id", "follower_id", "following_id", "created_at" FROM "follows" LIMIT 0;
SELECT "id", "user_id", "site_name", "site_tagline", "primary_color", "github_url", "twitter_url", "linkedin_url", "website_url", "oss_region", "oss_bucket", "oss_access_key_id", "oss_access_key_secret", "oss_dir", "oss_domain", "default_oss_used_bytes", "default_oss_used_count", "created_at", "updated_at" FROM "site_configs" LIMIT 0;
SELECT "id", "name", "slug", "icon", "color", "sort_order", "created_at", "updated_at", "user_id", "parent_id" FROM "categories" LIMIT 0;
SELECT "id", "slug", "title", "content", "excerpt", "cover_image", "tags", "published", "sort_order", "created_at", "updated_at", "banned_at", "ban_reason", "deleted_by_admin", "admin_deleted_at", "admin_note", "user_id", "category_id" FROM "posts" LIMIT 0;
SELECT "user_id", "type", "provider", "provider_account_id", "refresh_token", "access_token", "expires_at", "token_type", "scope", "id_token", "session_state", "created_at", "updated_at" FROM "accounts" LIMIT 0;
SELECT "session_token", "user_id", "expires", "created_at", "updated_at" FROM "sessions" LIMIT 0;
SELECT "id", "user_id", "name", "token", "token_prefix", "last_used_at", "expires_at", "created_at" FROM "api_tokens" LIMIT 0;
SELECT "id", "title", "author", "cover", "description", "format", "original_url", "readable_url", "file_size", "metadata", "total_chapters", "total_characters", "epub_styles", "parsed_at", "user_id", "created_at", "updated_at" FROM "books" LIMIT 0;
SELECT "id", "book_id", "chapter_index", "href", "html", "char_offset", "char_length", "created_at" FROM "book_chapters" LIMIT 0;
SELECT "id", "book_id", "user_id", "current_location", "percentage", "last_read_at", "total_read_time", "page_number", "settings_fingerprint", "created_at", "updated_at" FROM "reading_progress" LIMIT 0;
SELECT "id", "book_id", "user_id", "title", "location", "note", "created_at" FROM "bookmarks" LIMIT 0;
SELECT "id", "book_id", "user_id", "text", "location", "color", "note", "created_at" FROM "highlights" LIMIT 0;
SELECT "id", "user_id", "font_size", "font_family", "line_height", "theme", "page_width", "updated_at" FROM "reading_settings" LIMIT 0;
SELECT "id", "user_id", "date", "endpoint", "created_at" FROM "ai_usage" LIMIT 0;

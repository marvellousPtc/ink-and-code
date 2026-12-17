-- Resolve table names, columns and SELECT permissions without reading user content.
SELECT id, user_id, title, format, is_private, total_characters, created_at FROM books LIMIT 0;
SELECT book_id, user_id, percentage, current_location, last_read_at, total_read_time FROM reading_progress LIMIT 0;
SELECT id, user_id, book_id, note, text, location, created_at FROM highlights LIMIT 0;
SELECT id, highlight_id, request_id, stance, reason, created_at FROM reading_reflections LIMIT 0;
SELECT id, user_id, kind, body, quote, source, url, parent_id, highlight_id, book_id, request_id, created_at FROM journal_entries LIMIT 0;
SELECT id, user_id, book_id, title, version, created_at, updated_at FROM reference_tracks LIMIT 0;
SELECT id, track_id, number, label, file_name, format, text, digest, request_id, created_at FROM reference_revisions LIMIT 0;
SELECT id, track_id, highlight_id, original_quote, original_note, quote, baseline_number, created_at FROM reference_anchors LIMIT 0;
SELECT id, revision_id, anchor_id, from_number, analysis, note_snapshot, post_snapshots, decision, review_version FROM reference_impacts LIMIT 0;
SELECT id, impact_id, decision, comment, created_at FROM reference_reviews LIMIT 0;
SELECT book_id, content FROM private_pdfs LIMIT 0;
SELECT id, user_id, plan, days, list_fen, created_at FROM trial_orders LIMIT 0;
SELECT id, user_id, category, message, reply, created_at, replied_at FROM support_tickets LIMIT 0;
SELECT id, host_hash, guest_hash, first_answer, wishes, ending, expires_at FROM together_readings LIMIT 0;

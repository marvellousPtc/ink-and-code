# 引用影响追踪 Implementation Plan

> Execute inline using executing-plans, with one independent final review.

**Goal:** Ship private, persistent source revisions, conservative citation comparison, downstream draft discovery and explicit review history.
**Architecture:** New additive Prisma tables, pure text matching, bounded local-file extraction, authenticated APIs and a workbench. Existing source books, highlights and drafts remain intact. No external AI or network ingestion.
**Tech Stack:** Next.js/React, Prisma/Postgres, CSS modules, node:test/tsx.
**Spec:** docs/superpowers/specs/2026-12-11-reference-impact-research.md, approved by user “那你实现下？”

## Global constraints
- Preserve all earlier site edits and OAuth fix, no destructive schema sync or deployment.
- Personal revisions must not enter public book APIs. Owner-scoped reads/writes, retained source snapshots.
- Only explicit /library/notes/<id> links are discoverable dependencies; pasted unlinked prose is excluded.
- UTF-8 TXT/Markdown/HTML and text EPUB supported; no PDF/OCR claims. 8 MiB upload, 500000 extracted characters, 200 anchors per source.
- Compare paragraphs and nearby context; uncertain matches remain uncertain. Never silently rewrite content.

## Review focus
- Cross-account IDs and baseline revision conflicts.
- Repeated quotations, changed numbers/negation, missing or unrelated documents.
- Lost response/retry and concurrent import/review.
- Deleted highlights/posts versus immutable snapshots.
- Malformed files, ZIP inflation limits, script HTML, responsive layouts.

## Tasks
- [ ] Write failing comparison/extraction tests; implement lib/reference-tracking matching, diff spans, payload constraints and explicit citation discovery.
- [ ] Add track/revision/anchor/impact/review schema and additive transactional SQL migration; generate client; apply only new tables locally.
- [ ] Implement owner-scoped storage and HTTP endpoints. Test in rolled-back DB fixtures: retention, version conflicts, retry, source ownership, current draft matching, review adoption/history.
- [ ] Build /library/changes: select annotated book, establish original text baseline (stored chapters or file), import revision, view before/after, affected notes/drafts, review and version history. Add notes/workspace/home/help entry.
- [ ] Run focused lint/tsc and all tests, browser responsive/auth checks. Independent review; fix findings; leave homepage preview.

## Decisions
Initial source baseline is parsed existing chapters when available, otherwise the user supplies the original file. New highlights are anchored to that original version because the existing reader continues displaying the original book. Adopt-new review explicitly changes only the tracking anchor (to the shown new paragraph where necessary), never the user's highlight or article. Keep-old does not advance that anchor. Latest-version review only; prior versions are read-only history. All review actions append audit events. New imports and review use optimistic track version checks inside transactions.

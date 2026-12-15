# Brand and viewpoint workbench implementation plan

> Execute inline using executing-plans; independent final review.

**Goal:** Replace the rejected homepage visuals and ship a usable cross-book evidence-to-draft workflow.
**Architecture:** SVG branding, CSS/RAF continuous demo, authenticated workbench reusing highlights/Post models. Pure synthesis validation/serialization plus a thin authenticated route.
**Tech Stack:** Next.js, React, CSS modules, Prisma, node:test via tsx.
**Spec:** docs/superpowers/specs/2026-12-11-brand-and-synthesis.md

## Constraints
White/gold; brief copy; preserve OAuth fix, existing edits and user data; no db push; no AI changes; no deploy/commit.

## Review focus
Foreign/missing sources must never produce a partial draft. User/source text cannot inject Tiptap JSON. Refresh must not leak data between accounts. Playback pauses/reduced motion works. Mobile UI is readable and does not overflow.

## Tasks
- [x] Add synthesis tests: payload bounds/duplicate sources, foreign and missing records, literal text node safety, source order/grouping, unpublished output. Run red; implement lib/synthesis.ts and server service; rerun green.
- [x] Add /api/library/synthesis, authenticated /library/synthesis page, notes entry, source-note deep links and direct editor draft opening. Verify loading/empty/error states and draft persistence.
- [x] Replace hero with reusable SVG BrandMark and favicon; reduce home copy and remove fan/cover CSS. Verify responsive rendering.
- [x] Replace scroll sequence with automatic timeline; animate selection/typing/evidence/draft, pause/seek/reduced motion. Browser test scene transitions and manual controls.
- [x] Run scoped eslint, tsc, node tests, diff check. Inspect desktop/mobile and feature auth gate. Independent review then resolve findings and record validation.

## Execution ledger
User authorized choosing and adding the feature; design choices above are implementation decisions. Current dedicated codex/product-homepage branch contains previous work and remains the preview checkout.


## Validation
- `pnpm exec tsc --noEmit`: passed.
- Scoped eslint across changed feature/home files and touched integration files: 0 errors, 6 pre-existing unused/image warnings.
- `SYNTHESIS_DB_TEST=1 pnpm exec tsx --env-file=.env --test tests/*.test.ts`: 5 passed. Database test creates temporary fixtures in a transaction and intentionally rolls it all back.
- Unauthenticated POST /api/library/synthesis: 401.
- Browser desktop 1440×900 and mobile 390×844: logo, automatic playback, pause/manual scene completion, no page horizontal overflow. 320×568 checked: no horizontal overflow; note/evidence/draft panels have matching client/scroll dimensions, no clipped content.
- Independent reviewer found editor JSON compatibility, pending-key persistence, retry after source deletion, paused caret, and empty-source recovery issues; all addressed.
- Ruling: use original source-note permalink, showing the exact selected quote and note, plus an open-book link. Reader location parsing varies by format and is not changed here.
- Ruling: no authenticated browser session available in preview. Database save/ownership/retry verified directly; full signed-in UI-to-editor round trip remains unverified.
- No schema changes, build/db push, publish or commit.

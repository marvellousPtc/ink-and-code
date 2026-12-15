# Site Refinement Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. User requests continued implementation, no additional visual approval gate.

**Goal:** Unify existing site surfaces around a professional reading/writing product and replace verbose homepage annotation with stronger visual motion.

**Architecture:** Shared marketing navigation/footer and public page styles; application navigation uses existing theme tokens. Homepage keeps local CSS and uses staged transform animation with manual controls and reduced-motion support. The user confirmed UI and copy only. Existing data, AI backend and authorization behavior remain unchanged.

**Tech Stack:** Next.js, React, CSS modules, lucide-react; no new dependencies.

**Spec:** The approved conversation direction: white/gold, fewer small labels and repeated hints, more polished motion, unify old content.

## Global Constraints
- Preserve existing user content and uncommitted homepage work.
- No fake company/contact/filing/pricing information; no false privacy promises.
- Keep reading and editor behavior intact during visual cleanup.
- No autoplay without pause; reduced motion must remain supported.

## Review Focus
- Mobile navigation and small-screen demo overflow.
- Authenticated and unauthenticated navigation paths.
- Existing dark/custom themes remain legible in workspace.
- No old personal-blog metadata, placeholder social/contact links in product-owned public pages.
- Do not change library visibility, AI services or payment behavior. Policy pages describe the current implementation; operator identity/contact information still needs confirmation before publication.

### Task 1: Simplify homepage and motion
- [x] Remove decorative kicker text, numeric badges, repeat taglines and duplicate sections.
- [x] Improve staged reading/highlight/note animation and sizes; keep accessible manual controls.
- [x] Browser desktop/mobile interaction and reduced-motion code checks.

### Task 2: Unify public and work pages
- [x] Shared navigation/footer; product about, help and login pages.
- [x] Update metadata, empty/error states and workspace-owned labels; preserve user articles.
- [x] Add factual policy pages only if supported by inspected functionality; flag missing operator details for deployment.
- [x] Verify changed files, review independent diff, fix material findings.

## Verification (2026-12-11)
- `pnpm exec tsc --noEmit` passed after final UI edits.
- Focused ESLint passed for new public pages, homepage components, Header/Footer, ThemeCustomizer, settings page and SiteInfoSection. Broader touched-file lint retains existing React hook errors in ThemeProvider, BlogPageClient and ProfileSection, plus existing image/unused-variable warnings; relevant original code was compared with HEAD.
- Browser checked desktop homepage and feature navigation, 390 px mobile homepage/demo controls/menu/Escape, help accordion, about/login/privacy/terms, reading-space navigation, notes authentication redirect, settings unauthenticated guard, writing login prompt, and public article navigation. At 320 px, checked workspace and login layout for horizontal overflow.
- Independent filesystem review identified unsupported publishing instructions and missing guest theme/article navigation. All three corrected; no backend changes made.
- Logged-in editor/account screens were reviewed in code, not exercised through authentication. No content was created/deleted and no authentication bypass used.
- Motion can be paused or stepped manually; CSS honors reduced motion and the auto-cycle follows the preference.
- No deployment. Operator identity, filing details, private contact and final legal policy review remain outside this UI task. Current library is still public; AI integration is unchanged.

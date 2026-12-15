# Homepage Motion Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for inline implementation and a final fresh review.

**Goal:** Replace the small looping demo with a dimensional hero and a continuous scroll-led reading-to-writing sequence.
**Architecture:** Server page retains auth-aware CTA. Client HeroScene owns pointer and pause interactions. ProductStory owns scroll measurement and deterministic CSS custom properties; CSS handles geometry and rendering. Styles stay local to homepage; marketing navigation styles preserved.
**Tech Stack:** React, CSS modules, SVG, requestAnimationFrame, IntersectionObserver; no added dependencies.
**Spec:** docs/superpowers/specs/2026-12-11-home-motion-design.md

## Global Constraints
White/gold. Minimal copy. Original illustrative content. No backend changes. No autoplay without pause; reduced motion supported. No global wheel/touch interception. Existing auth fix retained.

## Review Focus
- Sticky positioning and page overflow on desktop/mobile.
- Scroll restoration, resize, browser navigation and anchor jumps.
- Reduced-motion and pause/offscreen animation cleanup.
- Pointer precision/coarse device fallback and keyboard controls.
- SSR/no-JS content remains readable; no misleading real-product claim.

### Task 1: Hero and visual structure
- [x] Build original layered document art, CSS geometry, entrance/ambient animation and pause/pointer handling.
- [x] Replace old hero layout; retain auth CTA and navigation.

### Task 2: Scroll narrative
- [x] Implement sticky reader/highlight/writing stage and deterministic scroll interpolation.
- [x] Implement direct scene selection and reduced-motion/static fallback.
- [x] Remove old ProductDemo and unused homepage CSS; retain relevant shared navigation classes.

### Task 3: Verification
- [x] Focused ESLint and TypeScript; diff whitespace check.
- [x] Browser desktop, mobile/short viewport, scene selection, natural scroll/reverse, pause/resume and links.
- [x] Read-only independent review; fix regressions, save screenshots, leave homepage preview.


## Verification and rulings
- Continued in current dedicated branch/workspace to preserve the existing running preview and all prior UI/auth changes. No commits, publish or backend mutations.
- `pnpm exec eslint app/page.tsx app/components/home/*.tsx`, `pnpm exec tsc --noEmit`, and `git diff --check` passed.
- Browser observed ePlayerX's layered drift/recession and Linear's large product presentation. No external visual assets copied.
- Desktop 1440×900 / 1280×720: verified anchor navigation, three scenes, sticky positioning, natural forward/reverse scroll and scene controls.
- Mobile 390×844, 650×700, 320×568: verified no horizontal overflow and heading/stage/control bounds. Mobile captions explicitly split into two lines.
- Very short 620×320 viewport: verified static mode and direct scene selection, positive stage height (460px), no horizontal overflow.
- Independent review identified vertical sizing and svh/innerHeight mismatch; fixed by reserving space around stage and measuring rendered sticky height. Added static mode below 480px viewport height. Reduced-motion logic is reviewed and uses the same static/manual mode; operating-system preference was not changed during browser tests.
- Hero pause/resume and reduced-motion CSS remain available; animation observers/listeners/RAF clean up on unmount.

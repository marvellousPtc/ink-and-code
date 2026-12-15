# Product Homepage Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the approved white-and-gold product homepage with meaningful interactive motion.

**Architecture:** Keep the page server-rendered for session-aware CTA routing. Isolate homepage styles with CSS modules and interaction in a small client demo. Select homepage-specific navigation/footer without changing other routes.

**Tech Stack:** Next.js App Router, React, CSS modules, existing lucide-react icons.

**Spec:** docs/superpowers/specs/2026-12-11-product-homepage-design.md

## Global Constraints
- Homepage only; no backend, payment, AI, privacy-permission changes.
- Keep white and gold, no dependencies, no fabricated service or compliance claims.
- Support keyboard, mobile, reduced motion and pause for the automatic demo.

## Review Focus
- Homepage palette must remain legible under existing dark/custom themes.
- Small viewport must not overflow or hide navigation.
- Demo controls must stop automatic changes and expose current state.
- Anchor targets and CTA destinations must exist.
- Marketing copy must not promise private file isolation or unimplemented features.

### Task 1: Homepage and navigation
- [x] Replace app/page.tsx with product narrative and real existing CTA destinations.
- [x] Add app/components/home/ProductDemo.tsx and home.module.css for responsive, accessible demo and styling.
- [x] Add homepage navigation and footer; preserve other routes.
- [x] Run focused ESLint and TypeScript checks.

### Task 2: Visual verification
- [x] Start local server; inspect desktop and mobile views in browser.
- [x] Exercise demo tabs/pause, FAQ and navigation; correct issues.
- [x] Obtain independent final code review; verify any necessary fixes.
- [x] Leave a preview and report scope accurately.

## Execution notes
- User explicitly requested implementation; continue without another approval gate.
- Work on a dedicated branch in the existing clean checkout so the local preview uses the user's workspace.
- For this reversible presentation change, browser behavior checks replace implementation-mirroring unit tests.

## Verification results
- TypeScript: `pnpm exec tsc --noEmit` passed.
- ESLint: homepage, home components and Footer passed. Existing Header set-state-in-effect error reproduced from HEAD; unchanged legacy behavior, deferred.
- `git diff --check` passed.
- Browser: 390px mobile navigation, FAQ disclosure, demo manual selection/pause; 640px navigation and 1440px three-column cards checked, no horizontal overflow.
- Read-only independent review identified low contrast; body text and CTA backgrounds corrected. Rechecked text/background ratios: 4.55–5.36:1 for tested pairs.
- Reviewer did not assess deployed backend, authenticated flow or production setup; no backend/production-readiness claim is made.
- Reduced-motion code path reviewed; OS preference was not changed during browser checks.

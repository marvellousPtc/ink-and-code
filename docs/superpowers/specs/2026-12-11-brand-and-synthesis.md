# Brand, continuous demo, and viewpoint workbench

User delegated design and feature choice and explicitly asked for implementation. Keep white/gold; remove paper fan, replace huge slogan with a vector book/nib logo; reduce captions. No further design approval needed under session authorization.

## Visual
An original folded-page / nib mark becomes the homepage hero and navigation identity. Warm white, restrained metallic gold, generous space. Remove decorative book covers and fan to focus on the mark. Gentle lighting and pointer depth, controllable and reduced-motion aware.

A continuous 18-second product demonstration: reading → text selection → highlight → typing a personal note → evidence grouping → a sourced draft. Playback starts only in view, pauses offscreen/hidden, allows pause and manual phase navigation. Reduced motion shows complete static steps. No scroll hijacking, sticky dead space, or changing large captions. One heading: 从阅读，到见解.

## Real feature: 观点工作台
Readwise already covers review; Heptabase covers linked cards; MarginNote covers study maps. Differentiation here is a focused workflow, not a unique-in-market claim. Ask a question, pick personal highlights across books, group as 支持/反例/待验证, write own judgment, save a sourced unpublished article draft. No AI or platform quota needed. Sources link to personal note context. Workbench can resume from a session-scoped per-user draft; server output uses authenticated source records, never client-provided quotations. No schema migration, no public library changes.

Limits: 24 sources, title 120 chars, conclusion 10000 chars. Validate payload, reject duplicate/missing/foreign sources; store source and user text as literal nodes in serialized Tiptap JSON. Saved draft opens directly in existing editor. No publication. Source snapshots remain in draft even if the source later changes/deletes.

References: https://docs.readwise.io/reader/docs ; https://wiki.heptabase.com/pdf-annotation ; https://www.marginnote.com/en/features/

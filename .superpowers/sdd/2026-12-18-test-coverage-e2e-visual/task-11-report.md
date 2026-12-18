# Task 11: Accessibility checks

## What I implemented

- Added `runAxe(page)` with WCAG 2 A/AA tags. It filters to critical/serious findings and excludes only `color-contrast`, documented as a separately tracked known issue.
- Added axe coverage for `/map`, `/collect`, `/guide`, `/guide/story`, `/catalog/vehicles`, and `/more`.
- Added desktop keyboard reachability coverage for nav links and global search, plus accessible filter sheet naming and Escape dismissal coverage.
- Added Escape dismissal to shared `Sheet` with a document keydown listener and cleanup. No visual or copy changes.

## What I tested and results

- `npm run test:e2e -- tests/e2e/a11y.spec.ts`: **15 passed, 1 skipped** (mobile keyboard order is desktop layout specific). All six route scans and Escape behavior pass in desktop/mobile projects. Wrangler's absent `VICE_CITY_API_KEY` warning is informational.
- `npx tsc -p tsconfig.e2e.json`: passed.
- `npm test`: first run had one failure in the pre-existing `GlobalSearch` aria-activedescendant DOM test; immediate rerun passed: **108 files, 579 tests passed**.
- `npm run build`: passed.

## TDD Evidence

- RED: initial E2E run found Escape did not close the sheet on desktop or mobile; all route axe checks passed. The keyboard test initially assumed the desktop nav order on mobile.
- GREEN: after adding Escape behavior and scoping nav-order check to desktop, E2E passed (15 passed, 1 skipped).

## Files changed

- `tests/e2e/fixtures/a11y.ts`
- `tests/e2e/a11y.spec.ts`
- `src/components/ui.tsx`

## Self-review findings

- No serious/critical axe findings on the six routes.
- Shared Sheet Escape handler registers only while sheet component is mounted and removes listener on unmount.
- Only `color-contrast` is allowed; no other axe rules are suppressed.

## Issues or concerns

- One transient unrelated unit test failure (`GlobalSearch` active descendant) occurred on the first `npm test` run; full rerun passed.
- No moderate/minor violations were included in failure criteria or reported by the harness.

## Fix round 1/5

### What changed

- Filter sheet test focuses the 筛选 button and activates it with Enter, verifies the named dialog is visible, then presses Escape.
- Keyboard navigation test activates 全局搜索 with Enter and asserts 搜索条目 combobox receives focus.
- `runAxe` now returns blocking critical/serious findings separately from moderate/minor concerns. Route tests attach concerns to Playwright test annotations and assert only blocking findings are empty.

### Covering tests

- `tests/e2e/a11y.spec.ts`: six route scans, desktop nav/search keyboard access, and filter sheet keyboard activation/Escape dismissal.
- No production code changed in this round.

### Exact commands and outputs

- `npm run test:e2e -- tests/e2e/a11y.spec.ts` — exit 0; 15 passed, 1 skipped. Wrangler emitted informational missing `VICE_CITY_API_KEY` warning.
- `npx tsc -p tsconfig.e2e.json` — exit 0.
- `npm test` — exit 0; 108 test files passed, 579 tests passed.
- `npm run build` — not run; production source was not changed in this round.

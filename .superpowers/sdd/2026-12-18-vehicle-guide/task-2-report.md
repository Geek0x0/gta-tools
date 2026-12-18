# Task 2 Report: Guide page and route

## Implementation

- Added lazy-loaded `/guide/vehicles` page with nav-backed search and group filters, 60-row pagination, result count and progress, empty/loading/error states, source note, and catalog detail links.
- Reused `filterGuideVehicles`, `groupVehicles`, and `vehicleGuideText` from Task 1. Non-empty groups only are shown; each chip name includes its count.
- Added minimal local row styles for long text wrapping and narrow viewports. No catalog/map behavior, data, or dependencies changed.
- Added DOM coverage for committed 594-vehicle totals and counts, fixture group/search/empty behavior, catalog links, and load-more.

## TDD evidence

- RED: `npx vitest run src/pages/GuideVehiclesPage.test.tsx` failed because `./GuideVehiclesPage` could not be resolved.
- GREEN: `npx vitest run src/pages/GuideVehiclesPage.test.tsx src/lib/vehiclesGuide.test.ts` passed: 20 tests.

## Verification

- `npm test`: 90 files passed, 507 tests passed.
- `npm run build`: TypeScript, Vite SSR/client builds, and build cleanup succeeded.
- `git diff --check`: passed before commit.

## Files changed

- `src/pages/GuideVehiclesPage.tsx`
- `src/pages/GuideVehiclesPage.test.tsx`
- `src/App.tsx`
- `src/styles.css`

## Self-review

- Confirmed route is lazy-loaded and no navigation item was added.
- Confirmed query and group are persisted with `useNavState`, and pagination reset key uses `[query, group]` with step 60.
- Confirmed display uses existing acquisition helper and preserves unknown group rows through the helper's `other` grouping.
- No unrelated working tree changes were present.

## Follow-up fix: total count denominator

- Changed result count denominator and progress total to `vehicles.length`, so filtering/group selection does not change the total shown.
- Added fixture assertions verifying `显示 2 / 3` after group filtering and `显示 1 / 3` after search filtering.
- Covering test file: `src/pages/GuideVehiclesPage.test.tsx`.
- Command run: `npx vitest run src/pages/GuideVehiclesPage.test.tsx`.
- Output: 1 test file passed; 4 tests passed.

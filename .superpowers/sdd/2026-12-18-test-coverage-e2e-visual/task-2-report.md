# Task 2 report: Extract MapPage logic and PointCard

## Implemented

- Added `visiblePoints`, `shouldCluster`, and `quickLayerIds` in `src/lib/mapView.ts`; MapPage now delegates those computations.
- Added `codesForPoint` in `src/lib/placeCodes.ts`, preserving explicit point codes as priority and safe parsing for safe categories.
- Moved PointCard into `src/components/PointCard.tsx` and removed its local MapPage definition. UI copy and interactions are retained.
- Added unit tests for map view and place codes, plus six DOM behavior tests for PointCard.
- Signatures match the brief. `PlacePoint`/`PlacesData` use existing definitions from `src/data/types.ts`.

## TDD evidence

- RED: `npx vitest run src/lib/mapView.test.ts src/lib/placeCodes.test.ts` failed both suites because `./mapView` and `./placeCodes` did not exist (0 tests run).
- GREEN: after implementation, the same command passed: 2 files, 9 tests.
- The first full `npm test` had 1 DOM test assertion failure because the status text also appeared in the description. Tightened the test to assert the `.status-tag` specifically.
- Final `npm test`: passed, 94 files and 524 tests.
- Initial build identified an unused `Code` import after component extraction; removed it.
- Final `npm run build`: passed (`tsc -b`, Vite client/SSR build, and `clean-build.ts`).

## Commands and results

- `npx vitest run src/lib/mapView.test.ts src/lib/placeCodes.test.ts` — initial expected RED, then 2 files / 9 tests passed.
- `npm test` — final: 94 files / 524 tests passed.
- `npm run build` — final: passed.
- `git commit -m "refactor: extract map view logic and point card for testability"` — created commit `f58a468`.

## Files changed

- `src/lib/mapView.ts`
- `src/lib/mapView.test.ts`
- `src/lib/placeCodes.ts`
- `src/lib/placeCodes.test.ts`
- `src/components/PointCard.tsx`
- `src/components/PointCard.dom.test.tsx`
- `src/pages/MapPage.tsx`

## Self-review and concerns

- Quick layer groups are expanded from `PlacesData.groups` and filtered through category metadata, matching the requested behavior.
- Collection points still bypass normal category filtering; route mode selects only route category and ignores `hideFound`; normal mode applies `hideFound`.
- No runtime dependencies added and no generated public resources touched.
- No outstanding concerns.

## Fix round 1/5: route hideFound behavior

- Review finding confirmed: original MapPage applied `hideFound` to route points too. Removed the route-mode exemption in `visiblePoints`.
- Updated route-mode test to assert found route points disappear with `hideFound: true`, reappear with `false`, and other categories remain excluded.
- `npx vitest run src/lib/mapView.test.ts` — passed, 1 file / 6 tests.
- First `npm test` attempt hit an unrelated MorePage Escape/focus assertion (1 failed, 523 passed); immediate rerun passed, 94 files / 524 tests.
- `npm run build` — passed (`tsc -b`, Vite SSR/client builds, clean-build).
- Fix commit: `37d4e07` — `fix: preserve hide found behavior in route view`.

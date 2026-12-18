# Task 3 Report: Vehicle guide entry points

## Implementation

- Added the vehicle guide row after the cheats row in `GuidePage`, using `loadVehicles` and including its state in the existing loading and error handling arrays. The displayed count comes from loaded vehicle data and is 594.
- Added the `获取指南` catalog header link in `VehiclesTab` without changing catalog filters or behavior.
- Added the vehicle guide row in the More page 攻略 section. It follows the weapon guide style and uses `Link` inside the router with an anchor fallback outside the router.
- Updated the affected GuidePage test mock and assertions to verify the new row and count.

## Files changed

- `src/pages/GuidePage.tsx`
- `src/pages/VehiclesTab.tsx`
- `src/pages/MorePage.tsx`
- `src/pages/GuidePage.test.ts`

## Verification

- Focused page tests: 5 files passed, 19 tests passed.
- `npm test`: 90 files passed, 507 tests passed.
- `npm run build`: TypeScript check and production build passed.
- After moving the MorePage row into the correct 攻略 section, affected MorePage tests passed: 2 files, 16 tests.
- `git diff --check`: passed.

## Self-review

- All three links target `/guide/vehicles` and use spec copy `594 辆车 · 获取方式与位置`.
- GuidePage renders count from loaded data, not a hardcoded count.
- MorePage SSR fallback is preserved; catalog filtering and behavior remain untouched.
- No unrelated source files changed.

# Testing

This runbook describes local and CI test workflows. The design rationale and full test-layer specification are in [testing-strategy.md](testing-strategy.md).

## Test layers

| Layer | Tool and environment | Responsibility |
|---|---|---|
| Unit | Vitest, Node | Pure functions, builders, and data transformations. |
| Component/page | Vitest + Testing Library, jsdom | DOM, interaction, and state branches; not Leaflet rendering. |
| Data contract | Vitest, Node | Committed JSON schemas, counts, references, and size budgets. |
| Infrastructure | Vitest, Node | CI workflows, headers, resource guard, and documentation consistency. |
| Worker | Vitest, Node | Proxy allowlists, pagination, timeouts, caching, and rate limits. |
| E2E | Playwright, Chromium desktop and mobile | Routes, Leaflet, localStorage, and file upload/download. |
| Visual regression | Playwright screenshots, Chromium desktop and mobile | Pixel baselines for pages and key states. |
| Accessibility | axe + Playwright, Chromium desktop | WCAG A/AA scans and keyboard access. |
| Post-deploy | `scripts/smoke.ts`, real network | Production URL smoke check and rollback signal. |

## Local commands

```sh
npm test
npm run test:coverage
npx playwright install chromium
npm run test:e2e
npm run test:visual
```

`npm run test:e2e` includes E2E, visual, and accessibility specs. First browser run requires Chromium installation. Use `npm run build` for TypeScript and production build verification.

## Coverage thresholds

`npm run test:coverage` measured statements 74.73%, branches 73.26%, functions 72.20%, and lines 77.43%. It enforces statements 73%, branches 72%, functions 71%, and lines 76% (measured coverage rounded down minus one percentage point). Coverage includes `src/**`, `worker/**`, and `scripts/**`, excluding tests, declarations, `src/main.tsx`, `src/test/**`, and `scripts/spec/**`.

Thresholds are a ratchet: only raise them, following measured coverage rounded down minus one percentage point. Never lower a threshold; a proposed exception requires its reason in the PR description and an explicit policy update.

## Deterministic browser tests

- Run against the Vite server at `127.0.0.1:4173`, with fixed `APP_VERSION=0.1.0` and `APP_COMMIT=abc1234`.
- Use fixed `zh-CN` locale, UTC timezone, dark color scheme, reduced motion, and device scale factor 1.
- Intercept external network requests, including HD PMTiles, aerial tiles, and third-party images. Replace tiles with inline 1×1 PNG data; do not add binary fixtures.
- Keep default map base set to aerial and assert map readiness through `.map[data-map-ready="1"]`, not fixed sleeps.
- Generate visual baselines on Ubuntu 24.04 with `fonts-noto-cjk` installed. The app's body font stack resolves to `Noto Sans CJK SC`; without that package, Chromium falls back to a different CJK font and screenshot text rendering changes. CI pins `runs-on: ubuntu-24.04` and installs `fonts-noto-cjk` before running Playwright. Changing the runner OS or CJK font package requires regenerating and reviewing baselines in the same PR.

## Visual baseline updates

Run `npm run test:visual:update` after an intentional UI change. A human must review the generated screenshot diff manually before committing reviewed baselines under `tests/e2e/__screenshots__/` with the related code change. Explain any Playwright upgrade drift in the same PR. CI never updates baselines automatically.

## CI artifacts

The CI workflow uploads `coverage/` as the `coverage` artifact on every run. When a job fails, it uploads `playwright-report/` and `test-results/` together as `playwright-report`; both artifacts are retained for 7 days.

## Troubleshooting failures

- For browser failures, download the `playwright-report` artifact and open its HTML report with `npx playwright show-report playwright-report`.
- Inspect `test-results/` for Playwright traces, screenshots, and failure attachments. Locally, rerun a failing spec with `npx playwright test --trace on`.
- For local browser launch errors, run `npx playwright install chromium`.
- For screenshot diffs, check fixed version/timezone, fonts readiness, map readiness, intercepted network responses, and animations before updating a baseline.

## Accessibility exceptions

Only `color-contrast` is on the documented exception list. `critical` and `serious` axe violations block CI; the `color-contrast` exception is tracked centrally in `tests/e2e/fixtures/a11y.ts` with its reason. `moderate` and `minor` violations are reported but do not block CI.

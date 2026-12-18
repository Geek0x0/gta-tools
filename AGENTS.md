# Commands

- `npm run dev`: local dev server (Vite + Workers runtime)
- `npm run build`: typecheck and build
- `npm test`: run vitest
- `npm run test:coverage`: run vitest with coverage thresholds
- `npm run test:e2e`: run Playwright E2E, visual, and accessibility tests (install Chromium first with `npx playwright install chromium`)
- `npm run test:visual`: run visual regression tests
- `npm run data`: download upstream data; regenerates `public/data`, `public/tiles-aerial` and `public/img`
- `npm run bench`: regenerate the competitor gap report (no network)
- `npm run deploy`: build and deploy with wrangler
- After `npm run data` regenerates tiles-aerial or images, restart `npm run dev` (the dev server does not pick up re-created files under `public/`).

- HD base tiles come from the GTAVIMap CDN; if it becomes unavailable, follow the R2 self-hosting plan in `docs/r2-selfhost-plan.md`.

## Resource storage policy

- This rule is permanent and applies to all phases, not only a specific plan.
- Never commit large or generated resources (for example `public/img`, `public/tiles-aerial`, PMTiles archives, cache/artifact bundles, or other many/large files) to git.
- CI must obtain or restore these resources (asset-manifest cache/artifact or data generation workflow) and deploy them; local/generated resources stay gitignored.
- Small source-of-truth data and metadata (for example `public/data/*.json`, `scripts/spec/asset-manifest.json`, and fixed spec archives) may remain committed under the existing P0-A2 design.
- New features and plans must state how large/generated resources are obtained in CI and must not add them to the repository.

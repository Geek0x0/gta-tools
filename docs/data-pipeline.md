# Data pipeline

Main deploy consumes committed `public/data` and committed
`scripts/spec/asset-manifest.json`. Generated `public/img` and
`public/tiles-aerial` are restored from Actions cache keyed by
`gta-assets-${{ hashFiles('scripts/spec/asset-manifest.json') }}`. On a cache
miss, main regenerates them with `npm run data`, then fails if the generated
data or manifest differs from the committed files before saving the new cache.
Source markers live under `.cache/source-markers` outside `public/`. The build
runs `node scripts/clean-build.ts` after Vite to remove any `.dev.vars` or
`.source` files from the Cloudflare Build Output
(`.cloudflare/output/v1/workers/default`).

## Seeding and refreshing the cache

Dispatch **Data Refresh** from `main` (Actions UI, or
`gh workflow run data-refresh.yml --ref main`) before merging changes to
`public/data` or `scripts/spec/asset-manifest.json`, and before the first
rollout. Confirm the cache save step succeeds. A main deploy cache miss is
self-healing: CI regenerates the assets and verifies the committed data before
saving the cache. If regeneration detects upstream drift, review the diff and
open a PR with regenerated data and manifest.

Data Refresh runs, in order:

1. `npm test` on committed data
2. `npm run data`
3. `npm run assets:verify`
4. upload the `generated-assets` artifact
5. save the cache (main only, best-effort via `continue-on-error`)
6. `git diff --quiet -- public/data scripts/spec/asset-manifest.json`

On drift, review the artifact and open a PR with regenerated data and manifest.
After merging, ensure refresh has seeded the new manifest cache key.

## Local verification

```sh
npm run data
npm test
npm run build
npm run assets:verify -- --require-dist
```

Local `npm run data` needs `.cache` and network access. Source markers are
written under `.cache/source-markers`, not `public/`. `npm run build` removes
any `.dev.vars` or `.source` files from the Cloudflare Build Output (`.cloudflare/output/v1/workers/default`); `.source` is excluded from the
manifest and output.

# Deploy runbook

Deploy URL: <https://gta-tools.kody-shi.workers.dev>

Main deploys run from the CI workflow on pushes to `main`. Before the first
rollout or after changes to `public/data` or `scripts/spec/asset-manifest.json`,
seed the generated-assets cache from `main` (see `docs/data-pipeline.md`):

```sh
gh workflow run data-refresh.yml --ref main
```

Confirm the **Data Refresh** run saves the cache keyed by the committed
manifest. A cache miss fails main deploy before build/deploy.

## Deploy flow

CI restores the manifest-keyed asset cache, runs `npm run build` and
`npm run assets:verify -- --require-dist`, then deploys with
`npx cf deploy --prebuilt`. After deploy it runs the smoke check against
`https://gta-tools.kody-shi.workers.dev` with `SMOKE_BASE_URL` set. If smoke
fails, CI runs `npx wrangler rollback --yes` automatically.

## Smoke check

Run the smoke check manually against the deployed app (or another base URL):

```sh
npm run smoke
SMOKE_BASE_URL=https://gta-tools.kody-shi.workers.dev npm run smoke
```

The CLI prints `smoke ok` and exits 0 when `/` (HTML with `id="root"`),
`/data/places.json` (non-empty `points` array), `/favicon.svg`, and
`/api/vc/gangs/` (structured JSON object with an `error` object, `data` array,
or `gangs` array) pass. A structured Worker JSON error response is accepted, so
an upstream outage does not trigger rollback.

## Rollback

Roll back the deployed Worker to the previous version:

```sh
npx wrangler rollback --yes
```

CI runs the same command automatically when the smoke step fails. Use
`npx wrangler deployments list` to inspect versions before rolling back
manually. After a rollback, verify with `npm run smoke` and check the Data
Refresh cache state if the failure was caused by missing generated assets.

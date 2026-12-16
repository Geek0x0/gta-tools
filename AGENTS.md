# Commands

- `npm run dev`: local dev server (Vite + Workers runtime)
- `npm run build`: typecheck and build
- `npm test`: run vitest
- `npm run data`: download upstream data; regenerates `public/data`, `public/tiles-aerial` and `public/img`
- `npm run deploy`: build and deploy with wrangler
- After `npm run data` regenerates tiles-aerial or images, restart `npm run dev` (the dev server does not pick up re-created files under `public/`).

- HD base tiles come from the GTAVIMap CDN; if it becomes unavailable, follow the R2 self-hosting plan in `docs/r2-selfhost-plan.md`.

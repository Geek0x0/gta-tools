import { join } from "node:path";

/** Cloudflare Vite plugin 2's Build Output API root. */
export const BUILD_OUTPUT_ROOT = join(".cloudflare", "output", "v1", "workers", "default");
/** Static assets emitted by the Cloudflare Vite plugin. */
export const BUILD_ASSETS_DIR = join(BUILD_OUTPUT_ROOT, "assets");

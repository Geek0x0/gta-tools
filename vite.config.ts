import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version: string;
};

function appVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  const base = /^(\d+\.\d+)\./.exec(pkg.version)?.[1];
  // CI builds get a per-run patch number; local builds keep the package version.
  return process.env.GITHUB_RUN_NUMBER && base ? `${base}.${process.env.GITHUB_RUN_NUMBER}` : pkg.version;
}

function appCommit(): string {
  if (process.env.APP_COMMIT) return process.env.APP_COMMIT.slice(0, 7);
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

export default defineConfig({
  plugins: [react(), cloudflare()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __APP_COMMIT__: JSON.stringify(appCommit()),
  },
});

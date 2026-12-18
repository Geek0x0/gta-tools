export type ResourceFile = { path: string; size: number };

/** 1 MiB. Exactly this many bytes is allowed; anything strictly larger is blocked. */
export const LARGE_FILE_LIMIT = 1_048_576;

/** Generated directories that must never be committed. */
export const BLOCKED_PREFIXES = [
  "public/img/",
  "public/tiles-aerial/",
  "dist/",
  ".cache/",
] as const;

/** Binary/generated asset extensions (matched case-insensitively). */
export const BLOCKED_EXTENSIONS = [
  ".pmtiles",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".avif",
  ".svg",
  ".ico",
  ".bmp",
  ".tif",
  ".tiff",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".mp4",
  ".webm",
  ".mp3",
  ".wav",
  ".ogg",
] as const;

/** Committed source-of-truth files; checked before prefix/extension/size rules. */
export const ALLOWED_PATHS = [
  "public/data/**/*.json",
  "scripts/spec/asset-manifest.json",
  "scripts/spec/gtavimap-2026-12-16.zip",
  "scripts/spec/vice-atlas-cars.json",
  "public/favicon.svg",
  "tests/e2e/__screenshots__/**/*.png",
] as const;

function escapeRegExp(char: string): string {
  return char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Converts a small POSIX glob (`*`, `**`, `**\/`) into an anchored RegExp. */
function globToRegExp(pattern: string): RegExp {
  let source = "";
  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern[i];
    if (char === "*") {
      if (pattern[i + 1] === "*") {
        i += 1;
        if (pattern[i + 1] === "/") {
          i += 1;
          source += "(?:.*/)?";
        } else {
          source += ".*";
        }
      } else {
        source += "[^/]*";
      }
      continue;
    }
    source += escapeRegExp(char);
  }
  return new RegExp(`^${source}$`);
}

const ALLOWED_MATCHERS = ALLOWED_PATHS.map(globToRegExp);

/**
 * Parses `git cat-file -s` output, failing closed on anything that is not a
 * non-negative safe integer. git prints a plain decimal byte count.
 */
export function parseGitBlobSize(stdout: string): number {
  const text = stdout.trim();
  if (!/^\d+$/.test(text)) {
    throw new Error(`invalid git blob size: ${JSON.stringify(stdout)}`);
  }
  const size = Number(text);
  if (!Number.isSafeInteger(size) || size < 0) {
    throw new Error(`invalid git blob size: ${JSON.stringify(stdout)}`);
  }
  return size;
}

function normalizePath(path: string): string {
  const normalized = path.replaceAll("\\", "/");
  return normalized.startsWith("./") ? normalized.slice(2) : normalized;
}

function isAllowed(path: string): boolean {
  return ALLOWED_MATCHERS.some((matcher) => matcher.test(path));
}

/**
 * Returns one path-specific violation per rejected file.
 * The allowlist wins over blocked prefixes, blocked extensions and the size limit.
 */
export function checkResources(files: ResourceFile[]): string[] {
  const violations: string[] = [];

  for (const file of files) {
    const path = normalizePath(file.path);
    if (isAllowed(path)) continue;

    const prefix = BLOCKED_PREFIXES.find((candidate) => path.startsWith(candidate));
    if (prefix !== undefined) {
      violations.push(`${path}: generated resource directory is never committed (${prefix})`);
      continue;
    }

    const lowerPath = path.toLowerCase();
    const extension = BLOCKED_EXTENSIONS.find((candidate) => lowerPath.endsWith(candidate));
    if (extension !== undefined) {
      violations.push(`${path}: generated or binary asset type is never committed (${extension})`);
      continue;
    }

    if (file.size > LARGE_FILE_LIMIT) {
      violations.push(
        `${path}: ${file.size} bytes exceeds the ${LARGE_FILE_LIMIT} byte commit limit`,
      );
    }
  }

  return violations;
}

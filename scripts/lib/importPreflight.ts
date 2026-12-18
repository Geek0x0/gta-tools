import { existsSync } from "node:fs";
import { join } from "node:path";

export const REQUIRED_INPUTS: readonly string[] = [
  "scripts/spec/gtavimap-2026-12-16.zip",
  "scripts/spec/vice-atlas-cars.json",
];

export function importArgs(argv: string[]): { help: boolean } {
  return { help: argv.includes("--help") };
}

export function preflightImport(root: string): string[] {
  return REQUIRED_INPUTS
    .filter((input) => !existsSync(join(root, input)))
    .map((input) => `missing required import input: ${input}`);
}

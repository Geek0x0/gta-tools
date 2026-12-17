import { createHash } from "node:crypto";
import { unzipSync } from "fflate";

export interface SnapshotArchive {
  snapshot: string;
  archive: string;
  sha256: string;
}

export function readSnapshotArchive(bytes: Uint8Array, expectedSha256: string): Record<string, Uint8Array> {
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== expectedSha256) throw new Error(`snapshot sha256 mismatch: ${actual}`);
  return unzipSync(bytes);
}

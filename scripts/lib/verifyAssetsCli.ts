import { verifyAssets } from "./verifyAssets.ts";

export type CliIo = { log: (msg: string) => void; error: (msg: string) => void };

export function verifyArgs(argv: string[]): { requireDist: boolean } {
  return { requireDist: argv.includes("--require-dist") };
}

export async function runVerifyAssets(
  root: string,
  argv: string[],
  io: CliIo,
  verify: typeof verifyAssets = verifyAssets,
): Promise<number> {
  const errors = await verify(root, verifyArgs(argv));
  if (errors.length > 0) {
    for (const error of errors) io.error(error);
    return 1;
  }

  io.log("assets verified");
  return 0;
}

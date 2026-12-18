import { smokeChecks } from "./smoke.ts";

export type CliIo = { log: (msg: string) => void; error: (msg: string) => void };

export async function runSmoke(
  baseUrl: string,
  io: CliIo,
  checks: typeof smokeChecks = smokeChecks,
): Promise<number> {
  const errors = await checks(baseUrl);
  if (errors.length > 0) {
    for (const error of errors) io.error(error);
    return 1;
  }

  io.log("smoke ok");
  return 0;
}

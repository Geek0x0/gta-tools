import { smokeChecks } from "./lib/smoke.ts";

const baseUrl = process.env.SMOKE_BASE_URL ?? "https://gta-tools.kody-shi.workers.dev";
const errors = await smokeChecks(baseUrl);

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}

console.log("smoke ok");

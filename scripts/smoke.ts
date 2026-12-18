import { runSmoke } from "./lib/smokeCli.ts";
const baseUrl = process.env.SMOKE_BASE_URL ?? "https://gta-tools.kody-shi.workers.dev";
process.exitCode = await runSmoke(baseUrl, console);

// npm run cloudflare:keys        gives the live site its keys (.env.live)
// npm run cloudflare:keys:test   gives the test site its keys (.env.local)
//
// After the first deploy, and again whenever a key changes. Shows names only, never values.
import { spawnSync } from "node:child_process";
import { env, siteKeys } from "./cloudflare-env.mjs";

const keys = siteKeys();
console.log(`Setting ${Object.keys(keys).length} keys: ${Object.keys(keys).sort().join(", ")}`);
const done = spawnSync("npx", ["wrangler", "secret", "bulk", "-c", "cloudflare/app.jsonc", `--env=${env}`], { input: JSON.stringify(keys), stdio: ["pipe", "inherit", "inherit"] });
process.exit(done.status ?? 1);

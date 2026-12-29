// npm run cloudflare:deploy        the live site
// npm run cloudflare:deploy:test   test.showthrough.com
//
// The website first, then the front: pages people get then never ask for files that aren't there yet.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const env = process.argv[2] === "test" ? "test" : "";
const config = readFileSync(new URL("../cloudflare/app.jsonc", import.meta.url), "utf8");
if (config.includes(env ? "PUT_TEST_HYPERDRIVE_ID_HERE" : "PUT_LIVE_HYPERDRIVE_ID_HERE")) {
  console.error("Put the database's Hyperdrive id in cloudflare/app.jsonc first (README.md, \"Hosting\").");
  process.exit(1);
}
// Public values are written into the pages while building: for the live site the live ones.
const live = new URL("../.env.live", import.meta.url);
const all = !env && existsSync(live) ? parseEnv(readFileSync(live, "utf8")) : {};
const open = Object.fromEntries(Object.entries(all).filter(([name, value]) => name.startsWith("NEXT_PUBLIC_") && value));
const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit", env: { ...process.env, ...open } });
run("npm", "run", "cloudflare:build");
for (const part of ["app", "front"]) run("npx", "wrangler", "deploy", "-c", `cloudflare/${part}.jsonc`, `--env=${env}`);

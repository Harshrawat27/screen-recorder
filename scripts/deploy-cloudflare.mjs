// npm run cloudflare:deploy        the live site
// npm run cloudflare:deploy:test   test.showthrough.com
//
// The website first, then the front: pages people get then never ask for files that aren't there yet.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const env = process.argv[2] === "test" ? "test" : "";
const config = readFileSync(new URL("../cloudflare/app.jsonc", import.meta.url), "utf8");
if (config.includes(env ? "PUT_TEST_HYPERDRIVE_ID_HERE" : "PUT_LIVE_HYPERDRIVE_ID_HERE")) {
  console.error("Put the database's Hyperdrive id in cloudflare/app.jsonc first (README.md, \"Hosting\").");
  process.exit(1);
}
const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit" });
run("npm", "run", "cloudflare:build");
for (const part of ["app", "front"]) run("npx", "wrangler", "deploy", "-c", `cloudflare/${part}.jsonc`, `--env=${env}`);

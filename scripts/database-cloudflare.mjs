// npm run cloudflare:database        links the live site to its database (DATABASE_URL in .env.live)
// npm run cloudflare:database:test   links the test site to a copy of it (TEST_DATABASE_URL in .env.local)
//
// Makes the Hyperdrive and writes its id into cloudflare/app.jsonc. Once for each site.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { env, file, stop, values } from "./cloudflare-env.mjs";

const config = new URL("../cloudflare/app.jsonc", import.meta.url);
const text = readFileSync(config, "utf8");
const slot = env ? "PUT_TEST_HYPERDRIVE_ID_HERE" : "PUT_LIVE_HYPERDRIVE_ID_HERE";
if (!text.includes(slot)) stop("This one is linked already (cloudflare/app.jsonc).");

const name = env ? "TEST_DATABASE_URL" : "DATABASE_URL";
if (!values[name]) stop(`Add ${name} to ${file} first.`);
const url = new URL(values[name]);
// The test site changes things, so never by accident on real data.
if (env && values.DATABASE_URL && new URL(values.DATABASE_URL).hostname.replace("-pooler", "") === url.hostname.replace("-pooler", "")) {
  stop("TEST_DATABASE_URL is the same database as DATABASE_URL. Use a copy: a new branch in Neon.");
}
// Hyperdrive keeps the connections itself, so it goes straight to the database and not to Neon's own pooler.
url.hostname = url.hostname.replace("-pooler.", ".");
url.searchParams.delete("channel_binding");

const made = spawnSync("npx", ["wrangler", "hyperdrive", "create", env ? "showthrough-test" : "showthrough-live", `--connection-string=${url}`, "--caching-disabled"], { encoding: "utf8", stdio: ["inherit", "pipe", "pipe"] });
const said = `${made.stdout}\n${made.stderr}`.replaceAll(url.password, "…").replaceAll(decodeURIComponent(url.password), "…");
const id = /\b[a-f0-9]{32}\b/.exec(/"?id"?\s*[:=]\s*"?([a-f0-9]{32})/.exec(said)?.[0] ?? "")?.[0];
if (made.status !== 0 || !id) stop(`${said}\nThe database wasn't linked.`);
writeFileSync(config, text.replace(slot, id));
console.log(`Linked. Its id is in cloudflare/app.jsonc now (${id}).`);

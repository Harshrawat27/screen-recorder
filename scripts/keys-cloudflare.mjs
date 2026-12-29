// npm run cloudflare:keys        gives the live site its keys (.env.live)
// npm run cloudflare:keys:test   gives the test site its keys (.env.local)
//
// After the first deploy, and again whenever a key changes. Shows names only, never values.
import { spawnSync } from "node:child_process";
import { env, file, stop, values } from "./cloudflare-env.mjs";

// The site can't do its work without these.
const NEEDED = ["BETTER_AUTH_SECRET", "KEY_ENCRYPTION_SECRET", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BREVO_API_KEY", "DODO_PAYMENTS_API_KEY", "DODO_WEBHOOK_KEY", "DODO_PAYMENTS_ENVIRONMENT"];
const LIVE = ["CF_SAAS_ZONE_ID", "CF_SAAS_API_TOKEN", "APPSUMO_LICENSING_KEY", "APPSUMO_CLIENT_ID", "APPSUMO_CLIENT_SECRET"];
// Set in cloudflare/app.jsonc, by Hyperdrive, at build time, or only Vercel's own.
const NOT = /^(BETTER_AUTH_URL|DATABASE_URL|TEST_DATABASE_URL|NEXT_PUBLIC_.*|VERCEL.*|TURBO_.*|NX_.*|NODE_ENV|POSTGRES_.*|PG[A-Z]+|NEON_.*|.*_UNPOOLED|CLOUDFLARE_.*)$/;

const keys = Object.fromEntries(Object.entries(values).filter(([name, value]) => /^[A-Z][A-Z0-9_]*$/.test(name) && !NOT.test(name) && value));
const missing = [...NEEDED, ...(env ? [] : LIVE)].filter((name) => !keys[name]);
if (missing.length) stop(`Missing or empty in ${file}: ${missing.join(", ")}\nVercel leaves "Sensitive" ones empty. Fill those in by hand, then run this again.`);
if (!env && !keys.DODO_PAYMENTS_ENVIRONMENT.toLowerCase().startsWith("live")) stop(`DODO_PAYMENTS_ENVIRONMENT in ${file} isn't live. That's the wrong file for the live site.`);
if (env && keys.DODO_PAYMENTS_ENVIRONMENT.toLowerCase().startsWith("live")) stop(`DODO_PAYMENTS_ENVIRONMENT in ${file} is live. The test site mustn't take real payments.`);

console.log(`Setting ${Object.keys(keys).length} keys: ${Object.keys(keys).sort().join(", ")}`);
const done = spawnSync("npx", ["wrangler", "secret", "bulk", "-c", "cloudflare/app.jsonc", `--env=${env}`], { input: JSON.stringify(keys), stdio: ["pipe", "inherit", "inherit"] });
process.exit(done.status ?? 1);

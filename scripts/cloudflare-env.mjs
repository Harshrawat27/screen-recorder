// Which site a command is about, and its keys: the test one uses .env.local, the live one .env.live
// (`npx vercel env pull .env.live --environment=production`). Neither is in git. Values are never printed.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

export const env = process.argv[2] === "test" ? "test" : "";
export const file = env ? ".env.local" : ".env.live";

export function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

const read = (name) => {
  const at = fileURLToPath(new URL(`../${name}`, import.meta.url));
  return existsSync(at) ? parseEnv(readFileSync(at, "utf8")) : null;
};
export const values = read(file);
if (!values) stop(`There's no ${file} here.`);

// Vercel doesn't give "Sensitive" ones back. These are the same on this computer, so they come from there.
// (KEY_ENCRYPTION_SECRET is tried on the real data before anything is uploaded: prepare-cloudflare.mjs.)
if (!env) {
  const local = read(".env.local") ?? {};
  const taken = ["KEY_ENCRYPTION_SECRET", "BREVO_API_KEY", "APPSUMO_CLIENT_ID", "APPSUMO_CLIENT_SECRET"].filter((name) => !values[name] && local[name]);
  for (const name of taken) values[name] = local[name];
  if (taken.length) console.log(`Empty in .env.live, taken from .env.local: ${taken.join(", ")}`);
}

// The site can't do its work without these.
const NEEDED = ["BETTER_AUTH_SECRET", "KEY_ENCRYPTION_SECRET", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "BREVO_API_KEY", "DODO_PAYMENTS_API_KEY", "DODO_WEBHOOK_KEY", "DODO_PAYMENTS_ENVIRONMENT"];
const LIVE = ["CF_SAAS_ZONE_ID", "CF_SAAS_API_TOKEN", "APPSUMO_LICENSING_KEY", "APPSUMO_CLIENT_ID", "APPSUMO_CLIENT_SECRET", "FREE_ACCESS_EMAILS"];
// Set in cloudflare/app.jsonc, by Hyperdrive, at build time, or only Vercel's own.
const NOT = /^(BETTER_AUTH_URL|DATABASE_URL|TEST_DATABASE_URL|NEXT_PUBLIC_.*|VERCEL.*|TURBO_.*|NX_.*|NODE_ENV|POSTGRES_.*|PG[A-Z]+|NEON_.*|.*_UNPOOLED|CLOUDFLARE_.*)$/;

/** The keys the site gets. Stops when one is missing, or when they are for the other site. */
export function siteKeys() {
  const ours = Object.entries(values).filter(([name]) => /^[A-Z][A-Z0-9_]*$/.test(name) && !NOT.test(name));
  const keys = Object.fromEntries(ours.filter(([, value]) => value));
  const empty = env ? [] : ours.filter(([, value]) => !value).map(([name]) => name);
  const missing = [...new Set([...NEEDED, ...(env ? [] : LIVE)].filter((name) => !keys[name]).concat(empty))];
  if (missing.length) stop(`Missing or empty in ${file}: ${missing.join(", ")}\nVercel leaves "Sensitive" ones empty. Fill those in by hand, then run this again.`);
  const live = keys.DODO_PAYMENTS_ENVIRONMENT.toLowerCase().startsWith("live");
  if (!env && !live) stop(`DODO_PAYMENTS_ENVIRONMENT in ${file} isn't live. That's the wrong file for the live site.`);
  if (env && live) stop(`DODO_PAYMENTS_ENVIRONMENT in ${file} is live. The test site mustn't take real payments.`);
  return keys;
}

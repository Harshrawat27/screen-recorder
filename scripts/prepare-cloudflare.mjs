// npm run cloudflare:prepare
//
// Everything for the live site except the address: visitors notice nothing. It checks the keys, links the
// database, builds, uploads, and puts the result on check.showthrough.com to look at. It uses the real data.
// After that, npm run cloudflare:switch moves www.showthrough.com to it.
import { execFileSync } from "node:child_process";
import { createDecipheriv, createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import pg from "pg";
import { look } from "./cloudflare-look.mjs";
import { siteKeys, stop, values } from "./cloudflare-env.mjs";

const run = (command, args, extra) => {
  try {
    execFileSync(command, args, { stdio: "inherit", env: { ...process.env, ...extra } });
  } catch {
    stop("That step didn't work, so nothing was switched. The live site is as it was.");
  }
};

const keys = siteKeys();
if (!values.DATABASE_URL) stop("DATABASE_URL is empty in .env.live.");

// Saved upload keys are locked with KEY_ENCRYPTION_SECRET (lib/secret-box.ts). A wrong one would cut
// everyone off from their own Cloudflare, so it's tried on all of them. This only reads.
const secret = createHash("sha256").update(keys.KEY_ENCRYPTION_SECRET.trim()).digest();
const opens = (stored) => {
  try {
    const raw = Buffer.from(stored.slice("enc:v1:".length), "base64url");
    const lock = createDecipheriv("aes-256-gcm", secret, raw.subarray(0, 12));
    lock.setAuthTag(raw.subarray(12, 28));
    lock.update(raw.subarray(28));
    lock.final();
    return true;
  } catch {
    return false;
  }
};
const db = new pg.Client({ connectionString: values.DATABASE_URL });
try {
  await db.connect();
  await db.query("set default_transaction_read_only = on");
  let locked = 0, wrong = 0;
  for (const [table, column] of [["workspace", "upload_key"], ["organization_workspace", "upload_key"], ["team_member", "member_key"]]) {
    if (!(await db.query("select to_regclass($1) as t", [table])).rows[0].t) continue;
    for (const row of (await db.query(`select ${column} as k from ${table} where ${column} like 'enc:v1:%'`)).rows) {
      locked++;
      if (!opens(row.k)) wrong++;
    }
  }
  if (wrong) stop(`KEY_ENCRYPTION_SECRET is wrong: ${wrong} of ${locked} saved upload keys don't open with it. Put the live one in .env.live.`);
  console.log(`Keys are complete. All ${locked} saved upload keys open.`);
} catch (error) {
  stop(`Couldn't read the live database: ${error.code ?? ""} ${String(error.message).replaceAll(values.DATABASE_URL, "…")}`);
} finally {
  await db.end().catch(() => {});
}

if (readFileSync(new URL("../cloudflare/app.jsonc", import.meta.url), "utf8").includes("PUT_LIVE_HYPERDRIVE_ID_HERE")) run("npm", ["run", "cloudflare:database"]);
// Public values are written into the pages while building: the live ones, not this computer's.
run("npm", ["run", "cloudflare:build"], Object.fromEntries(Object.entries(values).filter(([name, value]) => name.startsWith("NEXT_PUBLIC_") && value)));
run("npx", ["wrangler", "deploy", "-c", "cloudflare/app.jsonc", "--env="]);
run("npm", ["run", "cloudflare:keys"]);
run("npx", ["wrangler", "deploy", "-c", "cloudflare/front.jsonc", "--env=check"]);

if (!(await look("check.showthrough.com"))) stop("Something isn't right yet, so don't switch. The live site is as it was.");
writeFileSync(new URL("../.open-next/ready-for-live", import.meta.url), "");
console.log("\nReady. www.showthrough.com is still on the old one. To move it: npm run cloudflare:switch");

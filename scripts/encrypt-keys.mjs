// One-time: encrypts every upload key still stored unencrypted (workspace.upload_key and
// team_member.member_key), the same way lib/secret-box.ts does. Safe to run more than once:
// keys that are already encrypted are skipped. Prints counts only, never keys.
//
//   cd web
//   node --env-file=.env.local scripts/encrypt-keys.mjs           # shows what it would do
//   node --env-file=.env.local scripts/encrypt-keys.mjs --write   # does it
//
// Needs DATABASE_URL and KEY_ENCRYPTION_SECRET (the same secret as on the live site).

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import pg from "pg";

const PREFIX = "enc:v1:";
const secret = process.env.KEY_ENCRYPTION_SECRET?.trim();
if (!secret) throw new Error("Set KEY_ENCRYPTION_SECRET (the same value as on the live site).");
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL.");
const key = createHash("sha256").update(secret).digest();
const write = process.argv.includes("--write");

const seal = (plain) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
};
const open = (stored) => {
  const raw = Buffer.from(stored.slice(PREFIX.length), "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
};

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const workspaces = (await pool.query("select owner_id, upload_key from workspace")).rows;
  const members = (await pool.query("select to_regclass('team_member') as t")).rows[0].t
    ? (await pool.query("select user_id, owner_id, member_key from team_member where member_key is not null")).rows
    : [];

  // Already-encrypted keys must open with this secret: a different secret would lock everyone out.
  const sealed = [...workspaces.map((w) => w.upload_key), ...members.map((m) => m.member_key)].filter((v) => v.startsWith(PREFIX));
  for (const value of sealed) open(value); // throws if the secret doesn't match

  const plainWs = workspaces.filter((w) => !w.upload_key.startsWith(PREFIX));
  const plainMembers = members.filter((m) => !m.member_key.startsWith(PREFIX));
  console.log(`Workspace keys: ${workspaces.length} (${plainWs.length} to encrypt). Member keys: ${members.length} (${plainMembers.length} to encrypt).`);
  if (!write) {
    console.log("Nothing changed. Run again with --write to encrypt them.");
  } else {
    for (const w of plainWs) {
      await pool.query("update workspace set upload_key = $2 where owner_id = $1 and upload_key = $3", [w.owner_id, seal(w.upload_key), w.upload_key]);
    }
    for (const m of plainMembers) {
      await pool.query("update team_member set member_key = $3 where user_id = $1 and owner_id = $2 and member_key = $4", [m.user_id, m.owner_id, seal(m.member_key), m.member_key]);
    }
    console.log(`Done: encrypted ${plainWs.length} workspace keys and ${plainMembers.length} member keys.`);
  }
} finally {
  await pool.end();
}

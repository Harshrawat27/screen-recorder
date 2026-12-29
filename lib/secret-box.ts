import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Encrypts the upload keys we store (workspace.upload_key, team_member.member_key and the Mac
// app's short-lived handoff), so a copy of the database alone can't be used to reach anyone's
// videos. AES-256-GCM, with the key derived from KEY_ENCRYPTION_SECRET, which lives only in the
// server's environment (a secret on Cloudflare), never in the database.
//
// Stored form: "enc:v1:" + base64url(12-byte IV, 16-byte tag, ciphertext). Values without that
// prefix were saved before encryption was turned on: they're read as they are and encrypted the
// next time they're used (and by scripts/encrypt-keys.mjs, which does them all at once).
//
// Keep a copy of KEY_ENCRYPTION_SECRET somewhere safe: without it the stored keys can't be read,
// and everyone would have to reconnect Cloudflare and their extension.

const PREFIX = "enc:v1:";
let warned = false;

function secretKey(): Buffer | null {
  const secret = process.env.KEY_ENCRYPTION_SECRET?.trim();
  return secret ? createHash("sha256").update(secret).digest() : null;
}

export const isSealed = (value: string) => value.startsWith(PREFIX);

/** Whether new values get encrypted (KEY_ENCRYPTION_SECRET is set). */
export const sealingEnabled = () => secretKey() !== null;

/** Encrypts a value for storage. Without KEY_ENCRYPTION_SECRET it stays as it is (with a warning), so nothing breaks. */
export function seal(plain: string): string {
  const key = secretKey();
  if (!key) {
    if (!warned) console.warn("KEY_ENCRYPTION_SECRET is not set: upload keys are stored unencrypted.");
    warned = true;
    return plain;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** Reads a stored value: decrypts it, or returns it unchanged if it was stored before encryption. */
export function open(stored: string): string {
  if (!isSealed(stored)) return stored;
  const key = secretKey();
  if (!key) throw new Error("KEY_ENCRYPTION_SECRET is not set, so stored keys can't be read.");
  const raw = Buffer.from(stored.slice(PREFIX.length), "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

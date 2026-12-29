// Server-side Cloudflare setup. The access token from "Connect Cloudflare" is used
// for the calls below during one request and then dropped: it is never stored.
import { randomBytes } from "node:crypto";
import { type Names, namesFor, spaceFor, workerUrlFor } from "@/lib/cloudflare-names";
import { CLOUDFLARE_CLIENT_ID } from "@/lib/config";
import type { WatchChoice } from "@/lib/watch";
import { VIDEO_WORKER } from "@/lib/video-worker.generated";

const API = process.env.CLOUDFLARE_API_BASE ?? "https://api.cloudflare.com/client/v4";
const TOKEN_URL = process.env.CLOUDFLARE_TOKEN_URL ?? "https://dash.cloudflare.com/oauth2/token";

// The version of worker/video-worker.mjs. Raise it whenever the Worker changes: users on an
// older version then see "New version available" in the dashboard (see lib/updates.ts).
export const WORKER_VERSION = 12;
// The Durable Object migration that creates the Inbox (version 7). Never change it.
const INBOX_MIGRATION = "inbox-v1";

export class SetupError extends Error {
  constructor(
    message: string,
    public step: string,
    public detail?: string,
    /** Cloudflare's own error number, and the HTTP status it came with. */
    public code?: number,
    public status?: number,
  ) {
    super(message);
  }
}

/** A name we were about to create is already used in that Cloudflare account. Nothing was changed. */
export class NameTaken extends Error {}

type CfResponse<T> = { success: boolean; errors?: { code: number; message: string }[]; result: T };

export async function exchangeCode({ code, verifier, redirectUri }: { code: string; verifier: string; redirectUri: string }) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: CLOUDFLARE_CLIENT_ID,
      code_verifier: verifier,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new SetupError(
      "Cloudflare didn’t accept the sign-in. Try connecting again.",
      "token",
      data.error_description || data.error || `HTTP ${res.status}`,
    );
  }
  return data.access_token;
}

async function cf<T>(token: string, step: string, method: string, url: string, body?: BodyInit | object): Promise<CfResponse<T>> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(`${API}${url}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body && !isForm ? { "content-type": "application/json" } : {}),
    },
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({ success: false, errors: [{ code: res.status, message: `HTTP ${res.status}` }] }))) as CfResponse<T>;
  if (!res.ok || !data.success) {
    const first = data.errors?.[0];
    throw new SetupError(friendly(step, first?.code, first?.message), step, first ? `${first.code}: ${first.message}` : `HTTP ${res.status}`, first?.code, res.status);
  }
  return data;
}

/**
 * A free Cloudflare account can hold 10 D1 databases. Past that, creating one fails with 7406
 * "System limit reached: databases per account (10)". Paid accounts have a much higher number there.
 */
function freeAccountFull(code?: number, message = "") {
  const max = message.match(/databases per account \((\d+)\)/i)?.[1];
  return max ? max === "10" : code === 7406;
}

function friendly(step: string, code?: number, message = "") {
  if (step === "database" && freeAccountFull(code, message)) {
    return "Your free Cloudflare account is full: it can hold 10 organizations. Upgrade it on Cloudflare, or use another Cloudflare account.";
  }
  if (/enable R2|R2 is not enabled|purchase.*R2/i.test(message) || code === 10042) {
    return "R2 isn’t turned on in your Cloudflare account yet. Open Cloudflare → R2 → Get started (it’s free), then connect again.";
  }
  if (code === 10000 || /auth/i.test(message)) {
    return "Cloudflare didn’t give us permission for this step. Connect again and make sure you click Allow.";
  }
  const steps: Record<string, string> = {
    account: "We couldn’t find your Cloudflare account.",
    names: "We couldn’t check which names are free in your Cloudflare account, so nothing was changed.",
    bucket: "We couldn’t create your video storage.",
    database: "We couldn’t create the database for comments and views.",
    worker: "We couldn’t set up your video backend.",
    subdomain: "We couldn’t turn on your video address.",
  };
  return `${steps[step] ?? "Setup failed."} Cloudflare said: ${message || "unknown error"}.`;
}

/** worker/video-worker.mjs as text. Packed into the site by scripts/pack-worker.mjs before every build. */
const workerSource = () => VIDEO_WORKER;

export type CloudflareAccount = { id: string; name: string };

/** The accounts this Cloudflare login can use. */
export async function listAccounts(token: string): Promise<CloudflareAccount[]> {
  const accounts = await cf<CloudflareAccount[]>(token, "account", "GET", "/accounts?per_page=50");
  if (!accounts.result?.length) throw new SetupError("We couldn’t find a Cloudflare account to use.", "account");
  return accounts.result;
}

/**
 * The account's workers.dev name, or null when it has none yet. `inUse`: we already have links on
 * it, so it does have one: then an answer we can't read stops the setup. (Making a new name would
 * change every one of those links.)
 */
export async function readSubdomain(token: string, accountId: string, inUse = false): Promise<string | null> {
  try {
    const sub = await cf<{ subdomain: string }>(token, "subdomain", "GET", `/accounts/${accountId}/workers/subdomain`);
    if (sub.result?.subdomain) return sub.result.subdomain;
  } catch (err) {
    if (inUse) throw err;
  }
  if (inUse) throw new SetupError("We couldn’t read your video address from Cloudflare. Try again in a minute.", "subdomain");
  return null;
}

/** New accounts don't have a workers.dev name: make one. */
async function createSubdomain(token: string, accountId: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const candidate = `st-${randomBytes(5).toString("hex")}`;
    try {
      const created = await cf<{ subdomain: string }>(token, "subdomain", "PUT", `/accounts/${accountId}/workers/subdomain`, { subdomain: candidate });
      return created.result?.subdomain ?? candidate;
    } catch (err) {
      if (attempt === 2) throw err;
    }
  }
}

/** True when Cloudflare says plainly that it isn't there. Any other trouble stops the setup. */
async function missing(token: string, url: string, notFound: number): Promise<boolean> {
  try {
    await cf(token, "names", "GET", url);
    return false;
  } catch (err) {
    if (err instanceof SetupError && (err.status === 404 || err.code === notFound)) return true;
    throw err;
  }
}

/**
 * Whether none of these names is used in the account yet. Uploading a Worker replaces whatever has
 * its name without a warning, so this is asked before anything is created for an added
 * organization, and a name counts as free only when Cloudflare says so for all three.
 */
export async function namesAreFree(token: string, accountId: string, names: Names): Promise<boolean> {
  const base = `/accounts/${accountId}`;
  const [noWorker, workers, noBucket, databases] = await Promise.all([
    missing(token, `${base}/workers/scripts/${names.script}/settings`, 10007),
    cf<{ id: string }[]>(token, "names", "GET", `${base}/workers/scripts`),
    missing(token, `${base}/r2/buckets/${names.bucket}`, 10006),
    cf<{ name: string }[]>(token, "names", "GET", `${base}/d1/database?name=${names.database}`),
  ]);
  return noWorker && noBucket && !workers.result?.some((w) => w.id === names.script) && !databases.result?.some((d) => d.name === names.database);
}

export type Provisioned = {
  accountId: string;
  accountName: string | null;
  space: string;
  workerUrl: string;
  bucket: string;
  uploadKey: string;
};

/** Finds the organization's D1 database in the account, or creates it. Returns its id. */
async function ensureDatabase(token: string, base: string, name: string): Promise<string> {
  const existing = await cf<{ uuid: string; name: string }[]>(token, "database", "GET", `${base}/d1/database?name=${name}`);
  const found = existing.result?.find((db) => db.name === name);
  if (found) return found.uuid;
  const created = await cf<{ uuid: string }>(token, "database", "POST", `${base}/d1/database`, { name });
  return created.result.uuid;
}

/**
 * Creates (or reuses) one organization's bucket and database, deploys its video Worker and turns
 * on its workers.dev address. Running it again updates an existing setup: pass the current upload
 * key so the extension stays connected (only when the Cloudflare account is the same).
 *
 * It writes to the names of `slug` and to nothing else, so who may use which names is decided
 * before calling it (lib/cloudflare-connect.ts). `fresh`: the names were free a moment ago; if the
 * bucket is there after all, it stops with NameTaken before anything is replaced.
 */
export async function provision(
  token: string,
  {
    account,
    slug,
    uploadKey: current,
    fresh = false,
    inUse = false,
  }: {
    account: CloudflareAccount;
    slug: string | null;
    uploadKey: string | null;
    fresh?: boolean;
    /** We already have an organization on this Cloudflare account. */
    inUse?: boolean;
  },
): Promise<Provisioned> {
  const base = `/accounts/${account.id}`;
  const names = namesFor(slug);

  // 1. Private storage (reuse if it already exists)
  try {
    await cf(token, "bucket", "POST", `${base}/r2/buckets`, { name: names.bucket });
  } catch (err) {
    const e = err as SetupError;
    if (!(e.code === 10004 || /already exists|already own/i.test(e.detail ?? ""))) throw err;
    if (fresh) throw new NameTaken(names.bucket);
  }

  // 2. Database for comments, reactions and views (reuse if it already exists)
  const databaseId = await ensureDatabase(token, base, names.database);

  // 3. Video backend Worker with the bucket and database bound. An update keeps the upload key,
  //    so the extension keeps working.
  const uploadKey = current ?? randomBytes(32).toString("base64url");
  // Version 7: the Inbox Durable Object that pushes notifications to open dashboards. It's created
  // by the first upload that carries its migration; later uploads leave the migration out
  // (Cloudflare refuses to apply the same one twice), so on an update we try with it, then without.
  // Version 8: Workers AI, for captions, titles and summaries. If Cloudflare won't add it, the
  // rest is set up without it (the site then simply never shows them).
  let ai = true;
  const upload = (inbox: "create" | "keep" | "none") => {
    const form = new FormData();
    form.append(
      "metadata",
      new Blob(
        [
          JSON.stringify({
            main_module: "worker.mjs",
            compatibility_date: "2025-09-01",
            bindings: [
              { type: "r2_bucket", name: "VIDEOS", bucket_name: names.bucket },
              { type: "d1", name: "DB", id: databaseId },
              { type: "secret_text", name: "UPLOAD_KEY", text: uploadKey },
              ...(inbox === "none" ? [] : [{ type: "durable_object_namespace", name: "INBOX", class_name: "Inbox" }]),
              ...(ai ? [{ type: "ai", name: "AI" }] : []),
            ],
            ...(inbox === "create" ? { migrations: { new_tag: INBOX_MIGRATION, new_sqlite_classes: ["Inbox"] } } : {}),
          }),
        ],
        { type: "application/json" },
      ),
    );
    form.append("worker.mjs", new Blob([workerSource()], { type: "application/javascript+module" }), "worker.mjs");
    return cf(token, "worker", "PUT", `${base}/workers/scripts/${names.script}`, form);
  };
  const uploadAny = async (inbox: "create" | "keep" | "none") => {
    try {
      await upload(inbox);
    } catch (err) {
      if (!ai || !/\bai\b|workers ai/i.test((err as SetupError).detail ?? "")) throw err;
      ai = false;
      await upload(inbox);
    }
  };
  try {
    await uploadAny("create");
  } catch (err) {
    // Already has the Inbox (the migration was applied by an earlier update): upload without it.
    // If Cloudflare refuses the Durable Object for any other reason, set up everything else:
    // notifications still work, the bell just updates when the dashboard opens instead of live.
    const already = /migration|tag|already/i.test((err as SetupError).detail ?? "");
    try {
      await uploadAny(already ? "keep" : "none");
    } catch {
      if (already) await uploadAny("none").catch(() => Promise.reject(err));
      else throw err;
    }
  }

  // 4. The account's workers.dev name (new accounts don't have one yet)
  const subdomain = (await readSubdomain(token, account.id, inUse)) ?? (await createSubdomain(token, account.id));

  // 5. Serve this Worker on workers.dev
  await cf(token, "subdomain", "POST", `${base}/workers/scripts/${names.script}/subdomain`, { enabled: true, previews_enabled: false });

  return {
    accountId: account.id,
    accountName: account.name ?? null,
    space: spaceFor(subdomain, slug),
    workerUrl: workerUrlFor(subdomain, slug),
    bucket: names.bucket,
    uploadKey,
  };
}

/** New workers.dev addresses can take a little while to answer (and a redeploy a moment to go live). */
export async function waitForWorker(workerUrl: string, timeoutMs = 25_000, version = 0) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const res = await fetch(`${workerUrl}/health`, { cache: "no-store" });
      const data = res.ok ? ((await res.json().catch(() => ({}))) as { version?: number }) : null;
      if (data && (data.version ?? 0) >= version) return true;
    } catch {
      // not reachable yet
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

export type VideoSummary = {
  id: string;
  title: string | null;
  createdAt: number | null;
  durationSec: number | null;
  ready: boolean;
  thumbnail?: string | null;
  // From version 3: the folder it's in, if any.
  folderId?: string | null;
  // From version 7: who recorded it (missing or null = the account owner) and who can find it.
  recordedBy?: string | null;
  visibility?: "team" | "chosen";
  sharedWith?: string[];
  // From version 10: who can watch it (lib/watch.ts). access is null until someone chooses.
  access?: WatchChoice | null;
  accessList?: string[];
  hasPassword?: boolean;
  accessVersion?: number;
  // From version 12: it can follow its folder instead (lib/watch.ts).
  ownAccess?: WatchChoice | null;
  lockedBy?: { id: string; version: number } | null;
  // From version 2 of the Worker; missing on older ones.
  views?: number;
  comments?: number;
  reactions?: number;
};

export async function listVideos(workerUrl: string, uploadKey: string): Promise<{ videos: VideoSummary[]; reachable: boolean; keyRejected?: boolean }> {
  try {
    const res = await fetch(`${workerUrl}/api/videos`, {
      headers: { authorization: `Bearer ${uploadKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    // 401: the Worker is up but holds a different upload key (connected again from another account).
    if (!res.ok) return { videos: [], reachable: false, keyRejected: res.status === 401 };
    const data = (await res.json()) as { videos: VideoSummary[] };
    // Leftover connection-check files (videos/stcheck…/) are not recordings.
    return { videos: (data.videos ?? []).filter((v) => !v.id.startsWith("stcheck")), reachable: true };
  } catch {
    return { videos: [], reachable: false };
  }
}

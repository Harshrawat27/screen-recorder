import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { POSTHOG_HOST, POSTHOG_KEY } from "@/lib/analytics";
import { getAccess } from "@/lib/billing";
import { getWorkspaceBySpace, pool } from "@/lib/db";
import { emailConfigured, layout, sendEmail } from "@/lib/email";
import { getMembership } from "@/lib/team";

// Problem reports from the extension: a recording that stopped by itself, failed or stalled.
// Videos live in each person's own Cloudflare, so without this we never hear about a problem
// unless they write to us. A report has technical details only (error, versions, the recorder's
// last log lines): no video, sound, screenshots or page addresses. It goes to PostHog against
// the account, and by email to ALERT_EMAIL when email is set up.
//
// The extension signs each report with the upload key it holds (never sent). A report whose
// signature doesn't match is still kept, marked unverified: a refused key is itself a problem
// worth hearing about.

const MAX_BYTES = 20_000;
const PER_HOUR = 20;
const SKEW_MS = 15 * 60 * 1000;

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" };
const done = () => new NextResponse(null, { status: 204, headers: cors });

const globalForReports = globalThis as unknown as { reportTimes?: Map<string, number[]>; reportMailed?: Map<string, number> };
const times = (globalForReports.reportTimes ??= new Map<string, number[]>());
const mailed = (globalForReports.reportMailed ??= new Map<string, number>());

/** At most PER_HOUR reports per account (per server instance): a loop in the extension can't flood us. */
function allowed(key: string) {
  const now = Date.now();
  const recent = (times.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= PER_HOUR) return false;
  recent.push(now);
  times.set(key, recent);
  if (times.size > 5000) times.clear();
  return true;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function OPTIONS() {
  return done();
}

export async function POST(request: Request) {
  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BYTES) return done();
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return done();
  }
  const space = text(body.space, 80);
  const kind = text(body.kind, 40);
  const ts = num(body.ts);
  if (!space || !kind || !ts || Math.abs(Date.now() - ts) > SKEW_MS) return done();

  const ws = await getWorkspaceBySpace(space).catch(() => null);
  if (!ws) return done();
  // Whose extension: the workspace's owner, or a member of their team.
  const sentId = text(body.userId, 80); // older connections don't know their account id: the owner's
  const userId = sentId ?? ws.owner_id;
  let key: string | null = ws.upload_key;
  if (userId !== ws.owner_id) {
    const membership = await getMembership(userId, ws.owner_id).catch(() => null);
    if (!membership) return done();
    key = membership.member_key;
  }
  if (!allowed(userId)) return done();

  const sig = text(body.sig, 100) ?? "";
  const expected = key ? createHmac("sha256", key).update(`report.${space}.${sentId ?? ""}.${ts}`).digest("hex") : "";
  const verified = Boolean(expected) && sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));

  const { rows } = await pool.query<{ email: string; name: string }>('select email, name from "user" where id = $1', [userId]).catch(() => ({ rows: [] }));
  const user = rows[0];
  if (!user) return done();
  const paid = await getAccess({ id: userId, email: user.email })
    .then((a) => a.paid)
    .catch(() => null);

  const severity = body.severity === "info" ? "info" : "error";
  const message = text(body.message, 500) ?? kind;
  const log = Array.isArray(body.log) ? body.log.slice(-40).map((l) => text(l, 300) ?? "") : [];
  const properties = {
    kind,
    severity,
    code: text(body.code, 40),
    message,
    status: num(body.status),
    mode: text(body.mode, 20),
    surface: text(body.surface, 20),
    elapsed_sec: num(body.elapsedSec),
    chunks_made: num(body.chunksMade),
    chunks_uploaded: num(body.chunksUploaded),
    chunks_waiting: num(body.chunksWaiting),
    audio: text(body.audio, 20),
    extension_version: text(body.version, 20),
    worker_version: ws.worker_version,
    browser: text(body.browser, 200),
    platform: text(body.platform, 40),
    team_member: userId !== ws.owner_id,
    paid,
    verified,
    email: user.email,
    log: log.join("\n"),
  };

  const at = new Date().toISOString();
  const events: Record<string, unknown>[] = [{ event: "recorder_problem", distinct_id: userId, timestamp: at, properties: { ...properties, $set: { email: user.email, name: user.name } } }];
  // Errors also show up in PostHog's Error tracking, grouped by kind.
  if (severity === "error") {
    events.push({
      event: "$exception",
      distinct_id: userId,
      timestamp: at,
      properties: {
        ...properties,
        $exception_list: [{ type: `Recorder: ${properties.code ?? kind}`, value: message, mechanism: { handled: true, synthetic: true } }],
        $exception_fingerprint: `recorder-${kind}-${properties.code ?? "none"}`,
      },
    });
  }
  await fetch(`${POSTHOG_HOST}/batch/`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ api_key: POSTHOG_KEY, batch: events }),
    signal: AbortSignal.timeout(4000),
  }).catch((err) => console.error("Problem report not sent to PostHog", err));

  // By email too: errors only, once an hour per person and kind.
  const to = process.env.ALERT_EMAIL;
  const mailKey = `${userId}.${kind}`;
  if (to && severity === "error" && emailConfigured() && Date.now() - (mailed.get(mailKey) ?? 0) > 3_600_000) {
    mailed.set(mailKey, Date.now());
    if (mailed.size > 5000) mailed.clear();
    const lines = [
      `${user.name} (${user.email}), ${paid ? "paid" : "free"}${properties.team_member ? ", team member" : ""}`,
      `${kind}${properties.code ? ` (${properties.code})` : ""}: ${message}`,
      `${properties.mode ?? "?"} recording of a ${properties.surface ?? "?"}, ${properties.elapsed_sec ?? "?"} s in. Extension ${properties.extension_version ?? "?"}, Worker ${ws.worker_version}, ${properties.platform ?? "?"}.`,
      ...(verified ? [] : ["The upload key didn't match (unverified report)."]),
    ];
    await sendEmail({
      to,
      replyTo: user.email,
      subject: `Recorder problem: ${kind} (${user.email})`,
      ...layout({ heading: "Recorder problem", lines: [...lines, ...log.slice(-15)] }),
    }).catch((err) => console.error("Problem report email not sent", err));
  }
  return done();
}

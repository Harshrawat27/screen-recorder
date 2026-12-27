import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getWorkspaceBySpace } from "@/lib/db";
import { AI_PAUSED, writesCaptions } from "@/lib/plan";
import { AI_VERSION } from "@/lib/video-ai";

// Asked by a user's own Worker before it writes captions, titles and summaries with Workers AI:
// is that part of the account owner's plan, and switched on? The question is signed with the Worker's key, which
// only that Worker and this website hold. The Worker remembers the answer for ten minutes.

export const dynamic = "force-dynamic";

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const MAX_AGE_MS = 5 * 60 * 1000;

export async function GET(request: Request) {
  // Paused for everyone (lib/plan.ts): answer at once, before any database lookup, so a slow
  // first query can never time out the Worker's question (it treats a timeout as "allowed").
  if (AI_PAUSED) return NextResponse.json({ allowed: false });
  const url = new URL(request.url);
  const space = url.searchParams.get("space") ?? "";
  const ts = Number(url.searchParams.get("ts"));
  const sig = url.searchParams.get("sig") ?? "";
  if (!SPACE.test(space) || !Number.isFinite(ts) || Math.abs(Date.now() - ts) > MAX_AGE_MS) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const ws = await getWorkspaceBySpace(space);
  if (!ws) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const expected = Buffer.from(createHmac("sha256", ws.upload_key).update(`ai.${space}.${ts}`).digest("base64url"));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  // Older versions write them too late to be useful.
  return NextResponse.json({ allowed: ws.worker_version >= AI_VERSION && (await writesCaptions(ws.owner_id)) });
}

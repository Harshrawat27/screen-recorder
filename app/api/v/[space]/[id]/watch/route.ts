import { NextResponse } from "next/server";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";
import { currentWatchRules, mediaBase, openWithPassword, watchAccess } from "@/lib/watch-access";

// Watching a locked video.
//   GET   where its files are, for someone who may watch it: an embed that was opened before, or a
//         page that's been open so long that its pass ran out
//   POST  { password }   types the password, on the video's page or inside an embed

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ space: string; id: string }> };
const noStore = { "cache-control": "private, no-store" };

async function sources(base: string) {
  const meta = await fetch(`${base}/meta.json`, { cache: "no-store", signal: AbortSignal.timeout(4000) })
    .then((res) => (res.ok ? (res.json() as Promise<{ title?: string | null; thumbnail?: string | null; kind?: string | null }>) : null))
    .catch(() => null);
  const names = videoFileNames(meta?.thumbnail);
  const shot = isScreenshot(meta);
  return { ok: true, title: meta?.title ?? null, src: `${base}/${names.master}`, poster: `${base}/${names.thumb}`, image: shot ? `${base}/${SHOT_FILE}` : null };
}

export async function GET(_request: Request, { params }: Params) {
  const { space, id } = await params;
  // Asked when something didn't open: look again rather than trust what's remembered.
  const access = await watchAccess(space, id, "always");
  if (!access.ok) return NextResponse.json({ ok: false, reason: access.reason }, { status: access.reason === "not_found" ? 404 : 403, headers: noStore });
  return NextResponse.json(await sources(access.base), { headers: noStore });
}

export async function POST(request: Request, { params }: Params) {
  const { space, id } = await params;
  const access = await watchAccess(space, id, "always");
  if (access.ok) return NextResponse.json(await sources(access.base), { headers: noStore });
  if (!access.ws || access.reason !== "password") return NextResponse.json({ ok: false, error: access.reason }, { status: 403, headers: noStore });
  const { password } = (await request.json().catch(() => ({}))) as { password?: unknown };
  if (typeof password !== "string" || !password) return NextResponse.json({ ok: false, error: "wrong" }, { status: 403, headers: noStore });
  const result = await openWithPassword(access.ws, id, password);
  if (result !== "ok") return NextResponse.json({ ok: false, error: result }, { status: { wrong: 403, too_many: 429, unavailable: 502 }[result], headers: noStore });
  return NextResponse.json(await sources(mediaBase(access.ws, id, await currentWatchRules(space, id))), { headers: noStore });
}

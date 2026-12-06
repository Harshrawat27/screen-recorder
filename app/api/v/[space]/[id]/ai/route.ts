import { NextResponse } from "next/server";
import { MEDIA_URL } from "@/lib/config";
import { getWorkspaceBySpace } from "@/lib/db";
import { ownerFeatures } from "@/lib/plan";
import { getSession } from "@/lib/session";
import { managesVideo } from "@/lib/video-files";

// Captions, title, summary and chapters of a shared video, written by the sender's own Worker
// with Workers AI (version 8) and kept next to the video as ai.json. Read from the Worker
// itself (not the media cache), because the share page asks again every few seconds while
// they're being written. Part of the sender's paid plan.

export const dynamic = "force-dynamic";

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,64}$/;
const FILE = /^[A-Za-z0-9._-]{1,100}$/;
const AI_VERSION = 8;

type Stored = {
  status?: string;
  stage?: string | null;
  title?: string | null;
  summary?: string | null;
  chapters?: { at: number; title: string }[];
  captions?: string | null;
  transcript?: string | null;
  language?: string | null;
  empty?: boolean;
};

export async function GET(_request: Request, { params }: { params: Promise<{ space: string; id: string }> }) {
  const { space, id } = await params;
  if (!SPACE.test(space) || !ID.test(id)) return NextResponse.json({ status: "none" });
  const ws = await getWorkspaceBySpace(space);
  if (!ws || ws.worker_version < AI_VERSION || !(await ownerFeatures(ws.owner_id)).ai) return NextResponse.json({ status: "none" });
  let stored: Stored | null = null;
  try {
    const res = await fetch(`${ws.worker_url}/videos/${id}/ai.json`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    stored = res.ok ? ((await res.json()) as Stored) : null;
  } catch {
    stored = null;
  }
  if (!stored) return NextResponse.json({ status: "none" });
  const status = ["working", "done", "failed", "quota"].includes(stored.status ?? "") ? stored.status : "none";
  // Problems are only worth telling whoever recorded it.
  const isOwner = status === "failed" || status === "quota" ? await managesVideo(ws, id, (await getSession())?.user.id) : false;
  if ((status === "failed" || status === "quota") && !isOwner) return NextResponse.json({ status: "none" });
  const base = `${MEDIA_URL}/${space}/videos/${id}`;
  const file = (name?: string | null) => (name && FILE.test(name) ? `${base}/${name}` : null);
  return NextResponse.json({
    status,
    stage: stored.stage ?? null,
    title: stored.title ?? null,
    summary: stored.summary ?? null,
    chapters: Array.isArray(stored.chapters) ? stored.chapters.filter((c) => typeof c.at === "number" && typeof c.title === "string") : [],
    captions: file(stored.captions),
    transcript: file(stored.transcript),
    language: stored.language ?? null,
    empty: Boolean(stored.empty),
  });
}

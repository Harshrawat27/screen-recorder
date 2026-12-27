import type { VideoAi } from "@/lib/video-ai";
import type { WatchAccess } from "@/lib/watch-access";

// Reads a video's ai.json from the sender's own Worker (not the media cache: the share page asks
// again every second while it's being written). Only called for someone who may watch the video.

const FILE = /^[A-Za-z0-9._-]{1,100}$/;
const STATUS = ["wanted", "working", "done", "failed", "quota"] as const;

type Stored = Partial<Record<"status" | "stage" | "title" | "summary" | "captions" | "transcript" | "language", string | null>> & {
  chapters?: { at: number; title: string }[];
  empty?: boolean;
  again?: boolean;
  updatedAt?: number;
};

export const NO_AI: VideoAi = {
  status: "none",
  stage: null,
  title: null,
  summary: null,
  chapters: [],
  captions: null,
  transcript: null,
  language: null,
  empty: false,
  again: false,
  idle: 0,
};

/** `manager`: whoever may change the video. Problems are only worth telling them. */
export async function readAi(access: Extract<WatchAccess, { ok: true }>, manager: boolean): Promise<VideoAi> {
  let stored: Stored | null = null;
  try {
    const res = await fetch(`${access.workerBase}/ai.json`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    stored = res.ok ? ((await res.json()) as Stored) : null;
  } catch {
    stored = null;
  }
  let status = STATUS.find((s) => s === stored?.status);
  if (!stored || !status) return NO_AI;
  const file = (name?: string | null) => (name && FILE.test(name) ? `${access.base}/${name}` : null);
  const captions = file(stored.captions);
  if (!manager && (status === "wanted" || status === "failed" || status === "quota")) {
    if (!captions) return NO_AI;
    status = "done";
  }
  return {
    status,
    stage: stored.stage ?? null,
    title: stored.title ?? null,
    summary: stored.summary ?? null,
    chapters: Array.isArray(stored.chapters) ? stored.chapters.filter((c) => typeof c?.at === "number" && typeof c?.title === "string") : [],
    captions,
    transcript: file(stored.transcript),
    language: stored.language ?? null,
    empty: Boolean(stored.empty),
    again: Boolean(stored.again),
    idle: stored.updatedAt ? Math.max(0, Date.now() - stored.updatedAt) : 0,
  };
}

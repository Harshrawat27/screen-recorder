import { videoFileNames } from "@/lib/video-files-names";
import { listVideos } from "@/lib/cloudflare";
import { MEDIA_URL } from "@/lib/config";
import type { Workspace } from "@/lib/db";
import { type TeamVideo, canFind, canSee } from "@/lib/team-access";
import type { WatchRules } from "@/lib/watch";
import { type Viewer, mayWatch, mediaBase } from "@/lib/watch-access";

// Search for the dashboard's command palette. The answer is grouped by kind so more kinds
// (comments, team members) can be added later without changing the palette.
//
// From Worker version 3, titles are in the user's D1 with a full-text index and the Worker
// runs the query. Older Workers keep titles only in each recording's meta.json, so the list is
// read through the Worker and filtered here, kept for a few seconds per workspace so a burst
// of keystrokes reads it once.

export type SearchVideo = {
  id: string;
  title: string;
  href: string;
  /** Null for a video with a password the viewer hasn't typed. */
  thumb: string | null;
  createdAt: number | null;
  durationSec: number | null;
};
export type SearchFolder = { id: string; name: string; href: string; videos: number };
export type SearchResults = { videos: SearchVideo[]; folders?: SearchFolder[] };

const CACHE_MS = 15_000;
const cache = new Map<string, { at: number; videos: SearchVideo[] }>();

async function allVideos(ws: Workspace): Promise<SearchVideo[]> {
  const hit = cache.get(ws.id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.videos;
  const { videos, reachable } = await listVideos(ws.worker_url, ws.upload_key);
  if (!reachable) throw new Error("Video backend unreachable");
  const out = videos.map((v) => ({
    id: v.id,
    title: v.title || "Untitled recording",
    href: `/v/${ws.space}/${v.id}`,
    thumb: `${MEDIA_URL}/${ws.space}/videos/${v.id}/${videoFileNames(v.thumbnail).thumbSmall}`,
    createdAt: v.createdAt,
    durationSec: v.durationSec,
  }));
  cache.set(ws.id, { at: Date.now(), videos: out });
  return out;
}

/** Forget the cached list, e.g. after a rename or delete. */
export function clearSearchCache(workspaceId: string) {
  cache.delete(workspaceId);
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");

/** Every word of the query must appear. Titles that start with it, or have a word starting with it, rank first. */
function score(title: string, words: string[], phrase: string): number {
  const t = normalize(title);
  if (!words.every((w) => t.includes(w))) return -1;
  if (t.startsWith(phrase)) return 3;
  if (t.includes(` ${phrase}`)) return 2;
  return words.every((w) => t.startsWith(w) || t.includes(` ${w}`)) ? 1 : 0;
}

/** Version 3 Workers search their own D1. A team member only gets what they're allowed to find. */
async function searchInD1(ws: Workspace, query: string, limit: number, viewer: Viewer): Promise<SearchResults> {
  const member = viewer.id !== ws.admin_id;
  // Members' results are filtered here, so ask for more than will be shown.
  const url = `${ws.worker_url}/api/search?q=${encodeURIComponent(query)}&limit=${member ? 50 : limit}`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${ws.upload_key}` }, cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = (await res.json()) as {
    videos: ({ id: string; title: string | null; createdAt: number | null; durationSec: number | null; thumbnail?: string | null } & TeamVideo)[];
    folders?: ({ id: string; name: string; videos: number } & WatchRules)[];
  };
  return {
    folders: (data.folders ?? [])
      .filter((f) => canFind(f, viewer.id ?? "", ws.admin_id, viewer.email))
      .map(({ id, name, videos }) => ({ id, name, videos, href: `/dashboard/folders/${id}` })),
    videos: data.videos
      .filter((v) => !v.id.startsWith("stcheck"))
      .filter((v) => !member || canSee(v, viewer.id ?? "", ws.admin_id, viewer.email))
      .slice(0, limit)
      .map((v) => ({
        id: v.id,
        title: v.title || "Untitled recording",
        href: `/v/${ws.space}/${v.id}`,
        thumb: mayWatch(ws, v, viewer, true) ? `${mediaBase(ws, v.id, v)}/${videoFileNames(v.thumbnail).thumbSmall}` : null,
        createdAt: v.createdAt,
        durationSec: v.durationSec,
      })),
  };
}

export async function search(ws: Workspace, query: string, limit = 8, viewer: Viewer): Promise<SearchResults> {
  if (ws.worker_version >= 3) return searchInD1(ws, query.trim() ? query : "", query.trim() ? limit : Math.min(limit, 5), viewer);
  const videos = await allVideos(ws);
  const phrase = normalize(query).replace(/\s+/g, " ").trim();
  if (!phrase) return { videos: videos.slice(0, Math.min(limit, 5)) }; // newest first
  const words = phrase.split(" ");
  const ranked = videos
    .map((v) => ({ v, s: score(v.title, words, phrase) }))
    .filter((r) => r.s >= 0)
    .sort((a, b) => b.s - a.s || (b.v.createdAt ?? 0) - (a.v.createdAt ?? 0));
  return { videos: ranked.slice(0, limit).map((r) => r.v) };
}

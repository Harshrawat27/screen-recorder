// Importing public Loom videos (paid plan, Worker version 9). This file only reads a few small
// things about each video from Loom: its title, description, date and length, where its video is
// (one MP4 file, or an HLS stream) and how big that is. The video itself never comes through this website: the
// browser fetches it through the customer's own Worker (/api/import), converts it and uploads it
// like an uploaded file (lib/upload-video.ts).
//
// Loom has no official export API. All of this comes from the same requests Loom's own player
// makes for public videos, so it can change without notice; failures are shown per video.

import { randomUUID } from "node:crypto";

const ID = /^[a-f0-9]{32}$/;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

/** The video id in a Loom link (share/embed links, with or without a title in front), or null. */
export function loomId(input: string): string | null {
  const text = input.trim();
  if (ID.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!/(^|\.)loom\.com$/i.test(url.hostname)) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (!["share", "embed"].includes(parts[0] ?? "") || parts[1] === "folder") return null;
  // /share/<title>-<id> or /share/<id>
  const last = parts[1] ?? "";
  const id = last.slice(-32).toLowerCase();
  return ID.test(id) ? id : null;
}

/** The links in a pasted block of text: anything that looks like a Loom video link, once each. */
export function loomIds(text: string, max = 100): string[] {
  const ids: string[] = [];
  for (const token of text.split(/[\s,;]+/)) {
    const id = token ? loomId(token.replace(/^[<"'(]+|[>"')]+$/g, "")) : null;
    if (id && !ids.includes(id)) ids.push(id);
    if (ids.length >= max) break;
  }
  return ids;
}

const LOOM = "https://www.loom.com";

/** A request to Loom's website, as its own player makes it. Null when it fails for any reason. */
async function ask(path: string, id: string, body: unknown, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(`${LOOM}${path}`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "user-agent": UA,
      origin: LOOM,
      referer: `${LOOM}/share/${id}`,
      ...headers,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) return null;
  return res.json().catch(() => null);
}

const graphql = (operationName: string, id: string, query: string, variables: Record<string, unknown> = {}) =>
  ask(
    "/graphql",
    id,
    { operationName, variables: { videoId: id, password: null, ...variables }, query },
    { "x-loom-request-source": "loom_web_45a5bd4", "apollographql-client-name": "web", "apollographql-client-version": "45a5bd4", "graphql-operation-name": operationName },
  ) as Promise<{ data?: { getVideo?: Record<string, unknown> | null } } | null>;

const DETAILS = `query GetVideoSSR($videoId: ID!, $password: String) {
  getVideo(id: $videoId, password: $password) {
    __typename
    ... on PrivateVideo { id status message }
    ... on VideoPasswordMissingOrIncorrect { id message }
    ... on RegularUserVideo {
      id
      createdAt
      description
      download_enabled
      name
      video_properties { duration }
      playable_duration
    }
  }
}`;

const SOURCE = `query GetVideoSource($videoId: ID!, $password: String, $acceptableMimes: [CloudfrontVideoAcceptableMime]) {
  getVideo(id: $videoId, password: $password) {
    __typename
    ... on RegularUserVideo {
      id
      nullableRawCdnUrl(acceptableMimes: $acceptableMimes, password: $password) { url }
    }
  }
}`;

/** Loom's video addresses only; `kind` from the file name. Null for anything else. */
function parse(value: unknown): { url: string; kind: "file" | "hls" } | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !/(^|\.)loom\.com$/.test(url.hostname)) return null;
    if (/\.m3u8$/i.test(url.pathname)) return { url: url.href, kind: "hls" };
    if (/\.(mp4|webm)$/i.test(url.pathname)) return { url: url.href, kind: "file" };
  } catch {
    // Not an address.
  }
  return null;
}

/** The size of a file, null when the server doesn't say, false when the file can't be read. */
async function fileSize(url: string): Promise<number | null | false> {
  // The first byte: its answer has the full size, and proves the file can be read.
  const res = await fetch(url, { headers: { range: "bytes=0-0" }, cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  void res?.body?.cancel().catch(() => {});
  if (!res?.ok) return false;
  const total = Number(res.status === 206 ? res.headers.get("content-range")?.split("/")[1] : res.headers.get("content-length"));
  return total > 0 ? total : null;
}

/** A streamed video's playlist: its final address and bits per second. Null when it can't be read. */
async function readPlaylist(url: string): Promise<{ url: string; bitrate: number | null } | null> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) return null;
  const text = await res.text().catch(() => "");
  if (!text.trimStart().startsWith("#EXTM3U") || !/#EXT-X-STREAM-INF|#EXTINF/.test(text)) return null;
  const rates = [...text.matchAll(/#EXT-X-STREAM-INF:(.*)/g)].map(([, line]) =>
    Number(/(?:^|,)AVERAGE-BANDWIDTH=(\d+)/.exec(line)?.[1] ?? /(?:^|,)BANDWIDTH=(\d+)/.exec(line)?.[1] ?? 0),
  );
  const bitrate = Math.max(0, ...rates);
  // Redirected: the pieces are listed relative to where the playlist really is.
  return { url: parse(res.url)?.kind === "hls" ? res.url : url, bitrate: bitrate || null };
}

export type LoomFile = {
  /** A signed address that expires: a video file, or the playlist of a streamed (HLS) video. */
  url: string;
  bytes: number | null;
  /** Streamed videos: bits per second, to estimate the size. */
  bitrate: number | null;
};

/**
 * Where the video is right now. Many Loom videos are one MP4 file; others only exist as a stream
 * (HLS: a playlist and many small pieces). Each address Loom gives is checked before it's used.
 */
export async function loomFile(id: string): Promise<LoomFile | null> {
  const from = async (endpoint: string) => {
    const body = (await ask(`/api/campaigns/sessions/${id}/${endpoint}`, id, { force_original: false, password: null, anonID: randomUUID(), deviceID: null })) as { url?: unknown } | null;
    return parse(body?.url);
  };
  const fromSource = async () => {
    const body = await graphql("GetVideoSource", id, SOURCE, { acceptableMimes: ["M3U8", "MP4", "WEBM"] });
    return parse((body?.data?.getVideo?.nullableRawCdnUrl as { url?: unknown } | null | undefined)?.url);
  };
  const tried = new Set<string>();
  // One MP4 first (nothing to put together), then the original recording, then what the player uses.
  for (const next of [() => from("transcoded-url"), () => from("raw-url"), fromSource]) {
    const found = await next();
    if (!found) continue;
    const plain = found.url.split("?")[0];
    if (tried.has(plain)) continue;
    tried.add(plain);
    if (found.kind === "file") {
      const bytes = await fileSize(found.url);
      if (bytes !== false) return { url: found.url, bytes, bitrate: null };
      continue;
    }
    // "-split" playlists keep picture and sound apart; the one without it has them together.
    const together = found.url.replace("-split.m3u8", ".m3u8");
    const playlist = (await readPlaylist(together)) ?? (together === found.url ? null : await readPlaylist(found.url));
    if (playlist) return { url: playlist.url, bytes: null, bitrate: playlist.bitrate };
  }
  return null;
}

export type LoomVideo = {
  id: string;
  link: string;
  title: string;
  description: string | null;
  durationSec: number | null;
  /** Size in bytes, when Loom says; an estimate for streamed videos. */
  bytes: number | null;
  /** When it was recorded on Loom. */
  createdAt: number | null;
  error?: string;
};

const PROBLEMS = {
  private: "This video is private on Loom. Set it to “Anyone with the link” there, then try again.",
  password: "This video has a password on Loom. Remove it there while you import, then try again.",
  downloads: "Downloads are turned off for this video on Loom. Turn them on in its settings there, then try again.",
  missing: "We couldn't find this video. Check the link: it may be deleted or private.",
  file: "Loom isn't giving us this video's file right now. If it plays on Loom, try again in a few minutes.",
};

/** The first `max` characters, never cutting an emoji in half. */
export const clip = (text: string, max: number) => {
  const whole = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((s) => s.segment);
  let out = "";
  for (const part of whole) {
    if (out.length + part.length > max) break;
    out += part;
  }
  return out;
};

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const seconds = (value: unknown) => (typeof value === "number" && value > 0 ? value : null);

/** Everything the import dialog shows about one video. Never throws: problems go in `error`. */
export async function inspectLoom(id: string): Promise<LoomVideo> {
  const link = `${LOOM}/share/${id}`;
  const base: LoomVideo = { id, link, title: "Loom video", description: null, durationSec: null, bytes: null, createdAt: null };
  const details = (await graphql("GetVideoSSR", id, DETAILS))?.data?.getVideo ?? null;
  if (details?.__typename === "PrivateVideo") return { ...base, error: PROBLEMS.private };
  if (details?.__typename === "VideoPasswordMissingOrIncorrect") return { ...base, error: PROBLEMS.password };

  // Loom's public oEmbed has the title and length too, if the request above ever stops working.
  let info: { title?: unknown; duration?: unknown } = {};
  if (!str(details?.name)) {
    const res = await fetch(`${LOOM}/v1/oembed?url=${encodeURIComponent(link)}`, { headers: { "user-agent": UA }, cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!res?.ok && !details) return { ...base, error: PROBLEMS.missing };
    info = res?.ok ? ((await res.json().catch(() => ({}))) as typeof info) : {};
  }
  const created = Date.parse(str(details?.createdAt));
  const video: LoomVideo = {
    ...base,
    title: clip(str(details?.name) || str(info.title), 120) || base.title,
    description: clip(str(details?.description), 2000) || null,
    // What plays: a video trimmed on Loom is shorter than what was recorded.
    durationSec: seconds(details?.playable_duration) ?? seconds((details?.video_properties as { duration?: unknown } | null | undefined)?.duration) ?? seconds(info.duration),
    createdAt: Number.isFinite(created) && created <= Date.now() ? created : null,
  };
  if (details?.download_enabled === false) return { ...video, error: PROBLEMS.downloads };
  const file = await loomFile(id);
  if (!file) return { ...video, error: PROBLEMS.file };
  const estimate = file.bitrate && video.durationSec ? Math.round((file.bitrate * video.durationSec) / 8) : null;
  return { ...video, bytes: file.bytes ?? estimate };
}

/** Runs `work` over `items`, a few at a time. */
export async function eachLimited<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await work(items[i]);
      }
    }),
  );
  return out;
}

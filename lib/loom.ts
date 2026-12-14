// Importing public Loom videos (paid plan, Worker version 9). This file only reads a few small
// things about each video from Loom: its title and length (Loom's public oEmbed), the address of
// its MP4 file, and that file's size. The video itself never comes through this website: the
// browser fetches it through the customer's own Worker (/api/import), converts it and uploads it
// like an uploaded file (lib/upload-video.ts).
//
// Loom has no official export API. The MP4 address comes from the same request Loom's own player
// makes for public videos, so it can change without notice; failures are shown per video.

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

/** Where the video's MP4 file is right now (a signed address that expires), or null. */
export async function loomFile(id: string): Promise<string | null> {
  const res = await fetch(`https://www.loom.com/api/campaigns/sessions/${id}/transcoded-url`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": UA,
      origin: "https://www.loom.com",
      referer: `https://www.loom.com/share/${id}`,
    },
    body: JSON.stringify({ force_original: false, password: null, anonID: null, deviceID: null }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as { url?: unknown } | null;
  const url = typeof body?.url === "string" ? body.url : "";
  // Only Loom's own MP4 files (some very old or still-processing videos have none).
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /(^|\.)loom\.com$/.test(parsed.hostname) && /\.mp4$/i.test(parsed.pathname) ? url : null;
  } catch {
    return null;
  }
}

export type LoomVideo = {
  id: string;
  link: string;
  title: string;
  durationSec: number | null;
  /** Size of the MP4 in bytes, when Loom says. */
  bytes: number | null;
  thumbnail: string | null;
  createdAt: number | null;
  error?: string;
};

async function size(url: string): Promise<number | null> {
  const res = await fetch(url, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  const length = Number(res?.headers.get("content-length"));
  if (res?.ok && length > 0) return length;
  // Some servers don't answer HEAD: ask for the first byte, which tells the full size.
  const ranged = await fetch(url, { headers: { range: "bytes=0-0" }, cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  const total = Number(ranged?.headers.get("content-range")?.split("/")[1]);
  await ranged?.body?.cancel().catch(() => {});
  return total > 0 ? total : null;
}

/** Everything the import dialog shows about one video. Never throws: problems go in `error`. */
export async function inspectLoom(id: string): Promise<LoomVideo> {
  const link = `https://www.loom.com/share/${id}`;
  const base: LoomVideo = { id, link, title: "Loom video", durationSec: null, bytes: null, thumbnail: null, createdAt: null };
  const oembed = await fetch(`https://www.loom.com/v1/oembed?url=${encodeURIComponent(link)}`, {
    headers: { "user-agent": UA },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!oembed?.ok) return { ...base, error: "This video isn't public, or the link is wrong." };
  const info = (await oembed.json().catch(() => ({}))) as { title?: unknown; duration?: unknown; thumbnail_url?: unknown };
  const video: LoomVideo = {
    ...base,
    title: typeof info.title === "string" && info.title.trim() ? info.title.trim().slice(0, 120) : base.title,
    durationSec: typeof info.duration === "number" && info.duration > 0 ? info.duration : null,
    thumbnail: typeof info.thumbnail_url === "string" ? info.thumbnail_url : null,
  };
  const file = await loomFile(id);
  if (!file) return { ...video, error: "Loom doesn't offer a downloadable file for this video." };
  return { ...video, bytes: await size(file) };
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

// "Copy for email": a short moving preview of a video, for pasting into an email. Email apps can't
// play videos and don't unfurl links, but they all show pictures. So a few seconds become a small
// GIF with a play button, saved next to the video in the owner's own Cloudflare, and what's
// copied is that picture linked to the video. Made in the browser, once per video. A video that not
// everyone may watch gets only its link: no picture, no title.

import { MEDIA_URL } from "@/lib/config";
import { encodeGif, type GifFrame } from "@/lib/gif";
import { IMMUTABLE, Uploader } from "@/lib/upload-video";
import { previewGifName, previewPart } from "@/lib/preview-part";
import { videoFileNames } from "@/lib/video-files-names";
import { wholeFileFetch } from "@/lib/whole-file-fetch";

const MAX_BYTES = 2_500_000; // bigger pictures load slowly in an inbox
/** Tried in order until the GIF is small enough. A 10-second part starts at the second one. */
const SIZES = [
  { width: 480, fps: 8 },
  { width: 480, fps: 5 },
  { width: 400, fps: 4 },
  { width: 320, fps: 3 },
];
/** How wide it shows in the email. */
export const SHOWN_WIDTH = 480;

export type EmailPreview = { /** Null for a locked video. */ gif: string | null; link: string; title: string };

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function drawPlay(ctx: Context, w: number, h: number) {
  const r = Math.min(w, h) * 0.13;
  ctx.fillStyle = "#18181b";
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(w / 2 - r * 0.3, h / 2 - r * 0.45);
  ctx.lineTo(w / 2 + r * 0.5, h / 2);
  ctx.lineTo(w / 2 - r * 0.3, h / 2 + r * 0.45);
  ctx.closePath();
  ctx.fill();
}

async function makeGif(src: string, duration: number): Promise<Uint8Array<ArrayBuffer>> {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.UrlSource(src, { fetchFn: wholeFileFetch() }), formats: mb.ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error("This video can't be read in this browser.");
    // The file's own clock may start later than 0 (Mediabunny's recordings start at 10 s).
    const from = Math.max(0, await video.getFirstTimestamp());
    const { start, end } = previewPart(duration);
    let gif: Uint8Array<ArrayBuffer> | null = null;
    for (const { width: wanted, fps } of end - start > 5 ? SIZES.slice(1) : SIZES) {
      const width = Math.round(Math.min(wanted, video.displayWidth));
      const height = Math.max(2, Math.round((width * video.displayHeight) / video.displayWidth));
      const sink = new mb.CanvasSink(video, { width, height, fit: "fill" });
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const count = Math.max(1, Math.floor((end - start) * fps));
      const times = Array.from({ length: count }, (_, i) => from + start + i / fps);
      const frames: GifFrame[] = [];
      for await (const frame of sink.canvasesAtTimestamps(times)) {
        if (!frame) continue;
        ctx.drawImage(frame.canvas, 0, 0, width, height);
        drawPlay(ctx, width, height);
        frames.push({ rgba: ctx.getImageData(0, 0, width, height).data, delayMs: 1000 / fps });
      }
      if (!frames.length) throw new Error("This video can't be read in this browser.");
      gif = encodeGif(width, height, frames);
      if (gif.byteLength <= MAX_BYTES) break;
    }
    return gif!;
  } finally {
    input.dispose();
  }
}

const started = new Map<string, Promise<EmailPreview>>();

/**
 * The preview for one video: the saved one if there is one, otherwise made and saved now. Asked for
 * twice (the page getting it ready, then the button), it's still only made once.
 */
export function emailPreview(space: string, id: string): Promise<EmailPreview> {
  const key = `${space}/${id}`;
  let job = started.get(key);
  if (!job) {
    job = load(space, id);
    started.set(key, job);
    job.catch(() => started.delete(key)); // a failed one can be tried again
  }
  return job;
}

/** Who can watch it changed: ask again next time. */
export const forgetEmailPreview = (space: string, id: string) => void started.delete(`${space}/${id}`);

/**
 * Right after recording: waits for the upload to finish, then makes the preview quietly, so it's
 * ready before anyone presses the button. Returns a function that stops the waiting.
 */
export function prepareEmailPreview(space: string, id: string): () => void {
  let timer = 0;
  let tries = 0;
  const check = async () => {
    // meta.json is the last file of a recording: once it's there, the whole video is.
    const res = await fetch(`${MEDIA_URL}/${space}/videos/${id}/meta.json`, { cache: "no-store" }).catch(() => null);
    if (timer < 0) return;
    if (res?.status === 403) return; // locked already: there's no picture to make
    if (res?.ok) emailPreview(space, id).catch(() => {});
    else if (++tries < 100) timer = window.setTimeout(check, 3000);
  };
  timer = window.setTimeout(check, 1500);
  return () => {
    window.clearTimeout(timer);
    timer = -1;
  };
}

async function load(space: string, id: string): Promise<EmailPreview> {
  const base = `${MEDIA_URL}/${space}/videos/${id}`;
  const res = await fetch(`/api/videos/${id}/email-preview`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ space }),
  });
  const grant = (await res.json().catch(() => ({}))) as { id: string; uploadUrl: string; uploadKey: string; shareUrl: string; locked?: boolean; error?: string };
  if (!res.ok) throw new Error(grant.error || "Something went wrong. Try again.");
  if (grant.locked) return { gif: null, link: grant.shareUrl, title: "" };

  const metaRes = await fetch(`${base}/meta.json`, { cache: "no-store" });
  if (!metaRes.ok) throw new Error("This video is still uploading. Try again in a moment.");
  const meta = (await metaRes.json()) as { title?: string | null; thumbnail?: string | null; durationSec?: number | null };
  const names = videoFileNames(meta.thumbnail);
  const file = previewGifName(names.tag);
  const preview = { gif: `${base}/${file}`, link: grant.shareUrl, title: meta.title || "Watch the video" };

  const saved = await fetch(preview.gif, { method: "HEAD", cache: "no-store" }).catch(() => null);
  if (saved?.ok) return preview;
  const gif = await makeGif(`${base}/${names.master}`, meta.durationSec || 5);
  await new Uploader(grant, new AbortController().signal).put(file, gif, "image/gif", IMMUTABLE);
  return preview;
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Puts the linked picture on the clipboard; apps that only take text get the link. */
export async function copyForEmail({ gif, link, title }: EmailPreview) {
  if (!gif) return navigator.clipboard.writeText(link);
  const href = escape(link);
  const html = `<div><a href="${href}"><img src="${escape(gif)}" width="${SHOWN_WIDTH}" alt="${escape(title)}" style="max-width:100%;height:auto;border:0"></a></div><div><a href="${href}">${escape(title)}</a></div>`;
  await navigator.clipboard.write([
    new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": new Blob([link], { type: "text/plain" }),
    }),
  ]);
}

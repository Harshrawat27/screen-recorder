// Turning a video file into a Showthrough video, in the browser (paid plan; lib/plan.ts "upload").
//
// The file becomes the same streaming pieces a recording is made of (HLS: an init file, short
// segments and playlists), made with Mediabunny and sent straight to the workspace's own Worker,
// three at a time, retrying when the network drops. Video never passes through our servers.
// H.264 files (most MP4s) are only repackaged, which is quick at any length; other formats
// (iPhone HEVC, WebM) are re-encoded to H.264 here, which takes about as long as the video plays.
// /api/uploads checks the plan and hands out the video id and where to upload.
// The dashboard side (button, drag and drop, progress) is components/video-upload.tsx.

import { LoomError, loomReader } from "@/lib/loom-reader";

export type Grant = {
  id: string;
  uploadUrl: string;
  uploadKey: string;
  shareUrl: string;
};
/** `fetching` and `converting` are only reported for Loom imports. */
export type Phase = "fetching" | "preparing" | "converting" | "uploading" | "finishing" | "done" | "error";

/**
 * A public Loom video to import (lib/loom.ts). It's read through the workspace's own Worker
 * (version 9, /api/import), so the video never passes through our servers either.
 */
export type LoomSource = {
  kind: "loom";
  id: string;
  title: string;
  description: string | null;
  createdAt: number | null;
};
export type Source = File | LoomSource;
export const sourceName = (source: Source) => (source instanceof File ? source.name : source.title);

export const ACCEPT = "video/*,.mp4,.m4v,.mov,.webm,.mkv";
export const isVideo = (file: File) =>
  file.type.startsWith("video/") ||
  /\.(mp4|m4v|mov|webm|mkv)$/i.test(file.name);
const titleOf = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "Uploaded video";

/** Pieces waiting to upload, at most: converting pauses above this, so a long file never fills memory. */
const MAX_PENDING_BYTES = 64 * 1024 * 1024;
export const IMMUTABLE = "public, max-age=31536000, immutable";
export const PLAYLIST_TYPE = "application/vnd.apple.mpegurl";
/** ai.json of a video whose captions are still to be written, by whoever opens it and may change it. */
export const CAPTIONS_WANTED = JSON.stringify({ version: 1, status: "wanted" });

export class Cancelled extends Error {
  constructor() {
    super("cancelled");
  }
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new Cancelled());
    });
  });

/** Sends one video's files to its Worker: up to three at a time, retrying until they land. */
export class Uploader {
  inFlight = 0;
  pendingBytes = 0;
  producedBytes = 0;
  uploadedBytes = 0;
  failure: Error | null = null;
  readonly sent: string[] = [];
  private queue: {
    path: string;
    data: Uint8Array<ArrayBuffer>;
    type: string;
  }[] = [];
  private waiters: (() => void)[] = [];

  constructor(
    private grant: Pick<Grant, "id" | "uploadUrl" | "uploadKey">,
    private signal: AbortSignal,
  ) {}

  private url(path: string) {
    return `${this.grant.uploadUrl}/api/upload/videos/${this.grant.id}/${encodeURIComponent(path)}`;
  }

  /** One file, retried with backoff (1 s doubling to 30 s) on network and server errors. */
  async put(
    path: string,
    data: Uint8Array<ArrayBuffer> | string,
    type: string,
    cache: string,
  ) {
    let delay = 1000;
    for (;;) {
      if (this.signal.aborted) throw new Cancelled();
      let res: Response | null = null;
      try {
        res = await fetch(this.url(path), {
          method: "PUT",
          headers: {
            authorization: `Bearer ${this.grant.uploadKey}`,
            "content-type": type,
            "cache-control": cache,
          },
          body: data,
          signal: this.signal,
        });
      } catch {
        if (this.signal.aborted) throw new Cancelled();
      }
      if (res?.ok) {
        this.sent.push(path);
        return;
      }
      if (res?.status === 401)
        throw new Error(
          "Your Cloudflare refused the upload. Reconnect it from the dashboard and try again.",
        );
      if (res && res.status < 500 && res.status !== 408 && res.status !== 429)
        throw new Error(`Upload failed (HTTP ${res.status}).`);
      await sleep(delay, this.signal);
      delay = Math.min(delay * 2, 30_000);
    }
  }

  add(path: string, data: Uint8Array<ArrayBuffer>, type: string) {
    this.pendingBytes += data.byteLength;
    this.producedBytes += data.byteLength;
    this.queue.push({ path, data, type });
    this.pump();
  }

  private pump() {
    while (this.inFlight < 3 && this.queue.length && !this.failure) {
      const item = this.queue.shift()!;
      this.inFlight++;
      this.put(item.path, item.data, item.type, IMMUTABLE)
        .then(
          () => (this.uploadedBytes += item.data.byteLength),
          (err: Error) => (this.failure ??= err),
        )
        .finally(() => {
          this.inFlight--;
          this.pendingBytes -= item.data.byteLength;
          this.pump();
          this.wake();
        });
    }
  }

  private wake() {
    const waiting = this.waiters;
    this.waiters = [];
    waiting.forEach((resolve) => resolve());
  }

  private wait() {
    return new Promise<void>((resolve) => this.waiters.push(resolve));
  }

  /** Resolves once there's room for more pieces (backpressure for the converter). */
  async room() {
    while (
      this.pendingBytes > MAX_PENDING_BYTES &&
      !this.failure &&
      !this.signal.aborted
    )
      await this.wait();
    if (this.failure) throw this.failure;
  }

  /** Resolves once everything queued has uploaded. */
  async idle() {
    while ((this.inFlight || this.queue.length) && !this.failure)
      await this.wait();
    if (this.failure) throw this.failure;
  }

  /** Deletes files (a replaced video's old pieces), 10 at a time. Failures are skipped. */
  async remove(paths: string[]) {
    for (let i = 0; i < paths.length; i += 10)
      await Promise.all(
        paths.slice(i, i + 10).map((path) =>
          fetch(this.url(path), {
            method: "DELETE",
            headers: { authorization: `Bearer ${this.grant.uploadKey}` },
          }).catch(() => {}),
        ),
      );
  }

  /** Deletes what already reached Cloudflare (after Cancel or a failure). */
  async removeAll() {
    await Promise.all(
      this.sent.map((path) =>
        fetch(this.url(path), {
          method: "DELETE",
          headers: { authorization: `Bearer ${this.grant.uploadKey}` },
        }).catch(() => {}),
      ),
    );
  }
}

/** thumb.jpg (up to 1280 wide) and thumb-small.jpg (up to 480 wide), like recordings have. */
async function thumbnails(
  mb: typeof import("mediabunny"),
  video: import("mediabunny").InputVideoTrack,
  duration: number,
) {
  const w = video.displayWidth;
  const h = video.displayHeight;
  const scale = Math.min(1, 1280 / Math.max(1, w));
  const sink = new mb.CanvasSink(video, {
    width: Math.max(2, Math.round(w * scale)),
    height: Math.max(2, Math.round(h * scale)),
    fit: "fill",
  });
  const frame = await sink.getCanvas(Math.min(1, duration / 2));
  if (!frame) return null;
  const encode = async (maxWidth: number, quality: number) => {
    const source = frame.canvas;
    const ratio = Math.min(1, maxWidth / source.width);
    const canvas = new OffscreenCanvas(
      Math.round(source.width * ratio),
      Math.round(source.height * ratio),
    );
    canvas
      .getContext("2d")!
      .drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
    return new Uint8Array(await blob.arrayBuffer());
  };
  return { large: await encode(1280, 0.82), small: await encode(480, 0.78) };
}

/**
 * Converts and uploads one file. `report` gets the progress (0…1) and the phase. Returns the
 * share link. Throws Cancelled when `signal` is aborted; whatever was uploaded is deleted first.
 */
export async function uploadFile(
  file: Source,
  signal: AbortSignal,
  report: (phase: Phase, progress: number) => void,
  /** Put the new video in this folder afterwards (a Loom import's folder). */
  folderId: string | null = null,
  /** The organization it was started in. It goes there, also when they've switched since. */
  org?: string,
): Promise<string> {
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ org }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<Grant> & {
    error?: string;
    plan?: boolean;
  };
  // The upgrade popup opens by itself for a 402 (components/upgrade.tsx).
  if (data.plan) throw new Cancelled();
  if (
    !res.ok ||
    !data.id ||
    !data.uploadUrl ||
    !data.uploadKey ||
    !data.shareUrl
  )
    throw new Error(data.error ?? "Couldn't start the upload.");
  const grant = data as Grant;

  const mb = await import("mediabunny");
  let source: import("mediabunny").Source;
  let loom: ReturnType<typeof loomReader> | null = null;
  if (file instanceof File) source = new mb.BlobSource(file);
  else {
    // One MP4 file, or a stream (HLS): Mediabunny reads both, through this workspace's Worker.
    report("fetching", 0);
    const address = async () => {
      const found = await fetch("/api/import/loom/file", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: file.id, org }),
        signal,
      });
      const body = (await found.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!found.ok || !body.url) throw new LoomError(body.error ?? "Loom isn't giving us this video right now. Try again in a few minutes.");
      return { url: body.url };
    };
    const { url } = await address().catch((err) => {
      if (signal.aborted) throw new Cancelled();
      throw err;
    });
    loom = loomReader({
      first: url,
      renew: address,
      through: (u) => `${grant.uploadUrl}/api/import?url=${encodeURIComponent(u)}`,
      key: grant.uploadKey,
      signal,
    });
    source = new mb.UrlSource(url, { fetchFn: loom.read, getRetryDelay: loom.retryDelay, handleUnhandledError: () => {} });
  }
  const fileSize = file instanceof File ? file.size : 0;
  const input = new mb.Input({
    source,
    formats: mb.ALL_FORMATS,
  });
  const uploader = new Uploader(grant, signal);
  // Cancel while still reading from Loom: stop asking for it.
  if (loom) signal.addEventListener("abort", () => input.dispose());
  try {
    if (!loom) report("preparing", 0);
    const video = await input.getPrimaryVideoTrack().catch(() => null);
    if (!video)
      throw new Error(loom ? "We couldn't read this Loom video. Check it plays on Loom, then try again." : "This file has no video we can read. Try an MP4 file.");
    const audio = await input.getPrimaryAudioTrack().catch(() => null);
    const duration = await input.computeDuration();
    const videoCodec = await video.getCodec();
    const audioCodec = audio ? await audio.getCodec() : null;
    // H.264 that plays upright as it is: just repackaged. Anything else is re-encoded to H.264,
    // no bigger than 1920 on its longest side (re-encoding 4K in a browser is very slow).
    const copyVideo = videoCodec === "avc" && video.rotation === 0;
    const longest = Math.max(video.displayWidth, video.displayHeight);
    const fit =
      longest > 1920
        ? video.displayWidth >= video.displayHeight
          ? { width: 1920 }
          : { height: 1920 }
        : {};

    // Re-encoding means decoding first. Browsers differ here (HEVC from iPhones decodes in Chrome
    // on Mac and Windows, but not everywhere), so say so plainly instead of failing halfway.
    if (!copyVideo && !(await video.canDecode())) {
      throw new Error(
        `This browser can't read this video's format (${videoCodec ?? "unknown"}). Export it as an MP4 (H.264) and upload that, or try Chrome on Mac or Windows.`,
      );
    }
    // Sound that isn't AAC is re-encoded: to AAC where the browser can, otherwise to Opus (still
    // plays in Chrome, Edge, Firefox and recent Safari).
    const soundCodec =
      audioCodec === "aac"
        ? null
        : (await mb.canEncodeAudio("aac"))
          ? "aac"
          : "opus";

    const thumbs = await thumbnails(mb, video, duration).catch(() => null);

    const playlists = new Map<string, string>();
    const output = new mb.Output({
      format: new mb.HlsOutputFormat({
        segmentFormat: new mb.CmafOutputFormat(),
        targetDuration: 2,
      }),
      target: new mb.PathedTarget("master.m3u8", (request) => {
        const parts: { data: Uint8Array; position: number }[] = [];
        return new mb.StreamTarget(
          new WritableStream<import("mediabunny").StreamTargetChunk>({
            async write(chunk) {
              await uploader.room();
              parts.push({
                data: chunk.data.slice(),
                position: chunk.position,
              });
            },
            close() {
              const size = parts.reduce(
                (max, p) => Math.max(max, p.position + p.data.byteLength),
                0,
              );
              const bytes = new Uint8Array(size);
              for (const p of parts) bytes.set(p.data, p.position);
              if (request.path.endsWith(".m3u8"))
                playlists.set(request.path, new TextDecoder().decode(bytes));
              else
                uploader.add(
                  request.path,
                  bytes,
                  request.mimeType || "video/mp4",
                );
            },
          }),
        );
      }),
    });

    const conversion = await mb.Conversion.init({
      input,
      output,
      video: copyVideo
        ? {}
        : {
            codec: "avc",
            bitrate: mb.QUALITY_HIGH,
            keyFrameInterval: 2,
            allowRotationMetadata: false,
            forceTranscode: true,
            ...fit,
          },
      audio: soundCodec ? { codec: soundCodec, bitrate: 128_000 } : {},
    });
    // Never upload a video that silently lost its picture or its sound.
    const lost = conversion.discardedTracks.filter(
      (d) => d.reason !== "discarded_by_user",
    );
    if (lost.some((d) => d.track.isVideoTrack())) {
      throw new Error(
        "This browser can't convert this video's picture. Export it as an MP4 (H.264) and upload that.",
      );
    }
    if (lost.some((d) => d.track.isAudioTrack())) {
      throw new Error(
        "This browser can't convert this video's sound. Export it as an MP4 (H.264 with AAC sound) and upload that.",
      );
    }
    if (!conversion.isValid) {
      throw new Error(
        "This browser can't convert this video. Try Chrome, or export it as an MP4 (H.264) first.",
      );
    }
    const onAbort = () => void conversion.cancel();
    signal.addEventListener("abort", onAbort);

    // Progress: bytes uploaded out of the expected total (the original size when only repackaging).
    let converted = 0;
    let shown = 0;
    const update = () => {
      if (loom) {
        // Loom doesn't always say how big a video is: how much of it was read, and of that, how
        // much is in their Cloudflare.
        const landed = uploader.producedBytes ? uploader.uploadedBytes / uploader.producedBytes : 0;
        shown = Math.max(shown, Math.min(0.98, converted * landed));
        report(!uploader.producedBytes ? "fetching" : copyVideo ? "uploading" : "converting", shown);
        return;
      }
      const expected = copyVideo
        ? Math.max(fileSize, uploader.producedBytes)
        : converted > 0.02
          ? uploader.producedBytes / converted
          : Infinity;
      const value = Math.min(
        0.98,
        Number.isFinite(expected) && expected > 0
          ? uploader.uploadedBytes / expected
          : 0,
      );
      shown = Math.max(shown, value);
      report(
        converted < 1 && !copyVideo && uploader.uploadedBytes === 0
          ? "preparing"
          : "uploading",
        shown,
      );
    };
    conversion.onProgress = (p) => {
      converted = p;
      update();
    };
    const ticker = setInterval(update, 500);
    try {
      await conversion.execute();
      await uploader.idle();
    } finally {
      clearInterval(ticker);
      signal.removeEventListener("abort", onAbort);
    }
    if (signal.aborted) throw new Cancelled();

    report("finishing", 0.99);
    if (thumbs) {
      await uploader.put("thumb.jpg", thumbs.large, "image/jpeg", IMMUTABLE);
      await uploader.put(
        "thumb-small.jpg",
        thumbs.small,
        "image/jpeg",
        IMMUTABLE,
      );
    }
    // Playlists after every piece they list; the main playlist last.
    for (const [path, text] of playlists)
      if (path !== "master.m3u8")
        await uploader.put(path, text, PLAYLIST_TYPE, "public, max-age=300");
    const master = playlists.get("master.m3u8");
    if (!master) throw new Error("The video couldn't be prepared.");
    await uploader.put(
      "master.m3u8",
      master,
      PLAYLIST_TYPE,
      "public, max-age=300",
    );
    // The summary the dashboard and the share page read. Sent last: it marks the video as ready.
    const meta = {
      id: grant.id,
      title: file instanceof File ? titleOf(file.name) : file.title || "Loom video",
      createdAt: file instanceof File ? Date.now() : (file.createdAt ?? Date.now()),
      durationSec: duration,
      thumbnail: thumbs ? "thumb.jpg" : null,
      ...(file instanceof File ? {} : { description: file.description, importedFrom: `https://www.loom.com/share/${file.id}` }),
    };
    await uploader.put("ai.json", CAPTIONS_WANTED, "application/json", "no-cache");
    await uploader.put(
      "meta.json",
      JSON.stringify(meta),
      "application/json",
      "no-cache",
    );
    // So the same link is skipped the next time. Not waited for (lib/loom-imported.ts).
    if (!(file instanceof File)) {
      void fetch("/api/import/loom/done", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: file.id, video: grant.id, org }),
      }).catch(() => {});
    }
    // Into its folder; the video is already saved, so a failure here only leaves it in the library.
    if (folderId) {
      await fetch(`/api/videos/${grant.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folderId, org, keep: false }), // new: nobody has its link yet
      }).catch(() => {});
    }
    // Captions, from the file while it's still here. Not waited for, and nothing depends on it: if this
    // page is closed first, they're written when the video's page is opened (lib/video-ai.ts, "wanted").
    if (file instanceof File) {
      void import("@/lib/write-captions")
        .then(({ writeCaptions }) => writeCaptions({ grant, source: file, title: meta.title }))
        .catch(() => {});
    }
    return grant.shareUrl;
  } catch (err) {
    await uploader.removeAll();
    if (signal.aborted) throw new Cancelled();
    throw loom?.problem() ?? err;
  } finally {
    input.dispose();
  }
}

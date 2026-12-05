// The video editor's save step (paid plan; lib/plan.ts "editor"), all in the browser.
//
// The video is read from its streaming pieces (HLS) in the owner's Cloudflare, the parts that were
// cut are dropped, and what's left is encoded again and uploaded as new pieces, the same way an
// uploaded file is (lib/upload-video.ts). Video never passes through our servers.
//
// "Save as new" makes a second video and leaves the original alone. "Replace" writes the new
// version under the same id (same link, comments and views) with new file names (see
// lib/video-files-names.ts), then deletes the old pieces: the original can't be brought back.

import { Cancelled, IMMUTABLE, PLAYLIST_TYPE, Uploader } from "@/lib/upload-video";
import { namesForTag, videoFileNames } from "@/lib/video-files-names";

/** A part of the original video that stays, in seconds. */
export type Range = { start: number; end: number };

export type EditGrant = {
  id: string;
  uploadUrl: string;
  uploadKey: string;
  shareUrl: string;
};

export type EditMeta = {
  id?: string;
  title?: string | null;
  createdAt?: number | null;
  durationSec?: number | null;
  thumbnail?: string | null;
  [key: string]: unknown;
};

export type EditStep = "reading" | "encoding" | "uploading" | "finishing";

/** Separate sound tracks next to the video (new extension recordings): see tracks.json. */
export type Stems = { file: string; tracks: string[] };

/** Drops the sound in cut parts and moves what's after them up (Mediabunny's audio `process`). */
function cutAudio(keep: Range[]) {
  return (sample: import("mediabunny").AudioSample) => {
    const start = sample.timestamp;
    const end = start + sample.duration;
    const pieces: import("mediabunny").AudioSample[] = [];
    for (const r of keep) {
      const from = Math.max(start, r.start);
      const to = Math.min(end, r.end);
      if (to <= from) continue;
      const first = Math.round((from - start) * sample.sampleRate);
      const last = Math.min(sample.numberOfFrames, Math.round((to - start) * sample.sampleRate));
      if (last <= first) continue;
      const piece = first === 0 && last === sample.numberOfFrames ? sample : sample.trim(first, last);
      piece.setTimestamp(mapTime(keep, from + 1e-6) ?? 0);
      pieces.push(piece);
    }
    return pieces.length ? pieces : null;
  };
}

/** Joins and sorts ranges, dropping anything shorter than a frame. */
export function normalize(ranges: Range[], duration: number): Range[] {
  const sorted = ranges
    .map((r) => ({ start: Math.max(0, Math.min(r.start, r.end)), end: Math.min(duration, Math.max(r.start, r.end)) }))
    .filter((r) => r.end - r.start > 0.04)
    .sort((a, b) => a.start - b.start);
  const out: Range[] = [];
  for (const r of sorted) {
    const last = out.at(-1);
    if (last && r.start <= last.end + 0.001) last.end = Math.max(last.end, r.end);
    else out.push({ ...r });
  }
  return out;
}

export const keptLength = (keep: Range[]) => keep.reduce((sum, r) => sum + (r.end - r.start), 0);

/** Where a moment of the original ends up in the edited video, or null if it was cut. */
export function mapTime(keep: Range[], t: number): number | null {
  let before = 0;
  for (const r of keep) {
    if (t < r.start) return null;
    if (t < r.end) return before + (t - r.start);
    before += r.end - r.start;
  }
  return null;
}

/** Whether `keep` is the whole video, i.e. nothing was trimmed or cut. */
export const isWhole = (keep: Range[], duration: number) =>
  keep.length === 1 && keep[0].start <= 0.05 && keep[0].end >= duration - 0.05;

/** File names a playlist points to: its segments and its init file (EXT-X-MAP). */
export function playlistFiles(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      for (const m of line.matchAll(/URI="([^"]+)"/g)) out.push(m[1]);
    } else out.push(line);
  }
  return out.filter((name) => /^[A-Za-z0-9._-]{1,100}$/.test(name));
}

/** The same playlist, pointing at renamed files. */
function rewritePlaylist(text: string, rename: (name: string) => string) {
  return text
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) return line.replace(/URI="([^"]+)"/g, (_, uri: string) => `URI="${rename(uri)}"`);
      return rename(trimmed);
    })
    .join("\n");
}

async function readText(url: string, signal: AbortSignal) {
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Couldn't read the video (HTTP ${res.status}).`);
  return res.text();
}

/** Every file of the current version: its playlists and everything they point to. */
async function currentFiles(fileBase: string, master: string, signal: AbortSignal) {
  const masterText = await readText(`${fileBase}/${master}`, signal);
  const playlists = playlistFiles(masterText).filter((n) => n.endsWith(".m3u8"));
  const files = new Set<string>(playlistFiles(masterText));
  for (const playlist of playlists) {
    for (const name of playlistFiles(await readText(`${fileBase}/${playlist}`, signal))) files.add(name);
  }
  return { masterText, files };
}

/** thumb.jpg (up to 1280 wide) and thumb-small.jpg (up to 480 wide), from one moment of the video. */
async function thumbnails(mb: typeof import("mediabunny"), video: import("mediabunny").InputVideoTrack, at: number) {
  const scale = Math.min(1, 1280 / Math.max(1, video.displayWidth));
  const sink = new mb.CanvasSink(video, {
    width: Math.max(2, Math.round(video.displayWidth * scale)),
    height: Math.max(2, Math.round(video.displayHeight * scale)),
    fit: "fill",
  });
  // Players count from 0; the file's own clock may start later (Mediabunny's start at 10 s).
  const frame = await sink.getCanvas(at + Math.max(0, await video.getFirstTimestamp()));
  if (!frame) return null;
  const encode = async (maxWidth: number, quality: number) => {
    const source = frame.canvas;
    const ratio = Math.min(1, maxWidth / source.width);
    const canvas = new OffscreenCanvas(Math.round(source.width * ratio), Math.round(source.height * ratio));
    canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
    return new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality })).arrayBuffer());
  };
  return { large: await encode(1280, 0.82), small: await encode(480, 0.78) };
}

/**
 * Saves an edit. `src` is the video's current main playlist, `fileBase` the folder its files are
 * in on the Worker (read without caches), `meta` its current meta.json. Returns the share link.
 */
export async function saveEdit({
  mode,
  grant,
  src,
  fileBase,
  meta,
  keep: rawKeep,
  duration,
  thumbAt,
  stems = null,
  signal,
  report,
}: {
  mode: "new" | "replace";
  grant: EditGrant;
  src: string;
  fileBase: string;
  meta: EditMeta;
  keep: Range[];
  duration: number;
  thumbAt: number | null;
  stems?: Stems | null;
  signal: AbortSignal;
  report: (step: EditStep, progress: number) => void;
}): Promise<string> {
  const keep = normalize(rawKeep, duration);
  if (!keep.length) throw new Error("Nothing is left of the video. Keep at least a moment of it.");
  const whole = isWhole(keep, duration);
  const newDuration = whole ? duration : keptLength(keep);
  report("reading", 0);

  // Replacing: new names (and remember the old files, to delete them at the end).
  const oldNames = videoFileNames(meta.thumbnail);
  const tag = mode === "replace" ? Date.now().toString(36) : null;
  const names = namesForTag(tag);
  const renamed = (name: string) => (tag ? `${tag}-${name}` : name);
  const old = mode === "replace" ? await currentFiles(fileBase, oldNames.master, signal) : null;

  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.UrlSource(src), formats: mb.ALL_FORMATS });
  const uploader = new Uploader(grant, signal);
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error("This video can't be read in this browser.");
    const audio = await input.getPrimaryAudioTrack().catch(() => null);

    // The cover: the chosen moment, or a second into what's left.
    const coverAt = thumbAt ?? keep[0].start + Math.min(1, (keep[0].end - keep[0].start) / 2);
    const thumbs = await thumbnails(mb, video, coverAt).catch(() => null);

    // Only the cover changed, on the same video: the pieces stay as they are.
    const reencode = !whole;
    const repackage = whole && mode === "new";
    const playlists = new Map<string, string>();

    if (reencode || repackage) {
      if (reencode && !(await video.canDecode())) throw new Error("This browser can't read this video. Try Chrome on a computer.");
      const soundCodec = audio ? ((await mb.canEncodeAudio("aac")) ? "aac" : "opus") : null;
      const output = new mb.Output({
        format: new mb.HlsOutputFormat({ segmentFormat: new mb.CmafOutputFormat(), targetDuration: 2 }),
        target: new mb.PathedTarget("master.m3u8", (request) => {
          const parts: { data: Uint8Array; position: number }[] = [];
          return new mb.StreamTarget(
            new WritableStream<import("mediabunny").StreamTargetChunk>({
              async write(chunk) {
                await uploader.room();
                parts.push({ data: chunk.data.slice(), position: chunk.position });
              },
              close() {
                const size = parts.reduce((max, p) => Math.max(max, p.position + p.data.byteLength), 0);
                const bytes = new Uint8Array(size);
                for (const p of parts) bytes.set(p.data, p.position);
                if (request.path.endsWith(".m3u8")) playlists.set(request.path, new TextDecoder().decode(bytes));
                else uploader.add(renamed(request.path), bytes, request.mimeType || "video/mp4");
              },
            }),
          );
        }),
      });

      // Cut parts are dropped and everything after them moves up, sound and picture alike.
      const conversion = await mb.Conversion.init({
        input,
        output,
        showWarnings: false,
        video: reencode
          ? {
              codec: "avc",
              bitrate: mb.QUALITY_HIGH,
              keyFrameInterval: 2,
              forceTranscode: true,
              allowRotationMetadata: false,
              process: (sample) => {
                const t = mapTime(keep, sample.timestamp + 1e-6);
                if (t === null) return null;
                sample.setTimestamp(t);
                return sample;
              },
            }
          : {},
        audio:
          reencode && soundCodec
            ? {
                codec: soundCodec,
                bitrate: 128_000,
                process: cutAudio(keep),
              }
            : {},
      });
      const lost = conversion.discardedTracks.filter((d) => d.reason !== "discarded_by_user");
      if (!conversion.isValid || lost.some((d) => d.track.isVideoTrack())) throw new Error("This browser can't edit this video. Try Chrome on a computer.");
      if (lost.some((d) => d.track.isAudioTrack())) throw new Error("This browser can't edit this video's sound. Try Chrome on a computer.");

      const onAbort = () => void conversion.cancel();
      signal.addEventListener("abort", onAbort);
      let encoded = 0;
      const update = () => {
        // Encoding is most of the work; uploading runs alongside it.
        const sent = uploader.producedBytes ? uploader.uploadedBytes / uploader.producedBytes : 0;
        report(encoded < 1 ? "encoding" : "uploading", Math.min(0.97, encoded * 0.9 + sent * encoded * 0.07));
      };
      conversion.onProgress = (p) => {
        encoded = p;
        update();
      };
      const ticker = setInterval(update, 500);
      try {
        await conversion.execute();
        encoded = 1;
        await uploader.idle();
      } finally {
        clearInterval(ticker);
        signal.removeEventListener("abort", onAbort);
      }
    } else if (old) {
      // Same pieces, new cover: the main playlist is copied under the new name.
      playlists.set("master.m3u8", old.masterText);
    }
    if (signal.aborted) throw new Cancelled();

    report("finishing", 0.98);
    // The separate sound tracks get the same cuts. If that fails, the edited video simply has
    // only its mixed sound (tracks.json is left out).
    let stemsFile: string | null = null;
    if (stems && (reencode || repackage)) {
      try {
        const stemInput = new mb.Input({ source: new mb.UrlSource(`${fileBase}/${stems.file}`), formats: mb.ALL_FORMATS });
        const target = new mb.BufferTarget();
        const stemOutput = new mb.Output({ format: new mb.WebMOutputFormat(), target });
        const stemConversion = await mb.Conversion.init({
          input: stemInput,
          output: stemOutput,
          tracks: "all",
          showWarnings: false,
          audio: reencode ? { codec: "opus", bitrate: 48_000, process: cutAudio(keep) } : {},
        });
        if (!stemConversion.isValid) throw new Error("can't convert the sound tracks");
        await stemConversion.execute();
        stemInput.dispose();
        if (!target.buffer) throw new Error("no sound tracks");
        stemsFile = renamed("stems.webm");
        await uploader.put(stemsFile, new Uint8Array(target.buffer), "audio/webm", IMMUTABLE);
        await uploader.put("tracks.json", JSON.stringify({ version: 1, file: stemsFile, tracks: stems.tracks }), "application/json", "no-cache");
      } catch (err) {
        console.warn("Could not keep the separate sound tracks", err);
        stemsFile = null;
      }
    }
    if (thumbs) {
      await uploader.put(names.thumb, thumbs.large, "image/jpeg", IMMUTABLE);
      await uploader.put(names.thumbSmall, thumbs.small, "image/jpeg", IMMUTABLE);
    }
    const fresh = reencode || repackage;
    const rename = fresh ? renamed : (name: string) => name;
    for (const [path, text] of playlists)
      if (path !== "master.m3u8") await uploader.put(renamed(path), rewritePlaylist(text, rename), PLAYLIST_TYPE, "public, max-age=300");
    const master = playlists.get("master.m3u8");
    if (!master) throw new Error("The video couldn't be prepared.");
    const masterText = fresh ? rewritePlaylist(master, rename) : master;
    await uploader.put(names.master, masterText, PLAYLIST_TYPE, "public, max-age=300");

    const thumbnail = thumbs ? names.thumb : tag ? null : (meta.thumbnail ?? null);
    const nextMeta =
      mode === "replace"
        ? { ...meta, id: grant.id, durationSec: newDuration, thumbnail }
        : {
            id: grant.id,
            title: `${meta.title || "Untitled recording"} (edited)`.slice(0, 120),
            createdAt: Date.now(),
            durationSec: newDuration,
            thumbnail,
          };
    // Sent last: it makes the new version the one the dashboard and the share page show.
    await uploader.put("meta.json", JSON.stringify(nextMeta), "application/json", "no-cache");
    // From here the new version is live; tidying up can't undo that, so it never fails the save.
    try {
      // Anything that still asks for master.m3u8 gets the new version too (never cached). After
      // meta.json, so a failure before it never touches what the original plays from.
      if (tag) await uploader.put("master.m3u8", masterText, PLAYLIST_TYPE, "no-cache");
    } catch (err) {
      console.warn("Could not update master.m3u8", err);
    }

    // Replaced: the old version's files go. The links, comments and views stay with the id.
    if (old) {
      const keepNames = new Set(["master.m3u8", "meta.json", "cta.json", ...uploader.sent]);
      const gone = new Set<string>([oldNames.thumb, oldNames.thumbSmall]);
      if (oldNames.master !== "master.m3u8") gone.add(oldNames.master);
      // With only a new cover, the new playlist still uses the old pieces.
      if (fresh) for (const name of old.files) gone.add(name);
      // Old separate sound tracks: replaced, or no longer matching the video.
      if (fresh && stems && stems.file !== stemsFile) {
        gone.add(stems.file);
        if (!stemsFile) gone.add("tracks.json");
      }
      await uploader.remove([...gone].filter((name) => !keepNames.has(name)));
    }
    return grant.shareUrl;
  } catch (err) {
    // A new video that didn't finish is removed. A replacement that failed before meta.json
    // leaves the original playing: only the unfinished new pieces are removed.
    if (mode === "new" || !uploader.sent.includes("meta.json")) await uploader.removeAll().catch(() => {});
    if (signal.aborted) throw new Cancelled();
    throw err;
  } finally {
    input.dispose();
  }
}

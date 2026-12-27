// Makes the finished Studio video in the browser: every frame is drawn (lib/studio/render.ts)
// from the recorded screen and camera, the sound is mixed from the voice and the tab sound,
// and the result is either an MP4 file on the computer or a Showthrough video in the person's
// own Cloudflare (the same streaming pieces as a recording). Uploading also keeps the sources
// and the edits next to the video (studio.json), so it can be edited again on any computer.

import { backgroundBlob, loadBackground } from "@/lib/studio/backgrounds";
import type { StreamTargetChunk } from "mediabunny";
import { CAPTIONS_WANTED, IMMUTABLE, PLAYLIST_TYPE, Uploader, type Grant } from "@/lib/upload-video";
import { type CloudStudio, type CursorFixes, type Edits, type Input, type StudioRecording, aspectRatio, buildPaths, keptLength, keptRanges, pathAt, sourceTime } from "@/lib/studio/project";
import { drawFrame } from "@/lib/studio/render";
import { loadTextFonts } from "@/lib/studio/text";

export type Step = "preparing" | "rendering" | "uploading" | "sources" | "finishing";
export type Sounds = { voice: AudioBuffer | null; sound: AudioBuffer | null; sampleRate: number };

const PART_BYTES = 48 * 1024 * 1024;
export const OUTPUT = { fps: 60 };
export type Size = { width: number; height: number };
/** The sizes offered: up to the recording's own (no point making it bigger than it was). */
export function sizesFor(height: number | null, ratio = 16 / 9): { label: string; size: Size }[] {
  // Named by the short side (1080p is 1920×1080 wide, 1080×1920 vertical); sizes are even.
  const even = (n: number) => Math.round(n / 2) * 2;
  const make = (short: number) => (ratio >= 1 ? { width: even(short * ratio), height: short } : { width: short, height: even(short / ratio) });
  const all = [
    { label: "1080p", size: make(1080) },
    { label: "1440p", size: make(1440) },
    { label: "4K", size: make(2160) },
  ];
  const fit = all.filter((o) => Math.min(o.size.width, o.size.height) <= Math.max(1080, (height ?? 1080) * 1.1));
  return fit.length ? fit : all.slice(0, 1);
}

type Mb = typeof import("mediabunny");
const mediabunny = () => import("mediabunny");

/** The voice and the tab/system sound, each as one AudioBuffer from the start of the recording. */
export async function decodeSounds(file: Blob | null, names: string[]): Promise<Sounds> {
  const empty: Sounds = { voice: null, sound: null, sampleRate: 48000 };
  if (!file) return empty;
  const mb = await mediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const tracks = await input.getAudioTracks();
    const out: Sounds = { ...empty };
    for (let i = 0; i < tracks.length; i++) {
      const name = names[i] === "sound" ? "sound" : names[i] === "voice" ? "voice" : i === 0 ? "voice" : "sound";
      const track = tracks[i];
      if (!(await track.canDecode())) continue;
      const first = await track.getFirstTimestamp();
      const pieces: { at: number; buffer: AudioBuffer }[] = [];
      let end = 0;
      for await (const { buffer, timestamp } of new mb.AudioBufferSink(track).buffers()) {
        const at = Math.max(0, timestamp - first);
        pieces.push({ at, buffer });
        end = Math.max(end, at + buffer.duration);
      }
      if (!pieces.length) continue;
      const rate = pieces[0].buffer.sampleRate;
      const channels = Math.min(2, Math.max(...pieces.map((p) => p.buffer.numberOfChannels)));
      const whole = new AudioBuffer({ length: Math.ceil(end * rate) + 1, numberOfChannels: channels, sampleRate: rate });
      for (const { at, buffer } of pieces) {
        const offset = Math.round(at * rate);
        for (let c = 0; c < channels; c++) {
          const data = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1));
          whole.getChannelData(c).set(data.subarray(0, Math.max(0, whole.length - offset)), offset);
        }
      }
      out[name] = whole;
      out.sampleRate = rate;
    }
    return out;
  } finally {
    input.dispose();
  }
}

/** The finished sound: the kept parts, with the voice and the tab sound on or off. */
export function mixSounds(sounds: Sounds, edits: Edits): AudioBuffer | null {
  const keep = keptRanges(edits);
  const parts = [edits.sound.voice ? sounds.voice : null, edits.sound.sound ? sounds.sound : null].filter((b): b is AudioBuffer => Boolean(b));
  const rate = sounds.sampleRate;
  const length = Math.max(1, Math.ceil(keptLength(keep) * rate));
  const out = new AudioBuffer({ length, numberOfChannels: 2, sampleRate: rate });
  if (!parts.length) return out;
  let at = 0;
  for (const r of keep) {
    const from = Math.round(r.start * rate);
    // A sped-up part is silent, for as long as it lasts in the finished video.
    if ((r.rate ?? 1) > 1) {
      at += Math.round(((r.end - r.start) / (r.rate ?? 1)) * rate);
      continue;
    }
    const count = Math.round((r.end - r.start) * rate);
    for (const part of parts) {
      for (let c = 0; c < 2; c++) {
        const src = part.getChannelData(Math.min(c, part.numberOfChannels - 1));
        const dst = out.getChannelData(c);
        const n = Math.min(count, src.length - from, dst.length - at);
        for (let i = 0; i < n; i++) dst[at + i] += src[from + i];
      }
    }
    at += count;
  }
  // Keep it from clipping where both play at once.
  for (let c = 0; c < 2; c++) {
    const d = out.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i]));
  }
  return out;
}

/** Draws every frame of the finished video into `canvas` and hands it to `add`. */
async function renderFrames({
  mb,
  recording,
  input,
  edits,
  watermark,
  canvas,
  add,
  fixes,
  signal,
  onProgress,
}: {
  mb: Mb;
  fixes?: CursorFixes | null;
  recording: StudioRecording;
  input: Input;
  edits: Edits;
  watermark: boolean;
  canvas: OffscreenCanvas;
  add: (timestamp: number) => Promise<void>;
  signal: AbortSignal;
  onProgress: (p: number) => void;
}) {
  const { fps } = OUTPUT;
  // A picture background must be ready before the first frame is drawn.
  if (edits.background.kind === "image") await loadBackground(edits.background.image);
  await loadTextFonts(edits.texts);
  const keep = keptRanges(edits);
  const total = keptLength(keep);
  const frames = Math.max(1, Math.round(total * fps));
  const paths = buildPaths(input, edits, recording.project.durationSec, fixes);
  const screenInput = new mb.Input({ source: new mb.BlobSource(recording.files.screen), formats: mb.ALL_FORMATS });
  const cameraInput = recording.files.camera && edits.camera.show ? new mb.Input({ source: new mb.BlobSource(recording.files.camera), formats: mb.ALL_FORMATS }) : null;
  try {
    const screenTrack = await screenInput.getPrimaryVideoTrack();
    if (!screenTrack || !(await screenTrack.canDecode())) throw new Error("This browser can't read the screen recording. Try Chrome on a computer.");
    const cameraTrack = cameraInput ? await cameraInput.getPrimaryVideoTrack() : null;
    const screenStart = await screenTrack.getFirstTimestamp();
    const cameraStart = cameraTrack ? await cameraTrack.getFirstTimestamp() : 0;
    const times = Array.from({ length: frames }, (_, k) => sourceTime(keep, k / fps));
    const screens = new mb.VideoSampleSink(screenTrack).samplesAtTimestamps(times.map((t) => t + screenStart));
    const cameras = cameraTrack && (await cameraTrack.canDecode()) ? new mb.VideoSampleSink(cameraTrack).samplesAtTimestamps(times.map((t) => t + cameraStart)) : null;
    const ctx = canvas.getContext("2d")!;
    for (let k = 0; k < frames; k++) {
      if (signal.aborted) throw new DOMException("cancelled", "AbortError");
      // One frame per moment (the same frame again while the screen didn't change).
      const screen = (await screens.next()).value ?? null;
      const camera = cameras ? ((await cameras.next()).value ?? null) : null;
      const t = times[k];
      drawFrame(
        ctx,
        canvas.width,
        canvas.height,
        edits,
        input,
        {
          screen: screen ? screen.toCanvasImageSource() : null,
          screenW: screen?.displayWidth ?? recording.project.width ?? 1920,
          screenH: screen?.displayHeight ?? recording.project.height ?? 1080,
          camera: camera ? camera.toCanvasImageSource() : null,
          cameraW: camera?.displayWidth ?? 0,
          cameraH: camera?.displayHeight ?? 0,
          t,
          view: pathAt(paths, t),
        },
        watermark,
      );
      screen?.close();
      camera?.close();
      await add(k / fps);
      if (k % 15 === 0) onProgress(k / frames);
    }
  } finally {
    screenInput.dispose();
    cameraInput?.dispose();
  }
}

/** A still of the finished video at `at` seconds (of the finished video), as JPEG. */
export async function stillJpeg(recording: StudioRecording, input: Input, edits: Edits, watermark: boolean, at: number, width: number, fixes?: CursorFixes | null): Promise<Uint8Array<ArrayBuffer>> {
  const mb = await mediabunny();
  if (edits.background.kind === "image") await loadBackground(edits.background.image);
  await loadTextFonts(edits.texts);
  const ratio = aspectRatio(edits, recording.project);
  const height = Math.round(width / ratio / 2) * 2;
  const canvas = new OffscreenCanvas(width, height);
  const keep = keptRanges(edits);
  const t = sourceTime(keep, Math.min(at, Math.max(0, keptLength(keep) - 0.05)));
  const paths = buildPaths(input, edits, recording.project.durationSec, fixes);
  const grab = async (blob: Blob | null) => {
    if (!blob) return null;
    const inp = new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
    const track = await inp.getPrimaryVideoTrack();
    if (!track) return null;
    const sample = await new mb.VideoSampleSink(track).getSample(t + (await track.getFirstTimestamp()));
    return sample ? { sample, input: inp } : null;
  };
  const screen = await grab(recording.files.screen);
  const camera = edits.camera.show ? await grab(recording.files.camera) : null;
  drawFrame(
    canvas.getContext("2d")!,
    width,
    height,
    edits,
    input,
    {
      screen: screen?.sample.toCanvasImageSource() ?? null,
      screenW: screen?.sample.displayWidth ?? 1920,
      screenH: screen?.sample.displayHeight ?? 1080,
      camera: camera?.sample.toCanvasImageSource() ?? null,
      cameraW: camera?.sample.displayWidth ?? 0,
      cameraH: camera?.sample.displayHeight ?? 0,
      t,
      view: pathAt(paths, t),
    },
    watermark,
  );
  for (const g of [screen, camera]) {
    g?.sample.close();
    g?.input.dispose();
  }
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  return new Uint8Array(await blob.arrayBuffer());
}

async function addVideoAndSound(mb: Mb, output: import("mediabunny").Output, sounds: Sounds, edits: Edits, canvas: OffscreenCanvas) {
  const video = new mb.CanvasSource(canvas, { codec: "avc", bitrate: mb.QUALITY_VERY_HIGH, keyFrameInterval: 2, latencyMode: "quality" });
  output.addVideoTrack(video, { frameRate: OUTPUT.fps });
  const mixed = mixSounds(sounds, edits);
  const hasSound = Boolean(sounds.voice || sounds.sound);
  const codec = (await mb.canEncodeAudio("aac")) ? "aac" : "opus";
  const audio = hasSound ? new mb.AudioBufferSource({ codec, bitrate: 160_000 }) : null;
  if (audio) output.addAudioTrack(audio);
  return { video, audio, mixed };
}

/** An MP4 on the computer: written straight into `writable` (a file they picked) or returned. */
export async function exportMp4({
  recording,
  input,
  edits,
  sounds,
  watermark,
  writable,
  size,
  fixes,
  signal,
  onProgress,
}: {
  fixes?: CursorFixes | null;
  recording: StudioRecording;
  input: Input;
  edits: Edits;
  sounds: Sounds;
  watermark: boolean;
  writable: FileSystemWritableFileStream | null;
  size: Size;
  signal: AbortSignal;
  onProgress: (step: Step, p: number) => void;
}): Promise<Blob | null> {
  const mb = await mediabunny();
  onProgress("preparing", 0);
  const buffer = writable ? null : new mb.BufferTarget();
  const target = writable
    ? new mb.StreamTarget(
        new WritableStream<StreamTargetChunk>({
          write: (chunk) => writable.write({ type: "write", position: chunk.position, data: chunk.data }),
          close: () => writable.close(),
          abort: () => writable.abort(),
        }),
        { chunked: true },
      )
    : buffer!;
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: writable ? false : "in-memory" }), target });
  const canvas = new OffscreenCanvas(size.width, size.height);
  const { video, audio, mixed } = await addVideoAndSound(mb, output, sounds, edits, canvas);
  await output.start();
  try {
    const sound = audio && mixed ? audio.add(mixed).then(() => audio.close()) : Promise.resolve();
    await renderFrames({ mb, recording, input, edits, watermark, canvas, fixes, add: (ts) => video.add(ts, 1 / OUTPUT.fps), signal, onProgress: (p) => onProgress("rendering", p) });
    video.close();
    await sound;
    onProgress("finishing", 1);
    await output.finalize();
  } catch (err) {
    await output.cancel().catch(() => {});
    throw err;
  }
  return buffer?.buffer ? new Blob([buffer.buffer], { type: "video/mp4" }) : null;
}

/**
 * A Showthrough video in their Cloudflare: streaming pieces, cover, meta.json ("kind": "studio"),
 * then the sources and edits (studio.json) so it can be edited again anywhere.
 */
export async function exportToCloud({
  recording,
  input,
  edits,
  sounds,
  watermark,
  grant,
  title,
  size,
  fixes,
  signal,
  onProgress,
}: {
  fixes?: CursorFixes | null;
  recording: StudioRecording;
  input: Input;
  edits: Edits;
  sounds: Sounds;
  watermark: boolean;
  grant: Grant;
  size: Size;
  title: string;
  signal: AbortSignal;
  onProgress: (step: Step, p: number) => void;
}): Promise<string> {
  const mb = await mediabunny();
  onProgress("preparing", 0);
  const uploader = new Uploader(grant, signal);
  const playlists = new Map<string, string>();
  const output = new mb.Output({
    format: new mb.HlsOutputFormat({ segmentFormat: new mb.CmafOutputFormat(), targetDuration: 2 }),
    target: new mb.PathedTarget("master.m3u8", (request) => {
      const parts: { data: Uint8Array; position: number }[] = [];
      return new mb.StreamTarget(
        new WritableStream<StreamTargetChunk>({
          async write(chunk) {
            await uploader.room();
            parts.push({ data: chunk.data.slice(), position: chunk.position });
          },
          close() {
            const size = parts.reduce((max, p) => Math.max(max, p.position + p.data.byteLength), 0);
            const bytes = new Uint8Array(size);
            for (const p of parts) bytes.set(p.data, p.position);
            if (request.path.endsWith(".m3u8")) playlists.set(request.path, new TextDecoder().decode(bytes));
            else uploader.add(request.path, bytes, request.mimeType || "video/mp4");
          },
        }),
      );
    }),
  });
  const canvas = new OffscreenCanvas(size.width, size.height);
  const { video, audio, mixed } = await addVideoAndSound(mb, output, sounds, edits, canvas);
  await output.start();
  try {
    const sound = audio && mixed ? audio.add(mixed).then(() => audio.close()) : Promise.resolve();
    await renderFrames({
      mb,
      recording,
      input,
      edits,
      watermark,
      canvas,
      fixes,
      add: (ts) => video.add(ts, 1 / OUTPUT.fps),
      signal,
      onProgress: (p) => onProgress("rendering", p * 0.9),
    });
    video.close();
    await sound;
    await output.finalize();
    onProgress("uploading", 0.92);
    await uploader.idle();
  } catch (err) {
    await output.cancel().catch(() => {});
    throw err;
  }
  if (uploader.failure) throw uploader.failure;

  // Cover, playlists, then meta.json (which makes it show up in the library).
  const keep = keptRanges(edits);
  const duration = keptLength(keep);
  const cover = Math.min(1, duration / 2);
  const [large, small] = await Promise.all([
    stillJpeg(recording, input, edits, watermark, cover, 1280, fixes),
    stillJpeg(recording, input, edits, watermark, cover, 480, fixes),
  ]);
  await uploader.put("thumb.jpg", large, "image/jpeg", IMMUTABLE);
  await uploader.put("thumb-small.jpg", small, "image/jpeg", IMMUTABLE);
  for (const [path, text] of playlists) if (path !== "master.m3u8") await uploader.put(path, text, PLAYLIST_TYPE, "public, max-age=300");
  const master = playlists.get("master.m3u8");
  if (!master) throw new Error("The video couldn't be prepared.");
  await uploader.put("master.m3u8", master, PLAYLIST_TYPE, "public, max-age=300");
  await uploader.put("ai.json", CAPTIONS_WANTED, "application/json", "no-cache");
  await uploader.put(
    "meta.json",
    JSON.stringify({ id: grant.id, title, createdAt: recording.project.createdAt || Date.now(), durationSec: duration, thumbnail: "thumb.jpg", kind: "studio" }),
    "application/json",
    "no-cache",
  );

  // The sources and the edits, so the video can be edited again on any computer.
  onProgress("sources", 0.95);
  await saveSources(uploader, recording, edits, signal, (p) => onProgress("sources", 0.95 + p * 0.05));
  onProgress("finishing", 1);
  return grant.shareUrl;
}

/** Each source file in pieces of at most 48 MB, then studio.json. */
export async function saveSources(uploader: Uploader, recording: StudioRecording, edits: Edits, signal: AbortSignal, onProgress: (p: number) => void) {
  const files = [
    ["screen", recording.files.screen, "video/mp4"],
    ["camera", recording.files.camera, "video/mp4"],
    ["audio", recording.files.audio, "audio/webm"],
  ] as const;
  const total = files.reduce((sum, [, blob]) => sum + (blob?.size ?? 0), 0) || 1;
  let sent = 0;
  const parts: CloudStudio["parts"] = { screen: [], camera: [], audio: [] };
  const tag = Date.now().toString(36);
  for (const [name, blob, type] of files) {
    if (!blob) continue;
    for (let at = 0, n = 0; at < blob.size; at += PART_BYTES, n++) {
      if (signal.aborted) throw new DOMException("cancelled", "AbortError");
      const file = `studio-${tag}-${name}-${String(n).padStart(3, "0")}.part`;
      const bytes = new Uint8Array(await blob.slice(at, at + PART_BYTES).arrayBuffer());
      await uploader.put(file, bytes, type, IMMUTABLE);
      parts[name].push(file);
      sent += bytes.byteLength;
      onProgress(sent / total);
    }
  }
  // An uploaded picture background lives only in this browser: keep a copy next to the video,
  // so it can be edited again anywhere. (Our wallpapers are always on the website.)
  let savedEdits = edits;
  const image = edits.background.kind === "image" ? edits.background.image : null;
  if (image && !image.startsWith("wallpaper:")) {
    const blob = await backgroundBlob(image);
    if (blob) {
      const file = `studio-${tag}-background.jpg`;
      await uploader.put(file, new Uint8Array(await blob.arrayBuffer()), blob.type || "image/jpeg", IMMUTABLE);
      savedEdits = { ...edits, background: { ...edits.background, image: `file:${file}` } };
    }
  }
  const saved: CloudStudio = { version: 1, project: recording.project, events: recording.events, edits: savedEdits, parts };
  await uploader.put("studio.json", JSON.stringify(saved), "application/json", "no-cache");
}

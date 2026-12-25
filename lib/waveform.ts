// Sound levels for the editors' timelines: one row per sound track. Old recordings have one (the
// video's mixed sound, read from the video itself, so all of it is downloaded); new ones also
// have the voice and the tab/system sound in stems.webm (see tracks.json), which is small.
//
// Reading them is the editor's least urgent work. It happens in a worker, after the picture is
// there, and what was read is kept in this browser, so the next time it's there at once.

import type { LevelsRequest } from "@/lib/sound-levels";
import type { LevelsReply } from "@/lib/sound-levels.worker";

export type Peaks = { name: string; peaks: Float32Array };

const KEPT = "sound-levels-1"; // the name to change if what's kept ever changes
const KEPT_MAX = 40; // videos

/** Where a video's levels are kept (an address that's only used as a name). */
const keptAs = ({ source, all, buckets }: LevelsRequest) =>
  "url" in source ? `https://levels.invalid/${encodeURIComponent(source.url)}?all=${all ? 1 : 0}&buckets=${buckets}` : null;

async function kept(key: string): Promise<Float32Array[] | null> {
  const found = await (await caches.open(KEPT)).match(key);
  if (!found) return null;
  const bytes = new Uint8Array(await found.arrayBuffer());
  const count = Number(found.headers.get("x-rows"));
  const length = bytes.length / count;
  // One byte each, finer for quiet sounds.
  return Array.from({ length: count }, (_, r) => Float32Array.from({ length }, (_, i) => (bytes[r * length + i] / 255) ** 2));
}

async function keep(key: string, rows: Float32Array[]) {
  if (!rows.length) return;
  const bytes = new Uint8Array(rows.length * rows[0].length);
  rows.forEach((row, r) => row.forEach((v, i) => (bytes[r * row.length + i] = Math.round(Math.sqrt(Math.min(1, v)) * 255))));
  const cache = await caches.open(KEPT);
  await cache.put(key, new Response(bytes, { headers: { "x-rows": String(rows.length) } }));
  const all = await cache.keys();
  for (const old of all.slice(0, Math.max(0, all.length - KEPT_MAX))) await cache.delete(old);
}

/**
 * Reads the sound of `source` and reports the loudest moment in each of `buckets` slices of
 * `duration` seconds: roughly at first, then in full. Starts once `after` resolves. Resolves when
 * it's done, or when `signal` aborts.
 */
export async function loadPeaks({
  signal,
  after,
  onUpdate,
  ...request
}: LevelsRequest & { signal: AbortSignal; after?: Promise<unknown>; onUpdate: (rows: Float32Array[]) => void }) {
  const key = keptAs(request);
  // (There's no cache in private windows of some browsers: it's only a shortcut.)
  const before = key ? await kept(key).catch(() => null) : null;
  if (signal.aborted) return;
  if (before) return onUpdate(before);
  await after;
  if (signal.aborted) return;
  let last: Float32Array[] = [];
  const update = (rows: Float32Array[]) => {
    last = rows;
    if (!signal.aborted) onUpdate(rows);
  };
  await inWorker(request, signal, update);
  if (key && !signal.aborted) await keep(key, last).catch(() => {});
}

function inWorker(request: LevelsRequest, signal: AbortSignal, update: (rows: Float32Array[]) => void): Promise<void> {
  const here = async () => (await import("@/lib/sound-levels")).readLevels(request, signal, update);
  let worker: Worker;
  try {
    worker = new Worker(new URL("./sound-levels.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return here();
  }
  return new Promise<void>((resolve, reject) => {
    signal.addEventListener("abort", () => resolve(), { once: true });
    worker.onmessage = ({ data }: MessageEvent<LevelsReply>) => {
      if ("rows" in data) update(data.rows);
      else if ("done" in data) resolve();
      else reject(new Error(data.error));
    };
    // It couldn't start: read them here.
    worker.onerror = () => here().then(resolve, reject);
    worker.postMessage(request);
  }).finally(() => worker.terminate());
}

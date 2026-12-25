// Works out the sound levels for a timeline (lib/waveform.ts): the loudest moment in each slice of
// the video. It's read in short parts, each next one in the middle of what isn't known yet, so the
// whole row has its shape right away and only gets sharper from there.

import { wholeFileFetch } from "@/lib/whole-file-fetch";

export type LevelsRequest = {
  /** A video's main playlist or a sound file, by address, or a file in this browser. */
  source: { url: string } | { file: Blob };
  /** Every sound track; otherwise only the main one. */
  all: boolean;
  /** Seconds, and how many slices to cut them in. */
  duration: number;
  buckets: number;
};

const PART = 4; // seconds of sound read at a time
const QUICK = 16; // the first parts are read a few at once, without resting
const UPDATE_MS = 1000; // how often better levels are shown
const WORK_MS = 12; // it works this long at a time

/** 0 to count - 1, spread out: 0, the middle, the quarters, the eighths… */
function spread(count: number) {
  const bits = Math.ceil(Math.log2(Math.max(1, count)));
  return Array.from({ length: 2 ** bits }, (_, i) => {
    let at = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) at |= 1 << (bits - 1 - b);
    return at;
  }).filter((i) => i < count);
}

/** Levels with what isn't known yet drawn like the sound next to it, but lower. */
function sketch(peaks: Float32Array, known: Uint8Array): Float32Array {
  const out = peaks.slice();
  const n = out.length;
  let a = 0; // the last known part: from a up to b
  let b = 0;
  for (let i = 0; i < n; ) {
    if (known[i]) {
      a = i;
      while (i < n && known[i]) i++;
      b = i;
      continue;
    }
    let c = i; // the next known part: from c up to d
    while (c < n && !known[c]) c++;
    let d = c;
    while (d < n && known[d]) d++;
    for (let k = i; k < c; k++) {
      const left = b > a && (d === c || k - i < c - k);
      out[k] = 0.2 * (left ? peaks[b - 1 - ((k - b) % (b - a))] : d > c ? peaks[c + ((c - 1 - k) % (d - c))] : 0);
    }
    i = c;
  }
  return out;
}

/**
 * Reads the levels and reports them as they get better. After every bit of work it waits for
 * `rest`, which is told how long that took, so it never needs all of the computer.
 */
export async function readLevels(
  { source, all, duration, buckets }: LevelsRequest,
  signal: AbortSignal,
  update: (rows: Float32Array[]) => void,
  rest: (worked: number) => Promise<void> = (worked) => new Promise((resolve) => setTimeout(resolve, worked)),
) {
  const mb = await import("mediabunny");
  const input = new mb.Input({
    source: "file" in source ? new mb.BlobSource(source.file) : new mb.UrlSource(source.url, { fetchFn: wholeFileFetch(16, "low") }),
    formats: mb.ALL_FORMATS,
  });
  try {
    const found = all ? await input.getAudioTracks() : [await input.getPrimaryAudioTrack()].filter((t) => t !== null);
    const rows = await Promise.all(
      found.map(async (track) => ({
        sink: (await track.canDecode()) ? new mb.AudioSampleSink(track) : null,
        first: Math.max(0, await track.getFirstTimestamp()),
        // Opus needs a moment to get going: start a bit before each part.
        lead: track.codec === "opus" ? 0.1 : 0,
        peaks: new Float32Array(buckets),
        known: new Uint8Array(buckets),
      })),
    );
    if (!rows.length) return update([]);
    type Row = (typeof rows)[number];

    let updated = performance.now();
    let quick = true;
    const show = (now = false) => {
      if (signal.aborted || (!now && performance.now() - updated < UPDATE_MS)) return;
      updated = performance.now();
      update(rows.map((r) => sketch(r.peaks, r.known)));
    };
    let data = new Float32Array(0);
    let since = performance.now();
    const read = async (row: Row, from: number, to: number) => {
      if (!row.sink) return;
      for await (const sample of row.sink.samples(row.first + Math.max(0, from - row.lead), row.first + to)) {
        const count = sample.numberOfFrames;
        if (data.length < count) data = new Float32Array(count);
        sample.copyTo(data.subarray(0, count), { planeIndex: 0, format: "f32-planar" });
        const start = sample.timestamp - row.first;
        const rate = sample.sampleRate;
        sample.close();
        if (signal.aborted) return;
        if (start < from - 0.005 && start + count / rate <= from + 0.005) continue;
        // A few hundred reads per slice is plenty to find its loudest moment.
        const step = Math.max(1, Math.floor(count / 400));
        for (let j = 0; j < count; j += step) {
          const bucket = Math.floor(((start + j / rate) / duration) * buckets);
          if (bucket < 0 || bucket >= buckets) continue;
          const v = Math.abs(data[j]);
          if (v > row.peaks[bucket]) row.peaks[bucket] = v;
          row.known[bucket] = 1;
        }
        const worked = performance.now() - since;
        if (!quick && worked > WORK_MS) {
          await rest(Math.min(worked, WORK_MS * 2));
          since = performance.now();
        }
      }
    };

    const parts = spread(Math.ceil(duration / PART)).map((i) => i * PART);
    for (let i = 0; i < parts.length && !signal.aborted; ) {
      quick = i < QUICK;
      const some = parts.slice(i, (i += quick ? 4 : 2));
      await Promise.all(some.flatMap((at) => rows.map((row) => read(row, at, at + PART))));
      show(i <= 8 || i === QUICK);
    }
    if (!signal.aborted) update(rows.map((r) => r.peaks));
  } finally {
    input.dispose();
  }
}

// Sound levels for the editor's timeline: one row per sound track. Old recordings have one
// (the video's mixed sound, read from the video itself); new ones also have the voice and the
// tab/system sound in stems.webm (see tracks.json), which is small and quick to read.

import { wholeFileFetch } from "@/lib/whole-file-fetch";

export type Peaks = { name: string; peaks: Float32Array; done: boolean };

/**
 * Reads the sound of `url` (a video's main playlist, or stems.webm) and reports, about twice a
 * second, the loudest moment in each of `buckets` slices of `duration` seconds. With `all`,
 * every sound track; otherwise only the main one. Stops when `signal` aborts.
 */
export async function loadPeaks({
  url,
  all,
  names,
  duration,
  buckets,
  signal,
  onUpdate,
}: {
  url: string;
  all: boolean;
  names: string[];
  duration: number;
  buckets: number;
  signal: AbortSignal;
  onUpdate: (rows: Peaks[]) => void;
}) {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.UrlSource(url, { fetchFn: wholeFileFetch() }), formats: mb.ALL_FORMATS });
  try {
    const tracks = all ? await input.getAudioTracks() : [await input.getPrimaryAudioTrack()].filter((t) => t !== null);
    const rows: Peaks[] = tracks.map((_, i) => ({ name: names[i] ?? `Sound ${i + 1}`, peaks: new Float32Array(buckets), done: false }));
    if (!rows.length) return onUpdate([]);
    let last = 0;
    const report = () => {
      if (performance.now() - last < 500) return;
      last = performance.now();
      onUpdate(rows.map((r) => ({ ...r, peaks: r.peaks.slice() })));
    };
    await Promise.all(
      tracks.map(async (track, i) => {
        if (!(await track.canDecode())) return;
        const first = Math.max(0, await track.getFirstTimestamp());
        const peaks = rows[i].peaks;
        const sink = new mb.AudioBufferSink(track);
        for await (const { buffer, timestamp } of sink.buffers()) {
          if (signal.aborted) return;
          const data = buffer.getChannelData(0);
          const rate = buffer.sampleRate;
          const start = timestamp - first;
          // A few hundred reads per slice is plenty to find its loudest moment.
          const step = Math.max(1, Math.floor(data.length / 400));
          for (let j = 0; j < data.length; j += step) {
            const bucket = Math.floor(((start + j / rate) / duration) * buckets);
            if (bucket < 0 || bucket >= buckets) continue;
            const v = Math.abs(data[j]);
            if (v > peaks[bucket]) peaks[bucket] = v;
          }
          report();
        }
        rows[i].done = true;
      }),
    );
    if (!signal.aborted) onUpdate(rows.map((r) => ({ ...r, done: true })));
  } finally {
    input.dispose();
  }
}

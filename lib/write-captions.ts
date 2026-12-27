// Captions for a video that wasn't written while it was recorded: an uploaded file, an edited video,
// one from Studio or the Mac app, or an older one. Its sound is read here in the browser, cut into
// pieces of speech, and sent several at once to the video's own Worker, which writes them out with
// Workers AI and then writes the summary. Nothing passes through our servers.
//
// The extension does the same while recording (its lib/captions.js), so its videos don't need this.

import { SpeechCutter, resampler, wav } from "@/lib/speech-pieces";
import { type Line, isAutoTitle } from "@/lib/video-ai";
import { wholeFileFetch } from "@/lib/whole-file-fetch";

export type CaptionGrant = { id: string; uploadUrl: string; uploadKey: string };

const AT_ONCE = 6;
const TRIES = 3;
const SO_FAR_MS = 15_000; // what's written so far is saved this often, so others see it's going on

export class CaptionsError extends Error {
  /** quota: Cloudflare's free AI for today is used up. off: not in the plan, or switched off. */
  constructor(readonly kind: "quota" | "off" | "failed") {
    super(kind);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * `source`: the video's playlist, or the file it was made from. `title`: the video's name; only an
 * automatic one is replaced. `onProgress`: 0 to 1. Resolves once every word is saved; the summary
 * follows by itself.
 */
export async function writeCaptions({
  grant,
  source,
  title,
  signal,
  onProgress = () => {},
}: {
  grant: CaptionGrant;
  source: string | File;
  title: string | null;
  signal?: AbortSignal;
  onProgress?: (done: number) => void;
}) {
  const call = async (action: string, body: Uint8Array<ArrayBuffer> | object, query = "") => {
    for (let attempt = 1; ; attempt++) {
      const sound = body instanceof Uint8Array;
      const res = await fetch(`${grant.uploadUrl}/api/ai/${grant.id}/${action}${query}`, {
        method: "POST",
        headers: { authorization: `Bearer ${grant.uploadKey}`, "content-type": sound ? "audio/wav" : "application/json" },
        body: sound ? body : JSON.stringify(body),
        signal,
      }).catch(() => null);
      signal?.throwIfAborted();
      if (res?.ok) return res.json();
      if (res?.status === 429) throw new CaptionsError("quota");
      if (res && (res.status === 403 || res.status === 501 || res.status === 404)) throw new CaptionsError("off");
      if (attempt >= TRIES || (res && res.status < 500)) throw new CaptionsError("failed");
      await sleep(800 * attempt);
    }
  };

  // Says it's being written, so another open page doesn't start as well.
  await call("lines", { lines: [], done: false });
  const mb = await import("mediabunny");
  const input = new mb.Input({
    source: typeof source === "string" ? new mb.UrlSource(source, { fetchFn: wholeFileFetch(8, "low") }) : new mb.BlobSource(source),
    formats: mb.ALL_FORMATS,
  });
  const lines: Line[][] = [];
  const heard = new Map<string, number>();
  const working = new Set<Promise<void>>();
  const stopped: { by: CaptionsError | null } = { by: null };
  let duration = 0;
  let read = 0;
  let written = 0; // seconds of sound whose lines are back
  let pieces = 0;
  const soFar = () => lines.filter(Boolean).flat();
  // Reading is quick next to writing them out.
  const progress = () => onProgress(duration ? Math.min(0.99, (0.2 * read + 0.8 * written) / duration) : 0);

  const send = async ({ start, audio }: { start: number; audio: Float32Array }) => {
    const n = pieces++;
    while (working.size >= AT_ONCE) await Promise.race(working);
    if (stopped.by) throw stopped.by;
    const work = call("part", wav(audio), `?live=1&start=${Math.round(start * 100) / 100}`)
      .then((answer: { segments?: Line[]; language?: string | null }) => {
        lines[n] = answer.segments ?? [];
        if (answer.language) heard.set(answer.language, (heard.get(answer.language) ?? 0) + lines[n].reduce((sum, l) => sum + l.text.length, 0));
        written = Math.max(written, 0) + audio.length / 16_000;
        progress();
      })
      .catch((err) => {
        // One piece that won't be written leaves a gap; running out of AI stops everything.
        if (err instanceof CaptionsError && err.kind === "failed") return;
        stopped.by ??= err instanceof CaptionsError ? err : new CaptionsError("failed");
      })
      .finally(() => working.delete(work));
    working.add(work);
  };

  let saving = Promise.resolve();
  const saver = setInterval(() => {
    saving = call("lines", { lines: soFar(), done: false }).catch(() => {});
  }, SO_FAR_MS);
  try {
    const track = await input.getPrimaryAudioTrack().catch(() => null);
    if (track && (await track.canDecode())) {
      duration = await input.computeDuration();
      let cutter: SpeechCutter | null = null;
      let down: ReturnType<typeof resampler> | null = null;
      for await (const sample of new mb.AudioSampleSink(track).samples()) {
        signal?.throwIfAborted();
        if (stopped.by) throw stopped.by;
        cutter ??= new SpeechCutter(Math.max(0, sample.timestamp));
        down ??= resampler(sample.sampleRate);
        const frames = sample.numberOfFrames;
        const channels = sample.numberOfChannels;
        const mono = new Float32Array(frames);
        const one = new Float32Array(frames);
        for (let c = 0; c < channels; c++) {
          sample.copyTo(one, { planeIndex: c, format: "f32-planar" });
          for (let i = 0; i < frames; i++) mono[i] += one[i] / channels;
        }
        read = Math.max(read, sample.timestamp + sample.duration);
        sample.close();
        for (const piece of cutter.push(down(mono))) await send(piece);
        progress();
      }
      const last = cutter?.end();
      if (last) await send(last);
      await Promise.all(working);
    }
    if (stopped.by && !soFar().length) throw stopped.by;
    if (pieces && !soFar().length && !lines.some(Boolean)) throw new CaptionsError("failed");
    clearInterval(saver);
    await saving;
    const language = [...heard].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    await call("lines", {
      lines: soFar(),
      done: true,
      language,
      durationSec: duration || null,
      title: isAutoTitle(title) ? null : title,
      placeholder: title && isAutoTitle(title) ? title : null,
      quota: stopped.by?.kind === "quota",
    });
    onProgress(1);
  } finally {
    clearInterval(saver);
    input.dispose();
  }
}

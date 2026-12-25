// The sound of a Studio recording, driven by messages: which sounds it has, the levels for the
// timeline's sound row, and the sound itself while the video plays, a moment ahead of what's
// heard. Runs in a worker (sound.worker.ts), so a busy page never holds the sound up, or on the
// page where there's no worker.

import type { AudioSampleSink } from "mediabunny";
import { readLevels } from "@/lib/sound-levels";

export type Heard = { voice: boolean; sound: boolean };
export type Name = keyof Heard;
export type SoundRequest =
  | { type: "open"; file: Blob; names: string[] }
  | { type: "levels"; duration: number; buckets: number }
  /** Plays from `from` seconds on. Every start has its own number, so late pieces can be told apart. */
  | { type: "play"; turn: number; from: number }
  /** A piece was used up: there's room for another. */
  | { type: "more"; turn: number; name: Name }
  | { type: "stop" };
export type SoundReply =
  | { type: "has"; has: Heard }
  | { type: "levels"; rows: Float32Array[] }
  /** Some sound, `start` samples from the beginning of the recording. */
  | { type: "piece"; turn: number; name: Name; start: number; rate: number; channels: Float32Array[] };

type Track = { name: Name; sink: AudioSampleSink; first: number };
/** One start: whether it's still on, and how many more pieces may be sent ahead. */
type Turn = { on: boolean; room: Record<Name, number>; wake: (() => void)[] };

const PIECES = 5; // how many pieces are kept ready
const PIECE = 0.4; // seconds in a piece (the first one is shorter, to start quickly)
const FIRST_PIECE = 0.1;

/** Which track is which: "voice" and "sound" by name, or the voice first (older recordings). */
export const trackName = (names: string[], i: number): Name => (names[i] === "sound" ? "sound" : names[i] === "voice" ? "voice" : i === 0 ? "voice" : "sound");

export function soundJobs(reply: (message: SoundReply, transfer?: Transferable[]) => void) {
  let tracks: Promise<Track[]> = Promise.resolve([]);
  let file: Blob | null = null;
  let turn: Turn = { on: false, room: { voice: 0, sound: 0 }, wake: [] };
  let number = 0;

  async function open(m: Extract<SoundRequest, { type: "open" }>): Promise<Track[]> {
    const mb = await import("mediabunny");
    const input = new mb.Input({ source: new mb.BlobSource(m.file), formats: mb.ALL_FORMATS });
    const out: Track[] = [];
    for (const [i, track] of (await input.getAudioTracks()).entries()) {
      if (await track.canDecode()) out.push({ name: trackName(m.names, i), sink: new mb.AudioSampleSink(track), first: await track.getFirstTimestamp() });
    }
    return out;
  }

  /** One track from `from` on, joined into pieces, as long as this turn is on. */
  async function feed({ name, sink, first }: Track, mine: Turn, id: number, from: number) {
    let parts: { start: number; channels: Float32Array[] }[] = [];
    let rate = 48_000;
    let long = FIRST_PIECE;
    const send = async () => {
      const start = parts[0].start;
      const last = parts[parts.length - 1];
      const length = last.start + last.channels[0].length - start;
      const count = Math.max(...parts.map((p) => p.channels.length));
      const channels = Array.from({ length: count }, (_, c) => {
        const whole = new Float32Array(length);
        for (const p of parts) whole.set(p.channels[Math.min(c, p.channels.length - 1)], p.start - start);
        return whole;
      });
      parts = [];
      long = PIECE;
      while (mine.on && mine.room[name] <= 0) await new Promise<void>((resolve) => mine.wake.push(resolve));
      if (!mine.on) return;
      mine.room[name]--;
      reply({ type: "piece", turn: id, name, start, rate, channels }, channels.map((c) => c.buffer));
    };
    for await (const sample of sink.samples(first + from)) {
      if (mine.on) {
        rate = sample.sampleRate;
        const start = Math.max(0, Math.round((sample.timestamp - first) * rate));
        const channels = Array.from({ length: sample.numberOfChannels }, (_, planeIndex) => {
          const data = new Float32Array(sample.numberOfFrames);
          sample.copyTo(data, { planeIndex, format: "f32-planar" });
          return data;
        });
        // (Never backwards: a piece is laid out from its first part.)
        if (!parts.length || start >= parts[0].start) parts.push({ start, channels });
      }
      sample.close();
      if (!mine.on) return;
      const now = parts[parts.length - 1];
      if (now && now.start + now.channels[0].length - parts[0].start >= long * rate) await send();
      if (!mine.on) return;
    }
    if (parts.length) await send();
  }

  const stop = () => {
    turn.on = false;
    turn.wake.forEach((fn) => fn());
  };

  return (m: SoundRequest) => {
    if (m.type === "open") {
      file = m.file;
      tracks = open(m).catch((err) => {
        console.warn("Could not read the sound", err);
        return [];
      });
      void tracks.then((all) => reply({ type: "has", has: { voice: all.some((t) => t.name === "voice"), sound: all.some((t) => t.name === "sound") } }));
    } else if (m.type === "levels" && file) {
      // The levels can wait: they're read lightly, and more so while the video plays.
      const rest = (worked: number) => new Promise<void>((resolve) => setTimeout(resolve, worked * (turn.on ? 5 : 1)));
      readLevels({ source: { file }, all: true, duration: m.duration, buckets: m.buckets }, new AbortController().signal, (rows) => reply({ type: "levels", rows }, rows.map((r) => r.buffer)), rest).catch((err) =>
        console.warn("Could not read the sound levels", err),
      );
    } else if (m.type === "play") {
      stop();
      const mine: Turn = { on: true, room: { voice: PIECES, sound: PIECES }, wake: [] };
      turn = mine;
      number = m.turn;
      void tracks.then((all) => all.forEach((track) => feed(track, mine, m.turn, m.from).catch((err) => mine.on && console.warn("The sound stopped", err))));
    } else if (m.type === "more") {
      if (m.turn !== number) return;
      turn.room[m.name]++;
      const wake = turn.wake;
      turn.wake = [];
      wake.forEach((fn) => fn());
    } else if (m.type === "stop") stop();
  };
}

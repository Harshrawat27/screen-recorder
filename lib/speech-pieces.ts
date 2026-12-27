// A video's sound, in pieces of speech for captions (lib/write-captions.ts): 16 kHz mono, cut in a
// pause so no word is split. The same idea as the extension's lib/speech.js, with longer pieces:
// here the whole sound is there already, and Whisper reads up to 30 seconds at a time.

export const SPEECH_RATE = 16_000;
const STEP = SPEECH_RATE / 10; // the sound is measured in steps of 100 ms
const SOONEST = 200; // steps: from 20 seconds on, the next pause ends the piece
const LATEST = 285; // no pause by 28.5 seconds: cut at the quietest moment of the last 6
const LOOK_BACK = 60;
const SILENT = 0.006; // a piece whose loudest moment is below this has no speech

export type Piece = { start: number; audio: Float32Array };

export class SpeechCutter {
  private buffer = new Float32Array(SPEECH_RATE * 31);
  private length = 0;
  private levels: number[] = [];
  private recent: number[] = [];
  private done = 0;

  /** `start`: where in the video the sound begins. */
  constructor(private start = 0) {}

  /** Quiet for this recording: some hiss or a fan never goes away. */
  private quiet() {
    if (!this.recent.length) return 0.008;
    const floor = [...this.recent].sort((a, b) => a - b)[Math.floor(this.recent.length / 10)];
    return Math.min(0.03, Math.max(0.008, floor * 2.2));
  }

  push(samples: Float32Array): Piece[] {
    const ready: Piece[] = [];
    for (let at = 0; at < samples.length; ) {
      const take = Math.min(samples.length - at, STEP - (this.length % STEP));
      this.buffer.set(samples.subarray(at, at + take), this.length);
      this.length += take;
      at += take;
      if (this.length % STEP) continue;
      this.measure(this.length - STEP, this.length);
      const cut = this.place();
      if (!cut) continue;
      const piece = this.cut(cut * STEP);
      if (piece) ready.push(piece);
    }
    return ready;
  }

  end(): Piece | null {
    const tail = this.length % STEP;
    if (tail) this.measure(this.length - tail, this.length);
    return this.length > SPEECH_RATE / 5 ? this.cut(this.length) : null;
  }

  private measure(from: number, to: number) {
    let sum = 0;
    for (let i = from; i < to; i++) sum += this.buffer[i] * this.buffer[i];
    const level = Math.sqrt(sum / (to - from));
    this.levels.push(level);
    this.recent.push(level);
    if (this.recent.length > 300) this.recent.shift();
  }

  /** The step to cut at, or 0. */
  private place() {
    const steps = this.levels.length;
    if (steps < SOONEST) return 0;
    const quiet = this.quiet();
    if (this.levels.slice(-3).every((level) => level < quiet)) return steps - 1;
    if (steps < LATEST) return 0;
    let best = steps;
    let least = Infinity;
    for (let i = steps - LOOK_BACK; i < steps - 1; i++) {
      const level = this.levels[i] + this.levels[i + 1];
      if (level < least) {
        least = level;
        best = i + 1;
      }
    }
    return best;
  }

  private cut(samples: number): Piece | null {
    const steps = Math.ceil(samples / STEP);
    const loudest = Math.max(0, ...this.levels.slice(0, steps));
    const piece = { start: this.start + this.done / SPEECH_RATE, audio: this.buffer.slice(0, samples) };
    this.buffer.copyWithin(0, samples, this.length);
    this.length -= samples;
    this.done += samples;
    this.levels = this.levels.slice(Math.round(samples / STEP));
    return loudest < SILENT ? null : piece;
  }
}

/** Turns sound of any rate into 16 kHz: each new sample is the average of the ones it replaces. */
export function resampler(rate: number) {
  const step = rate / SPEECH_RATE;
  if (step <= 1) {
    // Rarely, sound that's slower than 16 kHz: straight lines between its samples.
    let last = 0;
    let at = 0;
    return (block: Float32Array) => {
      const out: number[] = [];
      for (; at < block.length; at += step) {
        const i = Math.floor(at);
        const before = i ? block[i - 1] : last;
        out.push(before + (block[i] - before) * (at - i));
      }
      at -= block.length;
      last = block.at(-1) ?? last;
      return Float32Array.from(out);
    };
  }
  let sum = 0;
  let count = 0;
  let phase = 0;
  return (block: Float32Array) => {
    const out = new Float32Array(Math.ceil(block.length / step) + 1);
    let n = 0;
    for (let i = 0; i < block.length; i++) {
      sum += block[i];
      count++;
      phase++;
      if (phase < step) continue;
      phase -= step;
      out[n++] = sum / count;
      sum = 0;
      count = 0;
    }
    return out.subarray(0, n);
  };
}

/** 16-bit PCM WAV. */
export function wav(audio: Float32Array): Uint8Array<ArrayBuffer> {
  const bytes = new ArrayBuffer(44 + audio.length * 2);
  const view = new DataView(bytes);
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + audio.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SPEECH_RATE, true);
  view.setUint32(28, SPEECH_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, audio.length * 2, true);
  for (let i = 0; i < audio.length; i++) view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, audio[i])) * 0x7fff, true);
  return new Uint8Array(bytes);
}

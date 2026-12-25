// Plays a Studio recording's sound along with the preview. A worker decodes it as it's needed, a
// moment ahead of what's heard, so it's there from the first second however long the recording
// is, and a long one doesn't fill the memory. The same worker reads the levels for the timeline.

import type { Heard, Name, SoundReply, SoundRequest } from "@/lib/studio/sound-job";

const RATE = 48_000; // what Opus always decodes to
const START = 0.05; // time to get the first sound ready, in seconds

export class SoundPlayer {
  /** Which sounds the recording has. */
  readonly has: Promise<Heard>;
  private readonly file: Blob | null;
  private readonly names: string[];
  private send: ((m: SoundRequest) => void) | null = null;
  private end: (() => void) | null = null;
  private told: (has: Heard) => void = () => {};
  private any = false;
  private showLevels: ((rows: Float32Array[]) => void) | null = null;
  private wantLevels: Extract<SoundRequest, { type: "levels" }> | null = null;

  private ctx: AudioContext | null = null;
  private gains: Partial<Record<Name, GainNode>> = {};
  private heard: Heard = { voice: true, sound: true };
  private nodes = new Set<AudioBufferSourceNode>();
  /** Counts starts and stops, so sound for a start that's over is left out. */
  private turn = 0;
  /** The moment of the recording that comes out at `clock` (the audio clock), while playing. */
  private from = 0;
  private clock: number | null = null;

  constructor(file: Blob | null, names: string[]) {
    this.file = file;
    this.names = names;
    this.has = new Promise((resolve) => (this.told = resolve));
    if (file) this.open();
    else this.told({ voice: false, sound: false });
  }

  private open() {
    try {
      const worker = new Worker(new URL("./sound.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<SoundReply>) => this.receive(event.data);
      worker.onerror = () => {
        // It couldn't start (or broke): do the same work here.
        worker.terminate();
        this.openOnPage();
      };
      this.send = (m) => worker.postMessage(m);
      this.end = () => worker.terminate();
      this.send({ type: "open", file: this.file!, names: this.names });
    } catch {
      this.openOnPage();
    }
  }

  private openOnPage() {
    let on = true;
    const jobs = import("@/lib/studio/sound-job").then(({ soundJobs }) => soundJobs((m) => on && this.receive(m)));
    this.send = (m) => void jobs.then((receive) => receive(m));
    this.end = () => {
      this.send?.({ type: "stop" });
      on = false;
    };
    this.send({ type: "open", file: this.file!, names: this.names });
    if (this.wantLevels) this.send(this.wantLevels);
  }

  private readonly receive = (m: SoundReply) => {
    if (m.type === "has") {
      this.any = m.has.voice || m.has.sound;
      this.told(m.has);
    } else if (m.type === "levels") this.showLevels?.(m.rows);
    else this.schedule(m);
  };

  /** Reads the levels for the timeline (see readLevels) and reports them as they get better. */
  levels(duration: number, buckets: number, show: (rows: Float32Array[]) => void) {
    this.showLevels = show;
    this.wantLevels = { type: "levels", duration, buckets };
    this.send?.(this.wantLevels);
  }

  /** Browsers only let sound start from a click: call this in it. */
  wake() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ sampleRate: RATE });
      for (const name of ["voice", "sound"] as const) {
        const gain = this.ctx.createGain();
        gain.gain.value = this.heard[name] ? 1 : 0;
        gain.connect(this.ctx.destination);
        this.gains[name] = gain;
      }
    }
    this.ctx.resume().catch(() => {});
  }

  /** Turns the voice or the tab sound on or off, also while playing. */
  setHeard(heard: Heard) {
    this.heard = heard;
    for (const name of ["voice", "sound"] as const) {
      if (this.ctx) this.gains[name]?.gain.setTargetAtTime(heard[name] ? 1 : 0, this.ctx.currentTime, 0.01);
    }
  }

  /** Plays along with a picture that's at `at` seconds right now. */
  play(at: number) {
    this.stop();
    this.wake();
    const ctx = this.ctx!;
    const turn = this.turn;
    const asked = performance.now();
    void ctx.resume().then(() => {
      if (turn !== this.turn) return;
      // Sound takes a moment to get out (longer over Bluetooth): start that much further on.
      this.clock = ctx.currentTime + START;
      this.from = at + (performance.now() - asked) / 1000 + START + this.delay();
      this.send?.({ type: "play", turn, from: this.from });
    });
  }

  private schedule({ turn, name, start, rate, channels }: Extract<SoundReply, { type: "piece" }>) {
    const { ctx } = this;
    if (turn !== this.turn || !ctx || this.clock === null) return;
    const more = () => turn === this.turn && this.send?.({ type: "more", turn, name });
    const buffer = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: rate });
    channels.forEach((data, c) => buffer.copyToChannel(data as Float32Array<ArrayBuffer>, c));
    const when = this.clock + start / rate - this.from;
    // What should have been heard already is left out.
    const missed = Math.max(0, ctx.currentTime + 0.005 - when);
    if (missed >= buffer.duration) {
      more();
      return;
    }
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(this.gains[name]!);
    node.onended = () => {
      this.nodes.delete(node);
      more();
    };
    node.start(when + missed, missed);
    this.nodes.add(node);
  }

  stop() {
    this.turn++;
    if (this.clock !== null) this.send?.({ type: "stop" });
    this.clock = null;
    for (const node of this.nodes) {
      node.onended = null;
      try {
        node.stop();
      } catch {}
    }
    this.nodes.clear();
  }

  /** The moment of the recording being heard now, in seconds; null while nothing plays. */
  now(): number | null {
    if (!this.ctx || this.clock === null || !this.any) return null;
    return this.from + this.ctx.currentTime - this.clock - this.delay();
  }

  close() {
    this.stop();
    this.end?.();
    this.send = null;
    this.showLevels = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private delay() {
    const s = this.ctx?.outputLatency;
    return s && Number.isFinite(s) ? Math.min(0.5, s) : 0;
  }
}

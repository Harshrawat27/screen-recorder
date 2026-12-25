// Finding the recorded cursor in a long recording takes a while (every frame where the mouse
// moved is looked at), so it happens in a worker, and playing always comes first: while the video
// plays the search only does a little at a time, just ahead of the playhead, and it waits as soon
// as frames come late. It goes on at full speed when the video is paused, and before exporting.

import type { Pace, Spots } from "@/lib/studio/calibrate";
import type { CursorReply, CursorRequest } from "@/lib/studio/cursor-job";
import type { CursorFixes, Input, StudioRecording } from "@/lib/studio/project";

const LATE_MS = 28; // a frame that took longer than this came late
const TOO_LATE = 3; // this many late frames in a second: the computer needs all it has to play
const SETTLE_MS = 700; // the first moments of playing are never even: they don't count
const AGAIN_MS = 5000; // then it waits this long and tries once more; after that, until paused
const TELL_MS = 250; // how often the search hears where the playhead is
const REST_MS = 600; // it waits this long after the playhead was dragged
const STUCK_MS = 20_000; // nothing heard for this long at full speed: it won't come any more

type Watch = { spots: (spots: Spots, share: number) => void; lag: (seconds: number) => void };
type Asked = { request: Extract<CursorRequest, { id: number }>; reply: (m: CursorReply) => void };

export class CursorFinder {
  /** Where the cursor was really seen. Filled in while the search goes on. */
  readonly fixes: CursorFixes = new Map();
  /** How late the notes are, in seconds, once it's known. */
  lag: number | null = null;
  private readonly recording: StudioRecording;
  private send: ((m: CursorRequest) => void) | null = null;
  private close: (() => void) | null = null;
  private onPage = false;
  private readonly asked = new Map<number, Asked>();
  private nextId = 1;
  private tracking: { id: number; done: Promise<void> } | null = null;

  private at = 0;
  private playing = false;
  private exporting = false;
  private startedAt = 0;
  private tooMuch = 0; // how often frames came late because of it
  private waitUntil = 0;
  private restUntil = 0;
  private restTimer = 0;
  private lastFrame = 0;
  private late: number[] = [];
  private heardAt = 0;
  private toldAt = 0;
  private told: Pace = "full";

  constructor(recording: StudioRecording) {
    this.recording = recording;
  }

  /** How far the notes are from the cursor in the picture (see findCursorOffset). */
  offset(input: Input): Promise<{ x: number; y: number } | null> {
    return new Promise((resolve) => {
      const id = this.nextId++;
      const timer = window.setTimeout(() => this.drop(id), STUCK_MS);
      this.ask({ type: "offset", id, ...this.job(input) }, (m) => {
        clearTimeout(timer);
        resolve(m.type === "offset" ? m.offset : null);
      });
    });
  }

  /** Follows the cursor through the whole recording. Resolves when it's done, or was called off. */
  track(input: Input, watch: Watch): Promise<void> {
    this.stopTracking();
    this.fixes.clear();
    this.lag = null;
    const id = this.nextId++;
    const done = new Promise<void>((resolve) => {
      this.ask({ type: "track", id, ...this.job(input) }, (m) => {
        if (m.type === "spots") {
          const { frames, x, y, s } = m.spots;
          for (let i = 0; i < frames.length; i++) this.fixes.set(frames[i], { x: x[i], y: y[i], s: s[i] });
          watch.spots(m.spots, m.share);
        } else if (m.type === "lag") {
          this.lag = m.seconds;
          watch.lag(m.seconds);
        } else resolve();
      });
    });
    this.tracking = { id, done };
    return done;
  }

  stopTracking() {
    if (!this.tracking) return;
    this.send?.({ type: "stop", id: this.tracking.id });
    this.drop(this.tracking.id);
    this.tracking = null;
  }

  /** Before exporting: everything there is to find, as fast as it can. */
  async all(signal: AbortSignal): Promise<CursorFixes> {
    this.exporting = true;
    this.heardAt = performance.now();
    this.tell();
    let timer = 0;
    const givenUp = new Promise<void>((resolve) => {
      signal.addEventListener("abort", () => resolve(), { once: true });
      // Better the cursor from the notes in places than an export that never starts.
      timer = window.setInterval(() => performance.now() - this.heardAt > STUCK_MS && resolve(), 1000);
    });
    await Promise.race([this.tracking?.done, givenUp]);
    clearInterval(timer);
    this.exporting = false;
    this.tell();
    return this.fixes;
  }

  /** The video started playing, or stopped. */
  setPlaying(on: boolean, at: number) {
    this.playing = on;
    this.at = at;
    this.startedAt = performance.now();
    this.lastFrame = 0;
    this.late = [];
    this.tell();
  }

  /** Called with every frame drawn while playing. */
  frame(now: number, at: number) {
    this.at = at;
    const took = this.lastFrame ? now - this.lastFrame : 0;
    this.lastFrame = now;
    if (this.told === "light" && took > LATE_MS && now - this.startedAt > SETTLE_MS) {
      this.late = [...this.late.filter((t) => now - t < 1000), now];
      if (this.late.length >= TOO_LATE) {
        this.late = [];
        this.waitUntil = ++this.tooMuch > 1 ? Infinity : now + AGAIN_MS;
      }
    }
    if (now - this.toldAt > TELL_MS || this.pace() !== this.told) this.tell();
  }

  /** The playhead was moved by hand: finding that picture comes first. */
  moved(at: number) {
    this.at = at;
    this.restUntil = performance.now() + REST_MS;
    clearTimeout(this.restTimer);
    this.restTimer = window.setTimeout(() => this.tell(), REST_MS + 20);
    if (this.told !== "hold") this.tell();
  }

  /** Stops everything. (It starts again if it's asked for something.) */
  stop() {
    clearTimeout(this.restTimer);
    this.close?.();
    this.send = null;
    this.close = null;
    for (const id of [...this.asked.keys()]) this.drop(id);
    this.tracking = null;
  }

  private job(input: Input) {
    const { durationSec, width, height } = this.recording.project;
    return { file: this.recording.files.screen, project: { durationSec, width, height }, input };
  }

  private pace(): Pace {
    if (this.exporting) return "full";
    if (performance.now() < this.restUntil) return "hold";
    if (this.playing) return performance.now() < this.waitUntil || this.onPage ? "hold" : "light";
    return "full";
  }

  private tell() {
    if (!this.send) return;
    this.told = this.pace();
    this.toldAt = performance.now();
    // While playing it works a second ahead, so what it finds is there in time.
    this.send({ type: "pace", pace: this.told, at: this.at + (this.told === "light" ? 1 : 0) });
  }

  private ask(request: Asked["request"], reply: Asked["reply"]) {
    this.asked.set(request.id, { request, reply });
    if (!this.send) this.open();
    this.tell();
    this.send?.(request);
  }

  /** Forgets a question; whoever waits for its answer is told there won't be one. */
  private drop(id: number) {
    const asked = this.asked.get(id);
    this.asked.delete(id);
    asked?.reply({ type: "failed", id, error: "stopped" });
  }

  private readonly receive = (m: CursorReply) => {
    const asked = this.asked.get(m.id);
    if (!asked) return;
    this.heardAt = performance.now();
    if (m.type === "offset" || m.type === "done" || m.type === "failed") this.asked.delete(m.id);
    if (m.type === "failed") console.warn("Could not find the cursor", m.error);
    asked.reply(m);
  };

  private open() {
    try {
      const worker = new Worker(new URL("./cursor.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<CursorReply>) => this.receive(event.data);
      worker.onerror = () => {
        // It couldn't start (or broke): do the same work here, only while nothing plays.
        worker.terminate();
        this.openOnPage();
        this.tell();
        for (const { request } of this.asked.values()) this.send?.(request);
      };
      this.send = (m) => worker.postMessage(m);
      this.close = () => worker.terminate();
    } catch {
      this.openOnPage();
    }
  }

  private openOnPage() {
    this.onPage = true;
    let open = true;
    const jobs = import("@/lib/studio/cursor-job").then(({ cursorJobs }) => cursorJobs((m) => open && this.receive(m)));
    this.send = (m) => void jobs.then((receive) => receive(m));
    this.close = () => {
      open = false;
      for (const id of this.asked.keys()) void jobs.then((receive) => receive({ type: "stop", id }));
    };
  }
}

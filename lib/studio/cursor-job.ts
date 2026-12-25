// The work of finding the recorded cursor (lib/studio/calibrate.ts), driven by messages, so the
// same code runs in a worker (cursor.worker.ts) or, where there's no worker, on the page.

import { type Pace, type Spots, findCursorOffset, trackCursor } from "@/lib/studio/calibrate";
import type { Input, StudioProject } from "@/lib/studio/project";

type Job = { id: number; file: Blob; project: Pick<StudioProject, "durationSec" | "width" | "height">; input: Input };
export type CursorRequest =
  | ({ type: "offset" } & Job)
  | ({ type: "track" } & Job)
  | { type: "pace"; pace: Pace; at: number }
  /** Ends the job with this number. */
  | { type: "stop"; id: number };
export type CursorReply =
  | { type: "offset"; id: number; offset: { x: number; y: number } | null }
  | { type: "spots"; id: number; spots: Spots; share: number }
  | { type: "lag"; id: number; seconds: number }
  | { type: "done"; id: number }
  | { type: "failed"; id: number; error: string };

export function cursorJobs(reply: (message: CursorReply, transfer?: Transferable[]) => void) {
  const running = new Map<number, AbortController>();
  let pace: Pace = "full";
  let at = 0;
  let wake: (() => void)[] = [];
  const awaken = () => {
    const all = wake;
    wake = [];
    all.forEach((fn) => fn());
  };

  async function run(m: Extract<CursorRequest, { type: "offset" | "track" }>) {
    const stop = new AbortController();
    running.set(m.id, stop);
    try {
      if (m.type === "offset") {
        reply({ type: "offset", id: m.id, offset: await findCursorOffset(m.file, m.input, stop.signal) });
      } else {
        await trackCursor(
          m.file,
          m.project,
          m.input,
          { signal: stop.signal, pace: () => pace, at: () => at, changed: () => new Promise((resolve) => wake.push(resolve)) },
          {
            spots: (spots, share) => reply({ type: "spots", id: m.id, spots, share }, [spots.frames.buffer, spots.x.buffer, spots.y.buffer, spots.s.buffer]),
            lag: (seconds) => reply({ type: "lag", id: m.id, seconds }),
          },
        );
        reply({ type: "done", id: m.id });
      }
    } catch (err) {
      reply({ type: "failed", id: m.id, error: (err as Error).message });
    } finally {
      running.delete(m.id);
    }
  }

  return (m: CursorRequest) => {
    if (m.type === "pace") {
      const changed = m.pace !== pace;
      pace = m.pace;
      at = m.at;
      if (changed) awaken();
    } else if (m.type === "stop") {
      running.get(m.id)?.abort();
      awaken();
    } else void run(m);
  };
}

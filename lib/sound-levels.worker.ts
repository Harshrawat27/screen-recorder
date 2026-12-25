// Reads the sound levels away from the page's own thread (see lib/waveform.ts).

import { type LevelsRequest, readLevels } from "@/lib/sound-levels";

export type LevelsReply = { rows: Float32Array[] } | { done: true } | { error: string };

const port = self as unknown as { postMessage: (message: LevelsReply, transfer?: Transferable[]) => void };
self.addEventListener("message", (event: MessageEvent<LevelsRequest>) => {
  // Stopping is ending the whole worker, so nothing ever aborts in here.
  readLevels(event.data, new AbortController().signal, (rows) => port.postMessage({ rows }, rows.map((r) => r.buffer)))
    .then(() => port.postMessage({ done: true }))
    .catch((err: Error) => port.postMessage({ error: err.message }));
});

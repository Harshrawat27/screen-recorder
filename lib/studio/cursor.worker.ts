// Finds the recorded cursor away from the page's own thread (see lib/studio/cursor-finder.ts).

import { type CursorReply, type CursorRequest, cursorJobs } from "@/lib/studio/cursor-job";

const port = self as unknown as { postMessage: (message: CursorReply, transfer?: Transferable[]) => void };
const receive = cursorJobs((message, transfer) => port.postMessage(message, transfer));
self.addEventListener("message", (event: MessageEvent<CursorRequest>) => receive(event.data));

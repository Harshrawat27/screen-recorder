// The sound of a Studio recording, away from the page's own thread (see lib/studio/sound-player.ts).

import { type SoundReply, type SoundRequest, soundJobs } from "@/lib/studio/sound-job";

const port = self as unknown as { postMessage: (message: SoundReply, transfer?: Transferable[]) => void };
const receive = soundJobs((message, transfer) => port.postMessage(message, transfer));
self.addEventListener("message", (event: MessageEvent<SoundRequest>) => receive(event.data));

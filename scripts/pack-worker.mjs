// Puts worker/video-worker.mjs into the site as text (lib/video-worker.generated.ts, not in git), because
// the site can't read files where it runs on Cloudflare. Runs before every `npm run dev` and `npm run build`.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const source = readFileSync(new URL("worker/video-worker.mjs", root), "utf8");
writeFileSync(
  new URL("lib/video-worker.generated.ts", root),
  `// Made by scripts/pack-worker.mjs from worker/video-worker.mjs. Change that file, not this one.\nexport const VIDEO_WORKER = ${JSON.stringify(source)};\n`,
);

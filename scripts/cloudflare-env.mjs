// Which site a command is about, and its keys: the test one uses .env.local, the live one .env.live
// (`npx vercel env pull .env.live --environment=production`). Neither is in git. Values are never printed.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

export const env = process.argv[2] === "test" ? "test" : "";
export const file = env ? ".env.local" : ".env.live";

export function stop(message) {
  console.error(message);
  process.exit(1);
}

const at = fileURLToPath(new URL(`../${file}`, import.meta.url));
if (!existsSync(at)) stop(`There's no ${file} here.`);
export const values = parseEnv(readFileSync(at, "utf8"));

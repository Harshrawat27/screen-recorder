// Makes the smaller copies of our own pictures that <Image> asks for (lib/image-loader.ts), once, at build
// time, so nobody has to pay or wait for resizing on every visit. They go to public/_img, which isn't in git.
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { IMAGE_FOLDERS, IMAGE_FILES, IMAGE_WIDTHS } from "../lib/image-sizes.mjs";

const pub = fileURLToPath(new URL("../public", import.meta.url));
const files = [...IMAGE_FILES, ...IMAGE_FOLDERS.flatMap((dir) => readdirSync(path.join(pub, dir)).map((name) => `${dir}/${name}`))].filter((file) => /\.(png|jpe?g|webp)$/i.test(file));

let made = 0;
const jobs = [];
for (const file of files) {
  const from = path.join(pub, file);
  const changed = statSync(from).mtimeMs;
  for (const width of IMAGE_WIDTHS) {
    const to = path.join(pub, "_img", `${file}.${width}.webp`);
    if (existsSync(to) && statSync(to).mtimeMs >= changed) continue;
    mkdirSync(path.dirname(to), { recursive: true });
    jobs.push(() => sharp(from).resize({ width, withoutEnlargement: true }).webp({ quality: 78, effort: 5 }).toFile(to).then(() => made++));
  }
}
await Promise.all(Array.from({ length: 6 }, async () => { for (let job; (job = jobs.pop()); ) await job(); }));
console.log(`Pictures: ${files.length} in ${IMAGE_WIDTHS.length} sizes (${made} new)`);

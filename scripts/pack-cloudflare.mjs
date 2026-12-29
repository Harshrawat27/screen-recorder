// Runs after `opennextjs-cloudflare build` and gets the two Workers ready (cloudflare/*.jsonc):
//
//   .open-next/front/assets   every public file, and the finished pages under /_pages
//   .open-next/front/pages.mjs  which addresses those are
//   .open-next/app-assets     the finished pages in the form Next.js keeps them, for links inside the site
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.join(root, ".open-next");
const built = path.join(root, ".next/server/app");
const front = path.join(out, "front");
const assets = path.join(front, "assets");
const buildId = readFileSync(path.join(root, ".next/BUILD_ID"), "utf8").trim();

// OpenNext copies .env files, keys and all, into the Worker. On Cloudflare they're set as secrets
// (README.md), so nothing from this computer may go along: only the names every visitor sees anyway.
const envFile = path.join(out, "cloudflare/next-env.mjs");
const vars = await import(envFile);
const isPublic = ([name]) => name.startsWith("NEXT_PUBLIC_");
writeFileSync(envFile, ["production", "development", "test"].map((mode) => `export const ${mode} = ${JSON.stringify(Object.fromEntries(Object.entries(vars[mode] ?? {}).filter(isPublic)))};`).join("\n") + "\n");

rmSync(front, { recursive: true, force: true });
cpSync(path.join(out, "assets"), assets, { recursive: true });

const { routes } = JSON.parse(readFileSync(path.join(root, ".next/prerender-manifest.json"), "utf8"));
const pages = [];
for (const [route, info] of Object.entries(routes)) {
  if (route.startsWith("/_") || info.initialRevalidateSeconds !== false || (info.initialStatus ?? 200) !== 200) continue;
  const html = path.join(built, `${route}.html`);
  const body = path.join(built, `${route}.body`);
  const [from, to] = existsSync(html) ? [html, path.join(assets, "_pages", `${route}.html`)] : [body, path.join(assets, route)];
  if (!existsSync(from)) continue;
  mkdirSync(path.dirname(to), { recursive: true });
  cpSync(from, to);
  if (from === html) pages.push(route);
}
writeFileSync(path.join(front, "pages.mjs"), `export const PAGES = new Set(${JSON.stringify(pages)});\n`);

const forever = "public, max-age=31536000, immutable";
writeFileSync(
  path.join(assets, "_headers"),
  `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: geolocation=(), usb=()\n/_next/static/*\n  Cache-Control: ${forever}\n/_img/*\n  Cache-Control: public, max-age=2592000\n`,
);

const appAssets = path.join(out, "app-assets");
rmSync(appAssets, { recursive: true, force: true });
mkdirSync(path.join(appAssets, "cdn-cgi"), { recursive: true });
cpSync(path.join(out, "cache"), path.join(appAssets, "cdn-cgi/_next_cache"), { recursive: true });

const count = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length;
console.log(`Build ${buildId}: ${pages.length} finished pages, ${count(assets)} files`);

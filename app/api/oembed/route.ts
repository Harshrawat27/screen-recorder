import { NextResponse } from "next/server";
import { MEDIA_URL } from "@/lib/config";
import { getWorkspaceBySpace } from "@/lib/db";
import { embedUrl } from "@/lib/embed";
import { site } from "@/lib/site";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";
import { isLocked } from "@/lib/watch";
import { watchRules } from "@/lib/watch-access";

// oEmbed (https://oembed.com): Notion, Medium, Ghost, WordPress and others ask this when someone
// pastes a Showthrough link, and show the player instead of a plain link. Share pages point here
// from their <head>. A video that not everyone may watch gives its player, which asks for the password
// or sends people to Showthrough, and nothing else: no title, no picture.

const LINK = /^\/(?:v|embed)\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\/([a-z0-9]{8,64})\/?$/;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  let path = "";
  try {
    const url = new URL(params.get("url") ?? "");
    if (url.hostname !== new URL(site.url).hostname && url.hostname !== new URL(site.url).hostname.replace(/^www\./, "")) throw new Error();
    path = url.pathname;
  } catch {
    return NextResponse.json({ error: "Not a Showthrough link" }, { status: 404 });
  }
  const match = LINK.exec(path);
  if (!match) return NextResponse.json({ error: "Not a Showthrough video" }, { status: 404 });
  const [, space, id] = match;
  if (!(await getWorkspaceBySpace(space).catch(() => null))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const locked = await watchRules(space, id).then(isLocked, () => true); // can't tell: say nothing about it
  const base = `${MEDIA_URL}/${space}/videos/${id}`;
  const meta = await (locked ? Promise.reject(new Error("locked")) : fetch(`${base}/meta.json`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(2500) }))
    .then((res) => (res.ok ? (res.json() as Promise<{ title?: string | null; thumbnail?: string | null; kind?: string | null; width?: number; height?: number }>) : null))
    .catch(() => null);
  const maxWidth = Number(params.get("maxwidth")) || 0;
  const width = maxWidth > 0 ? Math.min(maxWidth, 1280) : 1280;
  const height = Math.round((width * 9) / 16);
  const title = locked ? "Private video" : meta?.title || (isScreenshot(meta) ? "Screenshot" : "Screen recording");
  const cache = { "cache-control": locked ? "no-store" : "public, max-age=60", "access-control-allow-origin": "*" };
  if (isScreenshot(meta)) {
    // A screenshot: the picture itself, at its own size.
    const w = Number(meta?.width) || 1280;
    const h = Number(meta?.height) || 720;
    const scale = Math.min(1, width / w);
    return NextResponse.json(
      {
        version: "1.0",
        type: "photo",
        provider_name: site.name,
        provider_url: site.url,
        title,
        url: `${base}/${SHOT_FILE}`,
        width: Math.round(w * scale),
        height: Math.round(h * scale),
        thumbnail_url: `${base}/thumb.jpg`,
        thumbnail_width: 1280,
        thumbnail_height: 720,
      },
      { headers: cache },
    );
  }
  const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  return NextResponse.json(
    {
      version: "1.0",
      type: "video",
      provider_name: site.name,
      provider_url: site.url,
      title,
      width,
      height,
      ...(locked ? {} : { thumbnail_url: `${base}/${videoFileNames(meta?.thumbnail).thumb}`, thumbnail_width: 1280, thumbnail_height: 720 }),
      html: `<iframe src="${embedUrl(space, id)}" width="${width}" height="${height}" title="${esc(title)}" style="border:0;" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`,
    },
    { headers: cache },
  );
}

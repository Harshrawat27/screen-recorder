import { alternatives } from "@/lib/alternatives";
import { posts } from "@/lib/blog";
import { postsDe } from "@/lib/blog-de";
import { postsFr } from "@/lib/blog-fr";
import { guidePages, guidePath } from "@/lib/guide";
import { site } from "@/lib/site";

// /llms.txt: a short Markdown map of the site for AI tools (https://llmstxt.org).
// Built from the same lists as the sitemap, so new posts and comparison pages appear here
// automatically. Prices are never written here: the pricing page has them.

export const dynamic = "force-static";

const link = (title: string, path: string, note?: string) => `- [${title}](${site.url}${path})${note ? `: ${note}` : ""}`;

export function GET() {
  const body = [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `${site.name} is a screen recorder for Chrome (Mac, Windows, Linux and ChromeOS) and a Mac app (macOS 14 or later), built for freelancers, agencies and small teams. It has three modes:`,
    "",
    "- Instant mode: record your screen, camera and voice, and the share link is ready the moment you stop, like Loom.",
    "- Studio mode: polished demos with auto zoom on clicks and typing, a smooth bigger cursor, click rings and backgrounds, exported as MP4 up to 4K at 60 fps or as a share link.",
    "- Screenshot mode: capture and share screenshots.",
    "",
    "Key facts:",
    "",
    "- Free forever: unlimited recordings with no time limit. Free Studio exports carry a small Showthrough mark.",
    "- Paid is a single payment, not a subscription or per-seat price. It adds comments, reactions, view counts, notifications, folders, team members, the editor, and AI captions, titles, summaries, chapters and a searchable transcript, written by Cloudflare's AI in the user's own account.",
    "- Videos are stored in the user's own Cloudflare account, connected in one click, not on Showthrough's servers.",
    `- Contact: ${site.contactEmail}`,
    "",
    "## Product",
    "",
    link("Home", "/", "what Showthrough does"),
    link("Pricing", "/pricing", "free plan and the one-time paid plans"),
    link("Mac app", "/mac", "records any app with automatic zooms, a smooth cursor, backgrounds and a 3D MacBook mockup; paid once"),
    `- [Chrome extension](${site.chromeStoreUrl}): install from the Chrome Web Store`,
    link("About", "/about", "who makes Showthrough and why"),
    link("Roadmap", "/roadmap"),
    link("Support", "/support"),
    "",
    "## Setup guide",
    "",
    ...guidePages.map((p) => link(p.title, guidePath(p.slug), p.description)),
    "",
    "## Comparisons",
    "",
    link("All alternatives", "/alternatives", "Showthrough compared with other screen recorders"),
    ...alternatives.map((a) => link(`Showthrough vs ${a.name}`, `/alternatives/${a.slug}`, a.description)),
    "",
    "## Guides (English)",
    "",
    ...posts.map((p) => link(p.title, `/blog/${p.slug}`, p.description)),
    "",
    "## Guides (German)",
    "",
    ...postsDe.map((p) => link(p.title, `/de/blog/${p.slug}`)),
    "",
    "## Guides (French)",
    "",
    ...postsFr.map((p) => link(p.title, `/fr/blog/${p.slug}`)),
    "",
    "## Optional",
    "",
    link("Privacy policy", "/privacy"),
    link("Terms", "/terms"),
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

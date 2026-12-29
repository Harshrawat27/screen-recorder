// The first of the website's two Workers. This one runs in the Cloudflare location nearest the visitor:
//
//   scripts, styles, pictures   served by Cloudflare itself, before this runs (cloudflare/front.jsonc)
//   finished pages              blog, guides, legal: ready-made at build time, sent from here
//   /ingest                     analytics, passed on to PostHog through our own domain
//   everything else             the website itself (app.jsonc), which runs next to the database
//
// It's also the only one people can reach, so it's where who is asking gets written down for the site.
import { PAGES } from "../.open-next/front/pages.mjs";

const SITE = "www.showthrough.com";
const POSTHOG = "us.i.posthog.com";
const POSTHOG_ASSETS = "us-assets.i.posthog.com";

/** What next.config.ts adds to every page. Finished pages don't go through Next.js, so here again. */
const HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "geolocation=(), usb=()",
  "strict-transport-security": "max-age=63072000",
};

async function finishedPage(request, env, url) {
  // Next.js asks for the same address with this header when a page is opened by a link inside the site.
  if ((request.method !== "GET" && request.method !== "HEAD") || request.headers.has("rsc")) return null;
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : url.pathname;
  if (!PAGES.has(path)) return null;
  if (path !== url.pathname) return Response.redirect(`${url.origin}${path}${url.search}`, 308);
  const file = await env.ASSETS.fetch(new Request(`${url.origin}/_pages${path}.html`, { method: request.method, headers: request.headers }));
  if (file.status !== 200 && file.status !== 304) return null;
  const page = new Response(file.body, file);
  page.headers.set("content-type", "text/html; charset=utf-8");
  page.headers.set("cache-control", "public, max-age=0, must-revalidate");
  page.headers.set("vary", "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch");
  for (const [name, value] of Object.entries(HEADERS)) page.headers.set(name, value);
  return page;
}

function analytics(request, url, visitor) {
  const path = url.pathname.slice("/ingest".length);
  const host = path.startsWith("/static/") || path.startsWith("/array/") ? POSTHOG_ASSETS : POSTHOG;
  const headers = new Headers(request.headers);
  headers.delete("cookie"); // our sign-in is nobody else's business
  headers.set("host", host);
  headers.set("x-forwarded-for", visitor);
  return fetch(`https://${host}${path}${url.search}`, { method: request.method, headers, body: request.body, redirect: "manual" }).catch(() => new Response(null, { status: 502 }));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === "http:" && url.hostname.endsWith(".showthrough.com")) return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 308);
    if (url.hostname === "showthrough.com") return Response.redirect(`https://${SITE}${url.pathname}${url.search}`, 308);
    if (url.pathname.startsWith("/_pages/")) return new Response("Not found", { status: 404 });

    const visitor = request.headers.get("cf-connecting-ip") ?? "";
    if (url.pathname.startsWith("/ingest/")) return analytics(request, url, visitor);

    const page = await finishedPage(request, env, url);
    if (page) return page;

    // Always set here, so nobody can make these up.
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", url.host);
    headers.set("x-forwarded-proto", url.protocol.slice(0, -1));
    headers.set("x-forwarded-for", visitor);
    headers.set("x-real-ip", visitor);
    headers.set("x-visitor-country", request.cf?.country ?? "");
    headers.delete("x-vercel-ip-country");
    return env.APP.fetch(new Request(request, { headers }));
  },
};

/**
 * Where to go after signing in (or back to, after Cloudflare or a payment). Only paths on this site,
 * so a crafted link can't send people somewhere else ("//other.com" and "/\\other.com" are other
 * sites to a browser).
 */
export function safeNext(value: string | string[] | null | undefined, fallback = "/dashboard") {
  const next = Array.isArray(value) ? value[0] : value;
  return next && /^\/(?![/\\])[^\\\u0000-\u001f]*$/.test(next) && next.length <= 1000 ? next : fallback;
}

/** Sent along with a request for a sign-in code: where the link in the email should lead. */
export const NEXT_HEADER = "x-showthrough-next";

/**
 * In an address to come back to: what was pressed before leaving, so the page goes on with it
 * (components/app/ready.tsx). E.g. ?continue=watch:<video id>:team
 */
export const CONTINUE = "continue";

/** The same address, without going on with anything: after a payment or an update that didn't happen. */
export function withoutContinue(path: string) {
  const url = new URL(path, "http://here");
  url.searchParams.delete(CONTINUE);
  return url.pathname + url.search + url.hash;
}

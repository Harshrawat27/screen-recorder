// What an organization's things are called in Cloudflare. Plain functions, no secrets.
//
//   someone's first organization   showthrough, showthrough-videos           space "harsh"
//   one added later ("halden")     showthrough-halden, showthrough-videos-halden
//                                                                            space "harsh--halden"
//
// The space is in every link (/v/<space>/<id>), and media-proxy turns it back into an address by
// itself: everything after the last "--" is the organization's part. So a slug never has "--" in
// it, and a new space without a slug never does either (see firstSlug). Change nothing here
// without changing media-proxy/src/index.js and aiAllowed in worker/video-worker.mjs.

export type Names = { script: string; bucket: string; database: string };

export const namesFor = (slug: string | null): Names =>
  slug
    ? { script: `showthrough-${slug}`, bucket: `showthrough-videos-${slug}`, database: `showthrough-${slug}` }
    : { script: "showthrough", bucket: "showthrough-videos", database: "showthrough" };

export const spaceFor = (subdomain: string, slug: string | null) => (slug ? `${subdomain}--${slug}` : subdomain);

/** Tests point WORKER_URL_TEMPLATE at a local Worker; otherwise it's the workers.dev address. */
export function workerUrlFor(subdomain: string, slug: string | null, template = process.env.WORKER_URL_TEMPLATE) {
  if (template) return template.replace("{space}", spaceFor(subdomain, slug));
  return `https://${namesFor(slug).script}.${subdomain}.workers.dev`;
}

/** Only for a first organization on a workers.dev name that has "--" in it. Never given to others. */
export const FIRST_SLUG = "main";

/**
 * A first organization has no slug, unless the account's own workers.dev name contains "--": then
 * its links would look like an added organization's, so it gets one too.
 */
export const firstSlug = (subdomain: string | null) => (subdomain?.includes("--") ? FIRST_SLUG : null);

/** The slug a set-up organization has, from its bucket. */
export const slugOfBucket = (bucket: string) => bucket.match(/^showthrough-videos-(.+)$/)?.[1] ?? null;

const SLUG_MAX = 24;
export const SPACE_MAX = 63; // the longest space links and media-proxy accept
const LONGEST_COUNTER = 3; // "-99"

/** "Halden & Co." → "halden-co". Names with no Latin letters or digits become "org". */
export function slugFrom(name: string, subdomainLength = 0): string {
  const room = Math.max(1, Math.min(SLUG_MAX, SPACE_MAX - 2 - LONGEST_COUNTER - subdomainLength));
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, room)
    .replace(/^-+|-+$/g, "");
  return !slug || slug === FIRST_SLUG ? "org".slice(0, room) : slug;
}

/** halden, halden-2, halden-3… for when a name is already used in that Cloudflare account. */
export const slugAttempt = (slug: string, attempt: number) => (attempt ? `${slug}-${attempt + 1}` : slug);

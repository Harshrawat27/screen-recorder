// German blog posts and their English counterparts (same topic, written for German searches).
// Used for hreflang links, the language menu and the sitemap. Kept apart from the posts
// themselves so client components can import it cheaply.

/** English slug → German slug. */
export const blogTwins: Record<string, string> = {
  "how-to-screen-record-on-windows": "bildschirmaufnahme-windows",
  "how-to-screen-record-on-mac": "bildschirmaufnahme-mac",
  "best-screen-recorders": "bildschirmaufnahme-programme",
  "loom-pricing": "loom-kosten",
  "download-loom-videos": "loom-videos-herunterladen",
};

/** German slug → English slug. */
export const blogTwinsDe: Record<string, string> = Object.fromEntries(Object.entries(blogTwins).map(([en, de]) => [de, en]));

/** Languages with a blog of their own (others link to the English blog). */
export const blogLocales = ["en", "de"] as const;

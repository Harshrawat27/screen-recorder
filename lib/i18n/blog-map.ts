// German and French blog posts and their English counterparts (same topic, written for searches
// in that language). Used for hreflang links, the language menu and the sitemap. Kept apart from
// the posts themselves so client components can import it cheaply.

/** English slug → German slug. */
export const blogTwins: Record<string, string> = {
  "how-to-screen-record-on-windows": "bildschirmaufnahme-windows",
  "how-to-screen-record-on-mac": "bildschirmaufnahme-mac",
  "best-screen-recorders": "bildschirmaufnahme-programme",
  "loom-pricing": "loom-kosten",
  "download-loom-videos": "loom-videos-herunterladen",
  "free-loom-alternatives": "loom-alternativen",
  "async-communication": "asynchrone-kommunikation",
};

/** English slug → French slug. */
export const blogTwinsFr: Record<string, string> = {
  "best-screen-recorders": "meilleurs-enregistreurs-ecran-gratuits",
  "how-to-screen-record-on-windows": "enregistrer-son-ecran-windows",
  "how-to-screen-record-on-mac": "enregistrer-son-ecran-mac",
  "async-communication": "communication-asynchrone",
};

const reverse = (map: Record<string, string>) => Object.fromEntries(Object.entries(map).map(([en, other]) => [other, en]));

/** German slug → English slug. */
export const blogTwinsDe: Record<string, string> = reverse(blogTwins);
/** French slug → English slug. */
export const blogTwinsFrToEn: Record<string, string> = reverse(blogTwinsFr);

/** Languages with a blog of their own (others link to the English blog). */
export const blogLocales = ["en", "de", "fr"] as const;
export type BlogLocale = (typeof blogLocales)[number];

const toEn: Record<Exclude<BlogLocale, "en">, Record<string, string>> = { de: blogTwinsDe, fr: blogTwinsFrToEn };
const fromEn: Record<Exclude<BlogLocale, "en">, Record<string, string>> = { de: blogTwins, fr: blogTwinsFr };

/** The English slug of a post in any blog language, if it has one. */
export function englishSlug(locale: BlogLocale, slug: string): string | undefined {
  return locale === "en" ? slug : toEn[locale][slug];
}

/** The slug of the same post in another blog language, if it exists there. */
export function twinSlug(from: BlogLocale, slug: string, to: BlogLocale): string | undefined {
  if (from === to) return slug;
  const en = englishSlug(from, slug);
  if (!en) return undefined;
  return to === "en" ? en : fromEn[to][en];
}

const blogBase = (locale: BlogLocale) => (locale === "en" ? "/blog" : `/${locale}/blog`);

/** hreflang alternates for a post: every language it exists in, with English as x-default when present. */
export function postLanguages(locale: BlogLocale, slug: string): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const target of blogLocales) {
    const twin = twinSlug(locale, slug, target);
    if (twin) languages[target] = `${blogBase(target)}/${twin}`;
  }
  if (languages.en) languages["x-default"] = languages.en;
  return languages;
}

/** hreflang alternates for the blog index pages. */
export const blogIndexLanguages = { en: "/blog", de: "/de/blog", fr: "/fr/blog", "x-default": "/blog" };

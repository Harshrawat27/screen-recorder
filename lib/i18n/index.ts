import { blogTwins, blogTwinsDe } from "./blog-map";

// Languages for the localized marketing pages (home, privacy, terms, setup guide).
// English lives at the normal paths; the others under /de, /fr and /ja.

export const locales = ["en", "de", "fr", "ja"] as const;
export type Locale = (typeof locales)[number];
export const otherLocales = ["de", "fr", "ja"] as const;
export type OtherLocale = (typeof otherLocales)[number];

export const localeNames: Record<Locale, string> = { en: "English", de: "Deutsch", fr: "Français", ja: "日本語" };
export const ogLocales: Record<Locale, string> = { en: "en_US", de: "de_DE", fr: "fr_FR", ja: "ja_JP" };

export const isOtherLocale = (value: string): value is OtherLocale => (otherLocales as readonly string[]).includes(value);

/** The path of a page in a language: "/privacy" → "/de/privacy", "/" → "/de". */
export function localePath(locale: Locale, path: string) {
  if (locale === "en") return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** The hreflang alternates for a page that exists in every language. */
export function languageAlternates(path: string) {
  const languages: Record<string, string> = { "x-default": path };
  for (const locale of locales) languages[locale] = localePath(locale, path);
  return languages;
}

/** Replaces {name} placeholders in copy. */
export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}

/** Pages that exist in every language. */
export const translatedPaths = ["/", "/privacy", "/terms", "/guide"];

/** Splits "/de/privacy" into { locale: "de", path: "/privacy" }; English paths have no prefix. */
export function splitPath(pathname: string): { locale: Locale; path: string } {
  const [, first, ...rest] = pathname.split("/");
  if (isOtherLocale(first)) return { locale: first, path: `/${rest.join("/")}` };
  return { locale: "en", path: pathname || "/" };
}

/** The blog index for a language: German has its own, the others read the English blog. */
export const blogPath = (locale: Locale) => (locale === "de" ? "/de/blog" : "/blog");

/**
 * Where the language menu goes: the same page in that language, or its home page.
 * Blog posts with a German version (lib/i18n/blog-map.ts) link to each other.
 */
export function switchHref(pathname: string, target: Locale) {
  const twins = blogTwins;
  const twinsDe = blogTwinsDe;
  const { locale, path } = splitPath(pathname);
  const clean = path.length > 1 ? path.replace(/\/$/, "") : "/";
  if (clean === "/blog" || clean.startsWith("/blog/")) {
    const slug = clean.slice("/blog/".length);
    if (target === "de") return slug && locale === "en" && twins[slug] ? `/de/blog/${twins[slug]}` : slug && locale === "de" ? clean.replace("/blog", "/de/blog") : "/de/blog";
    if (target === "en") return slug && locale === "de" && twinsDe[slug] ? `/blog/${twinsDe[slug]}` : slug && locale === "en" ? clean : "/blog";
    return localePath(target, "/");
  }
  // The legal notice: German Impressum at /de/impressum, English at /legal-notice for everyone else.
  if (clean === "/legal-notice" || (locale === "de" && clean === "/impressum")) return target === "de" ? "/de/impressum" : target === "en" ? "/legal-notice" : localePath(target, "/");
  return localePath(target, translatedPaths.includes(clean) ? clean : "/");
}

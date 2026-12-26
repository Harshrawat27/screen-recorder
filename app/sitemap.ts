import type { MetadataRoute } from "next";
import { alternatives } from "@/lib/alternatives";
import { guidePages, guidePath, teamGuidePages } from "@/lib/guide";
import { posts } from "@/lib/blog";
import { postsDe } from "@/lib/blog-de";
import { postsFr } from "@/lib/blog-fr";
import { blogIndexLanguages, postLanguages } from "@/lib/i18n/blog-map";
import { site } from "@/lib/site";
import { languageAlternates, localePath, otherLocales } from "@/lib/i18n";

// Pages that exist in every language, listed with their hreflang alternates.
const translated = ["/", "/pricing", "/privacy", "/terms", "/guide"];
const abs = (path: string) => `${site.url}${path === "/" ? "" : path}`;
const languages = (path: string) =>
  Object.fromEntries(Object.entries(languageAlternates(path)).map(([lang, p]) => [lang, abs(p)]));

// Public pages only. The dashboard, sign-in, recording and share pages are left out on purpose
// (they are noindex). Update a page's date when its content changes; Google ignores priority.
const pages: { path: string; updated: string }[] = [
  { path: "/", updated: "2026-12-26" },
  { path: "/pricing", updated: "2026-12-26" },
  { path: "/mac", updated: "2026-12-26" },
  { path: "/roadmap", updated: "2026-12-26" },
  { path: "/support", updated: "2026-11-10" },
  { path: "/about", updated: "2026-11-22" },
  { path: "/alternatives", updated: "2026-11-22" },
  { path: "/blog", updated: "2026-11-30" },
  { path: "/privacy", updated: "2026-11-29" },
  { path: "/terms", updated: "2026-12-26" },
];

// hreflang alternates for a blog post, only when it exists in more than one language.
const postAlternates = (locale: "en" | "de" | "fr", slug: string) => {
  const langs = postLanguages(locale, slug);
  delete langs["x-default"];
  return Object.keys(langs).length > 1 ? { alternates: { languages: Object.fromEntries(Object.entries(langs).map(([l, p]) => [l, abs(p)])) } } : {};
};
const indexAlternates = Object.fromEntries(Object.entries(blogIndexLanguages).filter(([l]) => l !== "x-default").map(([l, p]) => [l, abs(p)]));

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...pages.map((page) => ({
      url: abs(page.path),
      lastModified: page.updated,
      ...(translated.includes(page.path) ? { alternates: { languages: languages(page.path) } } : {}),
    })),
    ...otherLocales.flatMap((locale) =>
      translated.map((path) => ({ url: abs(localePath(locale, path)), lastModified: ["/", "/pricing", "/terms"].includes(path) ? "2026-12-26" : "2026-11-28", alternates: { languages: languages(path) } })),
    ),
    ...alternatives.map((alt) => ({ url: `${site.url}/alternatives/${alt.slug}`, lastModified: alt.updated })),
    ...guidePages.map((page) => ({ url: `${site.url}${guidePath(page.slug)}`, lastModified: "2026-11-21" })),
    ...teamGuidePages.map((page) => ({ url: `${site.url}${guidePath(page.slug, "/guide/team")}`, lastModified: "2026-12-26" })),
    { url: `${site.url}/guide/update`, lastModified: "2026-11-26" },
    ...posts.map((post) => ({
      url: `${site.url}/blog/${post.slug}`,
      lastModified: post.updated,
      ...postAlternates("en", post.slug),
    })),
    { url: `${site.url}/legal-notice`, lastModified: "2026-11-29", alternates: { languages: { en: `${site.url}/legal-notice`, de: `${site.url}/de/impressum` } } },
    { url: `${site.url}/de/impressum`, lastModified: "2026-11-29", alternates: { languages: { en: `${site.url}/legal-notice`, de: `${site.url}/de/impressum` } } },
    { url: `${site.url}/de/blog`, lastModified: "2026-11-30", alternates: { languages: indexAlternates } },
    ...postsDe.map((post) => ({ url: `${site.url}/de/blog/${post.slug}`, lastModified: post.updated, ...postAlternates("de", post.slug) })),
    { url: `${site.url}/fr/blog`, lastModified: "2026-11-30", alternates: { languages: indexAlternates } },
    ...postsFr.map((post) => ({ url: `${site.url}/fr/blog/${post.slug}`, lastModified: post.updated, ...postAlternates("fr", post.slug) })),
  ];
}

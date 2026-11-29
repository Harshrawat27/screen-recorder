import type { MetadataRoute } from "next";
import { alternatives } from "@/lib/alternatives";
import { guidePages, guidePath, teamGuidePages } from "@/lib/guide";
import { posts } from "@/lib/blog";
import { postsDe } from "@/lib/blog-de";
import { blogTwins } from "@/lib/i18n/blog-map";
import { site } from "@/lib/site";
import { languageAlternates, localePath, otherLocales } from "@/lib/i18n";

// Pages that exist in every language, listed with their hreflang alternates.
const translated = ["/", "/privacy", "/terms", "/guide"];
const abs = (path: string) => `${site.url}${path === "/" ? "" : path}`;
const languages = (path: string) =>
  Object.fromEntries(Object.entries(languageAlternates(path)).map(([lang, p]) => [lang, abs(p)]));

// Public pages only. The dashboard, sign-in, recording and share pages are left out on purpose
// (they are noindex). Update a page's date when its content changes; Google ignores priority.
const pages: { path: string; updated: string }[] = [
  { path: "/", updated: "2026-11-28" },
  { path: "/pricing", updated: "2026-11-28" },
  { path: "/roadmap", updated: "2026-11-21" },
  { path: "/support", updated: "2026-11-10" },
  { path: "/about", updated: "2026-11-22" },
  { path: "/alternatives", updated: "2026-11-22" },
  { path: "/blog", updated: "2026-11-29" },
  { path: "/privacy", updated: "2026-11-29" },
  { path: "/terms", updated: "2026-11-28" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...pages.map((page) => ({
      url: abs(page.path),
      lastModified: page.updated,
      ...(translated.includes(page.path) ? { alternates: { languages: languages(page.path) } } : {}),
    })),
    ...otherLocales.flatMap((locale) =>
      translated.map((path) => ({ url: abs(localePath(locale, path)), lastModified: "2026-11-28", alternates: { languages: languages(path) } })),
    ),
    ...alternatives.map((alt) => ({ url: `${site.url}/alternatives/${alt.slug}`, lastModified: alt.updated })),
    ...guidePages.map((page) => ({ url: `${site.url}${guidePath(page.slug)}`, lastModified: "2026-11-21" })),
    ...teamGuidePages.map((page) => ({ url: `${site.url}${guidePath(page.slug, "/guide/team")}`, lastModified: "2026-11-25" })),
    { url: `${site.url}/guide/update`, lastModified: "2026-11-26" },
    ...posts.map((post) => ({
      url: `${site.url}/blog/${post.slug}`,
      lastModified: post.updated,
      ...(blogTwins[post.slug]
        ? { alternates: { languages: { en: `${site.url}/blog/${post.slug}`, de: `${site.url}/de/blog/${blogTwins[post.slug]}` } } }
        : {}),
    })),
    { url: `${site.url}/legal-notice`, lastModified: "2026-11-29", alternates: { languages: { en: `${site.url}/legal-notice`, de: `${site.url}/de/impressum` } } },
    { url: `${site.url}/de/impressum`, lastModified: "2026-11-29", alternates: { languages: { en: `${site.url}/legal-notice`, de: `${site.url}/de/impressum` } } },
    { url: `${site.url}/de/blog`, lastModified: "2026-11-29", alternates: { languages: { en: `${site.url}/blog`, de: `${site.url}/de/blog` } } },
    ...postsDe.map((post) => ({
      url: `${site.url}/de/blog/${post.slug}`,
      lastModified: post.updated,
      ...(post.en ? { alternates: { languages: { en: `${site.url}/blog/${post.en}`, de: `${site.url}/de/blog/${post.slug}` } } } : {}),
    })),
  ];
}

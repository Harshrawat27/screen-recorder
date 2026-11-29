import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuthorBox } from "@/components/author-box";
import { WatchDemoButton } from "@/components/hero-video";
import { SiteFooter } from "@/components/home-sections";
import { JsonLd } from "@/components/json-ld";
import { SiteNav } from "@/components/site-nav";
import { buttonClass } from "@/components/ui";
import { author, authorId, personSchema } from "@/lib/author";
import { getPostDe, postsDe } from "@/lib/blog-de";
import { site } from "@/lib/site";

// The German blog: /de/blog and /de/blog/[slug]. Posts live in lib/blog-de.tsx.

export const formatDateDe = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const ogImage = (src: string, alt: string) => [{ url: src, width: 1600, height: 900, alt }];

export const blogIndexMetadataDe: Metadata = {
  title: "Blog",
  description: "Anleitungen zur Bildschirmaufnahme, zu Video-Updates und zu Loom, vom Entwickler von Showthrough.",
  alternates: { canonical: "/de/blog", languages: { en: "/blog", de: "/de/blog", "x-default": "/blog" } },
  openGraph: { type: "website", locale: "de_DE", url: "/de/blog", title: "Blog | Showthrough", images: ogImage("/og/de.png", "Showthrough") },
};

export function BlogIndexDe() {
  const sorted = [...postsDe].sort((a, b) => b.published.localeCompare(a.published));
  return (
    <>
      <div className="sky">
        <SiteNav locale="de" />
      </div>
      <main className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <header className="mx-auto max-w-3xl pt-16 text-center sm:pt-24">
          <h1 className="text-[44px] leading-[1.04] sm:text-[64px]" style={{ letterSpacing: "-0.03em" }}>
            Blog
          </h1>
          <p className="mx-auto mt-5 max-w-[52ch] text-lg leading-relaxed text-muted">
            Anleitungen zur Bildschirmaufnahme und zu Video-Updates, geschrieben von dem Menschen, der {site.name} entwickelt. Mehr Artikel gibt es im{" "}
            <Link href="/blog" hrefLang="en" className="underline underline-offset-2 hover:text-text">
              englischen Blog
            </Link>
            .
          </p>
        </header>
        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/de/blog/${post.slug}`}
                className="flex h-full flex-col overflow-hidden rounded-[20px] border border-line bg-surface transition-colors hover:border-line-strong"
              >
                <Image
                  src={post.image.src}
                  alt={post.image.alt}
                  width={post.image.width}
                  height={post.image.height}
                  sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
                  className="aspect-[16/9] w-full border-b border-line object-cover object-top"
                />
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-[19px] leading-snug" style={{ letterSpacing: "-0.02em" }}>
                    {post.title}
                  </h2>
                  <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">{post.excerpt}</p>
                  <p className="mt-4 text-[13px] text-faint">
                    <time dateTime={post.published}>{formatDateDe(post.published)}</time> · {post.readingMinutes} Min. Lesezeit
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter locale="de" path="/blog" />
    </>
  );
}

export function postMetadataDe(slug: string): Metadata {
  const post = getPostDe(slug);
  if (!post) return {};
  const url = `/de/blog/${post.slug}`;
  const languages: Record<string, string> = { de: url };
  if (post.en) {
    languages.en = `/blog/${post.en}`;
    languages["x-default"] = `/blog/${post.en}`;
  }
  return {
    title: post.metaTitle,
    description: post.description,
    alternates: { canonical: url, languages },
    authors: [{ name: author.name, url: `${site.url}${author.path}` }],
    openGraph: {
      type: "article",
      locale: "de_DE",
      url,
      title: post.title,
      description: post.description,
      publishedTime: post.published,
      modifiedTime: post.updated,
      authors: [author.name],
      images: ogImage(post.image.src, post.image.alt),
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description, images: [post.image.src] },
  };
}

export function BlogPostDe({ slug }: { slug: string }) {
  const post = getPostDe(slug);
  if (!post) notFound();
  const url = `${site.url}/de/blog/${post.slug}`;
  const { Body } = post;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BlogPosting",
              headline: post.title,
              description: post.description,
              inLanguage: "de",
              image: `${site.url}${post.image.src}`,
              datePublished: post.published,
              dateModified: post.updated,
              author: { "@id": authorId },
              publisher: { "@id": `${site.url}/#organization` },
              mainEntityOfPage: url,
            },
            personSchema(),
            { "@type": "Organization", "@id": `${site.url}/#organization`, name: site.name, url: site.url, logo: `${site.url}/apple-icon.png` },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: site.name, item: `${site.url}/de` },
                { "@type": "ListItem", position: 2, name: "Blog", item: `${site.url}/de/blog` },
                { "@type": "ListItem", position: 3, name: post.title, item: url },
              ],
            },
            {
              "@type": "FAQPage",
              inLanguage: "de",
              mainEntity: post.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ],
        }}
      />
      <div className="sky">
        <SiteNav locale="de" />
      </div>

      <main className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
        <nav aria-label="Brotkrümelnavigation" className="pt-10 text-sm text-muted">
          <Link href="/de" className="hover:text-text">
            Startseite
          </Link>
          <span className="px-2 text-faint">/</span>
          <Link href="/de/blog" className="hover:text-text">
            Blog
          </Link>
        </nav>

        <article>
          <header className="pt-8">
            <h1 className="text-[36px] leading-[1.08] sm:text-[50px]" style={{ letterSpacing: "-0.03em" }}>
              {post.title}
            </h1>
            <p className="mt-5 text-sm text-muted">
              Von{" "}
              <Link href={author.path} className="underline underline-offset-2 hover:text-text">
                {author.name}
              </Link>{" "}
              · <time dateTime={post.updated}>{formatDateDe(post.updated)}</time> · {post.readingMinutes} Min. Lesezeit
            </p>
          </header>
          <div className="prose-blog mt-10">
            <Body />
          </div>
          <AuthorBox locale="de" />
        </article>

        <aside className="mt-16 rounded-[24px] border border-line bg-surface p-8 text-center">
          <h2 className="text-[28px] leading-tight" style={{ letterSpacing: "-0.02em" }}>
            Mit einem Klick aufnehmen. Teilen, sobald du stoppst.
          </h2>
          <p className="mx-auto mt-3 max-w-[48ch] leading-relaxed text-muted">
            {site.name} läuft in Chrome auf jedem Computer. Kein Video- oder Zeitlimit, deine Videos bleiben in deinem eigenen Cloudflare, und du zahlst nur einmal.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <WatchDemoButton locale="de" className={buttonClass("primary", "lg", "rounded-full px-7")}>
              So funktioniert’s
            </WatchDemoButton>
            <Link href="/de#pricing" className={buttonClass("secondary", "lg", "rounded-full px-7")}>
              Preise
            </Link>
          </div>
        </aside>
      </main>

      <SiteFooter locale="de" path={`/blog/${post.slug}`} />
    </>
  );
}

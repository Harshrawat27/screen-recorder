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
import { getPostFr, postsFr } from "@/lib/blog-fr";
import { blogIndexLanguages, postLanguages } from "@/lib/i18n/blog-map";
import { site } from "@/lib/site";

// The French blog: /fr/blog and /fr/blog/[slug]. Posts live in lib/blog-fr.tsx.

export const formatDateFr = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const ogImage = (src: string, alt: string) => [{ url: src, width: 1600, height: 900, alt }];

export const blogIndexMetadataFr: Metadata = {
  title: "Blog",
  description: "Guides pour enregistrer son écran, envoyer des mises à jour vidéo et comparer les outils, par le créateur de Showthrough.",
  alternates: { canonical: "/fr/blog", languages: blogIndexLanguages },
  openGraph: { type: "website", locale: "fr_FR", url: "/fr/blog", title: "Blog | Showthrough", images: ogImage("/og/fr.png", "Showthrough") },
};

export function BlogIndexFr() {
  const sorted = [...postsFr].sort((a, b) => b.published.localeCompare(a.published));
  return (
    <>
      <div className="sky">
        <SiteNav locale="fr" />
      </div>
      <main className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <header className="mx-auto max-w-3xl pt-16 text-center sm:pt-24">
          <h1 className="text-[44px] leading-[1.04] sm:text-[64px]" style={{ letterSpacing: "-0.03em" }}>
            Blog
          </h1>
          <p className="mx-auto mt-5 max-w-[52ch] text-lg leading-relaxed text-muted">
            Des guides pour enregistrer son écran et envoyer des vidéos, écrits par la personne qui développe {site.name}. Plus d’articles sur le{" "}
            <Link href="/blog" hrefLang="en" className="underline underline-offset-2 hover:text-text">
              blog en anglais
            </Link>
            .
          </p>
        </header>
        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/fr/blog/${post.slug}`}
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
                    <time dateTime={post.published}>{formatDateFr(post.published)}</time> · {post.readingMinutes} min de lecture
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter locale="fr" path="/blog" />
    </>
  );
}

export function postMetadataFr(slug: string): Metadata {
  const post = getPostFr(slug);
  if (!post) return {};
  const url = `/fr/blog/${post.slug}`;
  const languages = postLanguages("fr", post.slug);
  return {
    title: post.metaTitle,
    description: post.description,
    alternates: { canonical: url, languages },
    authors: [{ name: author.name, url: `${site.url}${author.path}` }],
    openGraph: {
      type: "article",
      locale: "fr_FR",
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

export function BlogPostFr({ slug }: { slug: string }) {
  const post = getPostFr(slug);
  if (!post) notFound();
  const url = `${site.url}/fr/blog/${post.slug}`;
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
              inLanguage: "fr",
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
                { "@type": "ListItem", position: 1, name: site.name, item: `${site.url}/fr` },
                { "@type": "ListItem", position: 2, name: "Blog", item: `${site.url}/fr/blog` },
                { "@type": "ListItem", position: 3, name: post.title, item: url },
              ],
            },
            {
              "@type": "FAQPage",
              inLanguage: "fr",
              mainEntity: post.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ],
        }}
      />
      <div className="sky">
        <SiteNav locale="fr" />
      </div>

      <main className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
        <nav aria-label="Fil d’Ariane" className="pt-10 text-sm text-muted">
          <Link href="/fr" className="hover:text-text">
            Accueil
          </Link>
          <span className="px-2 text-faint">/</span>
          <Link href="/fr/blog" className="hover:text-text">
            Blog
          </Link>
        </nav>

        <article>
          <header className="pt-8">
            <h1 className="text-[36px] leading-[1.08] sm:text-[50px]" style={{ letterSpacing: "-0.03em" }}>
              {post.title}
            </h1>
            <p className="mt-5 text-sm text-muted">
              Par{" "}
              <Link href={author.path} className="underline underline-offset-2 hover:text-text">
                {author.name}
              </Link>{" "}
              · <time dateTime={post.updated}>{formatDateFr(post.updated)}</time> · {post.readingMinutes} min de lecture
            </p>
          </header>
          <div className="prose-blog mt-10">
            <Body />
          </div>
          <AuthorBox locale="fr" />
        </article>

        <aside className="mt-16 rounded-[24px] border border-line bg-surface p-8 text-center">
          <h2 className="text-[28px] leading-tight" style={{ letterSpacing: "-0.02em" }}>
            Enregistrez en un clic. Partagez dès que vous arrêtez.
          </h2>
          <p className="mx-auto mt-3 max-w-[48ch] leading-relaxed text-muted">
            {site.name} fonctionne dans Chrome sur n’importe quel ordinateur. Aucune limite de vidéos ni de durée, vos vidéos restent dans votre propre Cloudflare, et vous payez une seule fois.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <WatchDemoButton locale="fr" className={buttonClass("primary", "lg", "rounded-full px-7")}>
              Comment ça marche
            </WatchDemoButton>
            <Link href="/fr#pricing" className={buttonClass("secondary", "lg", "rounded-full px-7")}>
              Tarifs
            </Link>
          </div>
        </aside>
      </main>

      <SiteFooter locale="fr" path={`/blog/${post.slug}`} />
    </>
  );
}

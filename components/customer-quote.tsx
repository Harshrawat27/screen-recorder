import { type Locale } from "@/lib/i18n";
import { site } from "@/lib/site";

// What customers wrote in public reviews, shown on the home page between its sections. Their words
// stay exactly as written, in English on every language's page, with a link to the review itself.
type Review = { title: string; text?: string; name: string; place: string; url: string };

const STORE = "Chrome Web Store";
const REVIEWS = {
  tracy: {
    title: "This app completely replaced my Zight subscription and it's even better.",
    name: "Tracy Cummings",
    place: STORE,
    url: `${site.chromeStoreUrl}/reviews`,
  },
  arion: {
    title: "A fantastic alternative to Loom",
    text: "This is a fantastic alternative to Loom. The base features work perfectly and the features continue to improve rapidly! Excited to see this very useful app develop.",
    name: "Arion Gnotta",
    place: "Trustpilot",
    url: "https://www.trustpilot.com/reviews/6b36ad5775a33f9d8effac91",
  },
  satish: {
    title: "Excellent guide to get going and great UI.",
    text: "What an amazing and simple set up. Well done. Give customer ease of mind immediately. Played around with it a little, and again. So easy and obvious. I love great software which is simple and easy to use. I will recommend this to my colleagues.",
    name: "Satish Strömberg",
    place: "AppSumo",
    url: "https://appsumo.com/products/showthrough/reviews/excellent-guide-to-get-going-and-great-u-408569/",
  },
} satisfies Record<string, Review>;

const WORDS: Record<Locale, { stars: string; source: (place: string) => string }> = {
  en: { stars: "5 out of 5 stars", source: (p) => `Review on ${p === STORE ? "the " : ""}${p}` },
  de: { stars: "5 von 5 Sternen", source: (p) => `Bewertung ${p === STORE ? "im" : "auf"} ${p}` },
  fr: { stars: "5 étoiles sur 5", source: (p) => `Avis sur ${p === STORE ? "le " : ""}${p}` },
  ja: { stars: "5つ星のうち5", source: (p) => `${p}のレビュー` },
};

export function CustomerQuote({ who, locale = "en", className = "" }: { who: keyof typeof REVIEWS; locale?: Locale; className?: string }) {
  const review: Review = REVIEWS[who];
  const t = WORDS[locale];
  return (
    <figure className={`mx-auto max-w-3xl px-4 text-center sm:px-8 ${className}`}>
      <div role="img" aria-label={t.stars} className="flex justify-center gap-1 text-text">
        {[0, 1, 2, 3, 4].map((i) => (
          <svg key={i} viewBox="0 0 24 24" fill="currentColor" className="size-[18px]" aria-hidden>
            <path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" />
          </svg>
        ))}
      </div>
      <blockquote lang="en" cite={review.url} className="mt-6">
        <p className="font-display text-balance text-[28px] leading-[1.2] sm:text-[36px]" style={{ letterSpacing: "-0.015em" }}>
          “{review.title}”
        </p>
        {review.text && <p className="mx-auto mt-5 max-w-2xl text-pretty text-[17px] leading-relaxed text-muted">{review.text}</p>}
      </blockquote>
      <figcaption className="mt-6 text-[15px]">
        <span className="font-semibold">{review.name}</span>
        <a href={review.url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-text">
          {t.source(review.place)}
        </a>
      </figcaption>
    </figure>
  );
}

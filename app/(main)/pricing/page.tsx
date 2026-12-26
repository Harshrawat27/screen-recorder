import type { Metadata } from "next";
import { languageAlternates } from "@/lib/i18n";
import { FinalCta, SiteFooter } from "@/components/home-sections";
import { PricingPage as PricingContent, pricingQuestions } from "@/components/pricing-page";
import { JsonLd } from "@/components/json-ld";
import { SiteNav } from "@/components/site-nav";
import { currentOffer } from "@/lib/billing";
import { BUSINESS_PRICE, INDIVIDUAL_PRICE, TEAM_PRICE } from "@/lib/pricing";
import { breadcrumbSchema, softwareAppSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing: free forever, or pay once",
  description: `Showthrough is free forever: unlimited screen recordings with no time limit. Pay once for more: $${INDIVIDUAL_PRICE} for you, $${TEAM_PRICE} for your whole team, or $${BUSINESS_PRICE} for all your organizations. No per-seat fee, no subscription.`,
  alternates: { canonical: "/pricing", languages: languageAlternates("/pricing") },
};

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-control border border-line bg-surface px-5 py-4 text-center text-[15px]">
      {children}
    </p>
  );
}

export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const { price } = await currentOffer();
  const params = await searchParams;

  let notice: React.ReactNode = null;
  if (params.locked !== undefined) notice = <Notice>That&rsquo;s part of the paid plan. Recording and sharing stay free forever.</Notice>;
  if (params.error !== undefined) notice = <Notice>We couldn&rsquo;t open checkout just now. Try again in a minute.</Notice>;
  if (params.soldout !== undefined) notice = <Notice>That price has ended. Here&rsquo;s the current price.</Notice>;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            softwareAppSchema(price),
            breadcrumbSchema([["Pricing", "/pricing"]]),
            {
              "@type": "FAQPage",
              mainEntity: pricingQuestions().map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ],
        }}
      />
      <div className="sky">
        <SiteNav />
      </div>
      <main>
        <PricingContent notice={notice} />
        <FinalCta price={price} />
      </main>
      <SiteFooter />
    </>
  );
}

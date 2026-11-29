import type { Metadata } from "next";
import { SiteFooter } from "@/components/home-sections";
import { SiteNav } from "@/components/site-nav";
import { imprint } from "@/lib/imprint";
import { site } from "@/lib/site";

// Legal notice in English (the German version, the Impressum, is at /de/impressum).
export const metadata: Metadata = {
  title: "Legal notice",
  description: "Who runs Showthrough: name, address and contact.",
  alternates: { canonical: "/legal-notice", languages: { en: "/legal-notice", de: "/de/impressum", "x-default": "/legal-notice" } },
};

export default function LegalNotice() {
  return (
    <>
      <SiteNav />
      <main className="mx-auto max-w-2xl px-5 pb-24 pt-10 sm:px-8">
        <h1 className="text-4xl font-semibold tracking-tight">Legal notice</h1>
        <div className="prose-legal mt-8">
          <h2>Who runs {site.name}</h2>
          <p>
            {imprint.name} (sole proprietor)
            <br />
            {imprint.address.map((line) => (
              <span key={line}>
                {line}
                <br />
              </span>
            ))}
            {imprint.country.en}
          </p>

          <h2>Contact</h2>
          <p>
            Email: <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          </p>

          <h2>Payments</h2>
          <p>
            Payments for {site.name} are processed by Dodo Payments, which acts as the merchant of record and handles billing, taxes and receipts.
          </p>
        </div>
      </main>
      <SiteFooter path="/legal-notice" />
    </>
  );
}

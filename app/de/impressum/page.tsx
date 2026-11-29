import type { Metadata } from "next";
import { SiteFooter } from "@/components/home-sections";
import { SiteNav } from "@/components/site-nav";
import { imprint } from "@/lib/imprint";
import { site } from "@/lib/site";

// Impressum (legal notice) for German visitors, as required by § 5 DDG.
export const metadata: Metadata = {
  title: "Impressum",
  description: "Impressum von Showthrough: Anbieter, Anschrift und Kontakt.",
  alternates: { canonical: "/de/impressum", languages: { de: "/de/impressum", en: "/legal-notice", "x-default": "/legal-notice" } },
};

export default function Impressum() {
  return (
    <>
      <SiteNav locale="de" />
      <main className="mx-auto max-w-2xl px-5 pb-24 pt-10 sm:px-8">
        <h1 className="text-4xl font-semibold tracking-tight">Impressum</h1>
        <div className="prose-legal mt-8">
          <h2>Angaben gemäß § 5 DDG</h2>
          <p>
            {imprint.name} (Einzelunternehmer)
            <br />
            {imprint.address.map((line) => (
              <span key={line}>
                {line}
                <br />
              </span>
            ))}
            {imprint.country.de}
          </p>

          <h2>Kontakt</h2>
          <p>
            E-Mail: <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          </p>

          <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
          <p>
            {imprint.name}, Anschrift wie oben.
          </p>

          <h2>Zahlungen</h2>
          <p>
            Zahlungen für {site.name} werden von Dodo Payments abgewickelt, das als Händler (Merchant of Record) auftritt und Abrechnung, Steuern
            und Belege übernimmt.
          </p>

          <h2>Verbraucherstreitbeilegung</h2>
          <p>
            Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen. Bei
            Fragen oder Problemen schreib uns einfach an die oben genannte E-Mail-Adresse.
          </p>
        </div>
      </main>
      <SiteFooter locale="de" path="/impressum" />
    </>
  );
}

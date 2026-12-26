import Link from "next/link";
import { PlanCards } from "@/components/home-sections";
import { Savings } from "@/components/savings";
import { CheckIcon, LogoMark, buttonClass } from "@/components/ui";
import { type Locale, fill } from "@/lib/i18n";
import { homeCopy } from "@/lib/i18n/home";
import { money, pricingPageCopy } from "@/lib/i18n/pricing-page";
import { BUSINESS_FROM_INDIVIDUAL_PRICE, BUSINESS_FROM_TEAM_PRICE, BUSINESS_PRICE, INDIVIDUAL_PRICE, MACS, TEAM_PRICE, UPGRADE_PRICE } from "@/lib/pricing";
import { site } from "@/lib/site";

// The full pricing page (/pricing and /de, /fr, /ja): the plans, every difference between them,
// how paying once and the Mac licenses work, what others charge, and the questions people ask
// before buying. Words are in lib/i18n/pricing-page.ts.

/** The placeholders every string on the page can use. */
function values(locale: Locale) {
  return {
    ind: money(locale, INDIVIDUAL_PRICE),
    team: money(locale, TEAM_PRICE),
    business: money(locale, BUSINESS_PRICE),
    upgrade: money(locale, UPGRADE_PRICE),
    toBusiness: money(locale, BUSINESS_FROM_TEAM_PRICE),
    indBusiness: money(locale, BUSINESS_FROM_INDIVIDUAL_PRICE),
    indMacs: MACS.individual,
    teamMacs: MACS.team,
    businessMacs: MACS.business,
    email: site.contactEmail,
  };
}

/** The questions as plain text, for the FAQ structured data. */
export const pricingQuestions = (locale: Locale = "en") => {
  const v = values(locale);
  return pricingPageCopy(locale).faq.map(([q, a]) => ({ q: fill(q, v), a: fill(a, v) }));
};

function Heading({ title, body, center = true }: { title: string; body?: React.ReactNode; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-3xl text-center" : "max-w-xl"}>
      <h2 className="text-balance text-[36px] leading-[1.05] sm:text-[48px]" style={{ letterSpacing: "-0.025em" }}>
        {title}
      </h2>
      {body && <p className={`mt-4 text-lg leading-relaxed text-muted ${center ? "mx-auto max-w-2xl" : ""}`}>{body}</p>}
    </div>
  );
}

type Cell = string | boolean;

function CellView({ value, yes, no }: { value: Cell; yes: string; no: string }) {
  if (value === true)
    return (
      <span className="mx-auto grid size-6 place-items-center rounded-full bg-text text-canvas" aria-label={yes}>
        <CheckIcon className="size-3.5" />
      </span>
    );
  if (value === false) return <span className="mx-auto block h-0.5 w-3.5 rounded-full bg-current opacity-30" aria-label={no} />;
  return <span>{value}</span>;
}

function CompareTable({ locale }: { locale: Locale }) {
  const t = pricingPageCopy(locale);
  const v = values(locale);
  const plans = [
    { name: t.plans.free, href: "/start", cta: t.startFree, primary: false },
    { name: t.plans.individual, href: "/buy", cta: fill(t.buy, { price: v.ind }), primary: true },
    { name: t.plans.team, href: "/buy?plan=team", cta: fill(t.buy, { price: v.team }), primary: false },
    { name: t.plans.business, href: "/buy?plan=business", cta: fill(t.buy, { price: v.business }), primary: false },
  ];
  return (
    <div className="overflow-x-auto rounded-[24px] border border-line bg-surface">
      <table className="w-full min-w-[900px] border-collapse text-left text-[14px]">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 w-[28%] bg-surface p-5" />
            {plans.map((p) => (
              <th key={p.name} scope="col" className="w-[18%] p-5 text-center align-bottom">
                <p className="text-[16px] font-semibold">{p.name}</p>
                <a href={p.href} className={buttonClass(p.primary ? "primary" : "secondary", "sm", "mt-3 w-full max-w-[11rem]")}>
                  {p.cta}
                </a>
              </th>
            ))}
          </tr>
        </thead>
        {t.groups.map((g) => (
          <tbody key={g.group}>
            <tr className="border-t border-line bg-sunken/50">
              <th colSpan={5} scope="colgroup" className="sticky left-0 px-5 py-3 text-[13px] font-semibold text-muted">
                {g.group}
              </th>
            </tr>
            {g.rows.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-5 py-4 font-medium">
                  {row.label}
                </th>
                {row.cells.map((c, i) => (
                  <td key={i} className="px-5 py-4 text-center leading-snug text-muted">
                    <CellView value={typeof c === "string" ? fill(c, v) : c} yes={t.yes} no={t.no} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function LicensePanel({ locale }: { locale: Locale }) {
  const p = pricingPageCopy(locale).panel;
  return (
    <div aria-hidden className="min-w-0 rounded-[24px] border border-line bg-surface p-5 shadow-pop sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <LogoMark className="size-5" />
          {p.title}
        </p>
        <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">{p.tag}</span>
      </div>
      <div className="mt-5 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-control border border-line bg-canvas px-3.5 py-2.5 font-mono text-[14px] tracking-wide">
          ••••-••••-••••-7F3K
        </code>
        <span className={buttonClass("primary", "md")}>{p.copy}</span>
      </div>
      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="text-muted">{p.macs}</span>
        <span className="tabular-nums font-medium">{fill(p.used, { n: 3, total: MACS.team })}</span>
      </div>
      <div className="mt-2 flex gap-1">
        {Array.from({ length: MACS.team }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i < 3 ? "bg-text" : "bg-sunken"}`} />
        ))}
      </div>
      <ul className="mt-5 divide-y divide-line border-t border-line text-[14px]">
        {p.macsList.map((mac, i) => (
          <li key={mac} className="flex items-center justify-between py-3">
            <span>{mac}</span>
            <span className="text-muted">{i === 0 ? p.thisMac : p.active}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** An answer, with the contact address as a link. */
function Answer({ text, locale }: { text: string; locale: Locale }) {
  const filled = fill(text, { ...values(locale), email: "\u0000" });
  const [before, after] = filled.split("\u0000");
  if (after === undefined) return <>{filled}</>;
  return (
    <>
      {before}
      <a href={`mailto:${site.contactEmail}`} className="underline underline-offset-2 hover:text-text">
        {site.contactEmail}
      </a>
      {after}
    </>
  );
}

export function PricingPage({ notice, locale = "en" }: { notice?: React.ReactNode; locale?: Locale }) {
  const t = pricingPageCopy(locale);
  const v = values(locale);
  const s = homeCopy(locale).savings;
  return (
    <>
      {/* Intro */}
      <section className="mx-auto max-w-6xl px-5 pt-16 text-center sm:px-8 sm:pt-24">
        <p className="inline-flex items-center rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium">{t.pill}</p>
        <h1 className="mx-auto mt-5 max-w-3xl text-balance text-[48px] leading-[1.02] sm:text-[72px]" style={{ letterSpacing: "-0.03em" }}>
          {t.h1}
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">{fill(t.intro, v)}</p>
        {notice && <div className="mx-auto mt-8 max-w-3xl">{notice}</div>}
      </section>

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <PlanCards locale={locale} className="mt-14" />
      </div>

      {/* Every difference */}
      <section id="compare" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-24 sm:px-8 sm:pt-32">
        <Heading title={t.compareTitle} />
        <div className="mt-12">
          <CompareTable locale={locale} />
        </div>
      </section>

      {/* Pay once */}
      <section className="mx-auto max-w-6xl px-5 pt-24 sm:px-8 sm:pt-32">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <Heading center={false} title={t.payTitle} body={t.payBody} />
            <ol className="mt-8 space-y-5">
              {t.steps.map(([title, body], i) => (
                <li key={title} className="flex gap-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-sm font-semibold tabular-nums">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className="mt-0.5 block text-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <LicensePanel locale={locale} />
        </div>
      </section>

      {/* Where it runs */}
      <section className="mx-auto max-w-6xl px-5 pt-24 sm:px-8 sm:pt-32">
        <Heading title={t.whereTitle} />
        <ul className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-3">
          {t.where.map((p) => (
            <li key={p.name} className="rounded-[20px] border border-line bg-surface p-5">
              <p className="font-semibold">{p.name}</p>
              <p className="mt-1 text-[15px] text-muted">{fill(p.where, v)}</p>
              <p
                className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  p.soon ? "border border-line text-muted" : "bg-text text-canvas"
                }`}
              >
                {p.soon && <span className="size-1.5 rounded-full bg-[#F35733]" />}
                {p.soon ? t.soon : t.now}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Others */}
      <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-8 sm:pt-32">
        <Heading title={t.othersTitle} />
        <div className="mx-auto mt-12 max-w-4xl overflow-hidden rounded-[24px] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-text px-5 py-4 text-canvas sm:px-6">
            <p className="flex items-center gap-2 font-semibold">
              <LogoMark className="size-5" />
              Showthrough
            </p>
            <p className="text-[15px]">{fill(t.ours, v)}</p>
          </div>
          <ul className="divide-y divide-line">
            {t.others.map((o) => (
              <li key={o.name} className="grid gap-1 px-5 py-4 sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-6 sm:px-6">
                <p className="font-semibold">{o.name}</p>
                <p className="text-[15px] text-muted">{o.price}</p>
                <p className="text-[13px] text-faint">{o.who}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-center text-[13px] text-faint">
          {t.othersNote}{" "}
          <Link href="/alternatives" className="underline underline-offset-2 hover:text-text">
            {t.othersLink}
          </Link>
        </p>
        <div className="mx-auto mt-16 max-w-2xl">
          <h3 className="mb-6 text-center text-[28px] leading-tight sm:text-[34px]" style={{ letterSpacing: "-0.02em" }}>
            {t.savingsTitle}
          </h3>
          <Savings
            price={TEAM_PRICE}
            labels={{
              people: s.people,
              loomOver: fill(s.loomOver, { years: 3 }),
              oursEver: fill(s.oursEver, { name: site.name }),
              keeps: s.keeps,
              note: fill(s.note, { plan: site.loom.planName, price: `$${site.loom.perUserPerMonth}`, checked: site.loom.checked }),
            }}
          />
        </div>
      </section>

      {/* Questions */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-24 sm:px-8 sm:py-32">
        <Heading title={t.faqTitle} />
        <dl className="mt-12 divide-y divide-line border-y border-line">
          {t.faq.map(([q, a]) => (
            <div key={q} className="py-6">
              <dt className="text-[17px] font-semibold">{q}</dt>
              <dd className="mt-2 leading-relaxed text-muted">
                <Answer text={a} locale={locale} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-center text-muted">
          {t.more}{" "}
          <a href={`mailto:${site.contactEmail}`} className="font-medium text-text underline underline-offset-4">
            {site.contactEmail}
          </a>
        </p>
      </section>
    </>
  );
}



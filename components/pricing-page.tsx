import Link from "next/link";
import { PlanCards } from "@/components/home-sections";
import { Savings } from "@/components/savings";
import { CheckIcon, LogoMark, buttonClass } from "@/components/ui";
import { INDIVIDUAL_PRICE, MACS, TEAM_PRICE, UPGRADE_PRICE } from "@/lib/pricing";
import { site } from "@/lib/site";

// The full pricing page (/pricing): the plans, every difference between them, how paying once
// and the Mac licenses work, what others charge, and the questions people ask before buying.

function Heading({ title, body, center = true }: { title: string; body?: React.ReactNode; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-3xl text-center" : "max-w-xl"}>
      <h2 className="text-[36px] leading-[1.05] sm:text-[48px]" style={{ letterSpacing: "-0.025em" }}>
        {title}
      </h2>
      {body && <p className={`mt-4 text-lg leading-relaxed text-muted ${center ? "mx-auto max-w-2xl" : ""}`}>{body}</p>}
    </div>
  );
}

/* ---------- Every difference ---------- */

type Cell = string | boolean;
const COMPARE: { group: string; rows: { label: string; cells: [Cell, Cell, Cell] }[] }[] = [
  {
    group: "The plan",
    rows: [
      { label: "Price", cells: ["$0", `$${INDIVIDUAL_PRICE} once`, `$${TEAM_PRICE} once`] },
      { label: "How long it lasts", cells: ["Forever", "Forever", "Forever"] },
      { label: "Every future update", cells: [true, true, true] },
      { label: "People", cells: ["You", "You", "Your whole team"] },
    ],
  },
  {
    group: "Recording and sharing",
    rows: [
      { label: "Recordings", cells: ["Unlimited, any length", "Unlimited, any length", "Unlimited, any length"] },
      { label: "Instant, Studio and Screenshot modes", cells: [true, true, true] },
      { label: "Share link the moment you stop", cells: [true, true, true] },
      { label: "Download as MP4", cells: [true, true, true] },
      { label: "Where videos live", cells: ["Your Cloudflare", "Your Cloudflare", "Your Cloudflare"] },
    ],
  },
  {
    group: "Paid features",
    rows: [
      { label: "Comments, reactions and views", cells: [false, true, true] },
      { label: "Live notifications", cells: [false, true, true] },
      { label: "AI captions, titles and summaries", cells: [false, true, true] },
      { label: "Edit, trim and cut videos", cells: [false, true, true] },
      { label: "Upload your own videos", cells: [false, true, true] },
      { label: "Folders and buttons under videos", cells: [false, true, true] },
      { label: "Hide “Recorded with Showthrough”", cells: [false, true, true] },
    ],
  },
  {
    group: "Team and Mac",
    rows: [
      { label: "Team members", cells: [false, false, "Unlimited"] },
      { label: "Shared library", cells: [false, false, true] },
      { label: "Mac licenses (app coming soon)", cells: [false, String(MACS.individual), String(MACS.team)] },
    ],
  },
];

function CellView({ value }: { value: Cell }) {
  if (value === true)
    return (
      <span className="mx-auto grid size-6 place-items-center rounded-full bg-text text-canvas" aria-label="Included">
        <CheckIcon className="size-3.5" />
      </span>
    );
  if (value === false) return <span className="mx-auto block h-0.5 w-3.5 rounded-full bg-current opacity-30" aria-label="Not included" />;
  return <span>{value}</span>;
}

function CompareTable() {
  const plans = [
    { name: "Free", href: "/start", cta: "Start free", primary: false },
    { name: "Individual", href: "/buy", cta: `Buy for $${INDIVIDUAL_PRICE}`, primary: true },
    { name: "Team", href: "/buy?plan=team", cta: `Buy for $${TEAM_PRICE}`, primary: false },
  ];
  return (
    <div className="overflow-x-auto rounded-[24px] border border-line bg-surface">
      <table className="w-full min-w-[720px] border-collapse text-left text-[14px]">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 w-[34%] bg-surface p-5" />
            {plans.map((p) => (
              <th key={p.name} scope="col" className="p-5 text-center align-bottom">
                <p className="text-[16px] font-semibold">{p.name}</p>
                <a href={p.href} className={buttonClass(p.primary ? "primary" : "secondary", "sm", "mt-3 w-full max-w-[11rem]")}>
                  {p.cta}
                </a>
              </th>
            ))}
          </tr>
        </thead>
        {COMPARE.map((g) => (
          <tbody key={g.group}>
            <tr className="border-t border-line bg-sunken/50">
              <th colSpan={4} scope="colgroup" className="sticky left-0 px-5 py-3 text-[13px] font-semibold text-muted">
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
                    <CellView value={c} />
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

/* ---------- Pay once ---------- */

function LicensePanel() {
  return (
    <div aria-hidden className="rounded-[24px] border border-line bg-surface p-5 shadow-pop sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <LogoMark className="size-5" />
          Mac licenses
        </p>
        <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">Team</span>
      </div>
      <div className="mt-5 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-control border border-line bg-canvas px-3.5 py-2.5 font-mono text-[14px] tracking-wide">
          ••••-••••-••••-7F3K
        </code>
        <span className={buttonClass("primary", "md")}>Copy</span>
      </div>
      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="text-muted">Macs</span>
        <span className="tabular-nums font-medium">3 of {MACS.team} used</span>
      </div>
      <div className="mt-2 flex gap-1">
        {Array.from({ length: MACS.team }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i < 3 ? "bg-text" : "bg-sunken"}`} />
        ))}
      </div>
      <ul className="mt-5 divide-y divide-line border-t border-line text-[14px]">
        {["MacBook Air", "Studio Mac", "Riya’s MacBook Pro"].map((mac, i) => (
          <li key={mac} className="flex items-center justify-between py-3">
            <span>{mac}</span>
            <span className="text-muted">{i === 0 ? "This Mac" : "Active"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STEPS = [
  { title: "Pay once", body: "Checkout takes a minute. No subscription, nothing to renew." },
  { title: "Your key arrives by email", body: "It’s also in your dashboard, under Mac licenses." },
  { title: "Enter it in the Mac app", body: "When the app launches, paste the key and that Mac is ready. Moving to a new Mac frees a license." },
];

/* ---------- Others ---------- */

const OTHERS: { name: string; price: string; who: string }[] = [
  { name: "Loom", price: "$18 per person a month (Business)", who: "Every person, every month" },
  { name: "Cap", price: "$12 per person a month (Pro), or $58 once per person for the desktop app", who: "Every person" },
  { name: "Screen Studio", price: "$29 a month, or $9 a month billed yearly", who: "Every person, every month" },
  { name: "ScreenCharm", price: "$79 once, Mac only", who: "Every person" },
];

/* ---------- Questions ---------- */

const QUESTIONS: { q: string; a: React.ReactNode }[] = [
  {
    q: "Is it really a one-time payment?",
    a: `Yes. Pay $${INDIVIDUAL_PRICE} or $${TEAM_PRICE} once and keep it for good, with every future update. There’s no subscription and nothing renews.`,
  },
  {
    q: "What’s the difference between Individual and Team?",
    a: `Both have every feature. Individual is for one person and comes with ${MACS.individual} Mac licenses. Team adds unlimited team members in one shared library and comes with ${MACS.team} Mac licenses.`,
  },
  {
    q: "Can I move from Individual to Team later?",
    a: `Yes. Pay $${UPGRADE_PRICE} once, from Billing or the team page, and your team turns on straight away. You also get ${MACS.upgrade} more Mac licenses.`,
  },
  {
    q: "What counts as a Mac license?",
    a: "One Mac with the Showthrough app activated on it. Deactivate a Mac to move its license to a new one. The Chrome extension doesn’t use licenses: it works on any computer.",
  },
  {
    q: "When is the Mac app coming?",
    a: "Soon. Your license key works the day it launches, and it comes with every paid plan at no extra cost.",
  },
  {
    q: "I bought before Individual and Team existed. What do I have?",
    a: "Everything you had, including team members. Your Mac licenses arrive when the Mac app launches.",
  },
  {
    q: "Do people on my team pay anything?",
    a: "No. On Team, everyone you invite records into your shared library at no extra cost.",
  },
  {
    q: "Will Cloudflare charge me?",
    a: "Not for most people. Cloudflare’s free plan includes 10 GB of storage. Past that, Cloudflare bills your own account about $0.015 per GB a month. We never charge for storage.",
  },
  {
    q: "Can I get a refund?",
    a: (
      <>
        Yes, within 7 days of buying. Email{" "}
        <a href={`mailto:${site.contactEmail}`} className="underline underline-offset-2 hover:text-text">
          {site.contactEmail}
        </a>{" "}
        from the address you bought with.
      </>
    ),
  },
];

export const pricingQuestions = QUESTIONS.map((item) => ({ q: item.q, a: typeof item.a === "string" ? item.a : `Yes, within 7 days of buying. Email ${site.contactEmail} from the address you bought with.` }));

/* ---------- The page ---------- */

export function PricingPage({ notice }: { notice?: React.ReactNode }) {
  return (
    <>
      {/* Intro */}
      <section className="mx-auto max-w-6xl px-5 pt-16 text-center sm:px-8 sm:pt-24">
        <p className="inline-flex items-center rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium">Pricing</p>
        <h1 className="mx-auto mt-5 max-w-3xl text-[48px] leading-[1.02] sm:text-[72px]" style={{ letterSpacing: "-0.03em" }}>
          Pay once. Keep it for good.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">
          Free forever to record and share. Pay once for every feature: ${INDIVIDUAL_PRICE} for you, or ${TEAM_PRICE} for your whole team. Every
          future update included.
        </p>
        {notice && <div className="mx-auto mt-8 max-w-3xl">{notice}</div>}
      </section>

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <PlanCards className="mt-14" />
      </div>

      {/* Every difference */}
      <section id="compare" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-24 sm:px-8 sm:pt-32">
        <Heading title="Compare every plan." />
        <div className="mt-12">
          <CompareTable />
        </div>
      </section>

      {/* Pay once */}
      <section className="mx-auto max-w-6xl px-5 pt-24 sm:px-8 sm:pt-32">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <Heading center={false} title="Pay once. And it’s yours." body="No account to keep paying for. One payment unlocks the web app now and the Mac app when it arrives." />
            <ol className="mt-8 space-y-5">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-sm font-semibold tabular-nums">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block font-semibold">{s.title}</span>
                    <span className="mt-0.5 block text-muted">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <LicensePanel />
        </div>
      </section>

      {/* Where it runs */}
      <section className="mx-auto max-w-6xl px-5 pt-24 sm:px-8 sm:pt-32">
        <Heading title="Every computer. Every viewer." />
        <ul className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-3">
          {[
            { name: "Chrome extension", where: "Mac, Windows, Linux and ChromeOS", state: "Available now" },
            { name: "Mac app", where: `${MACS.individual} Macs on Individual, ${MACS.team} on Team`, state: "Coming soon" },
            { name: "Watching", where: "Any browser or phone, no account", state: "Available now" },
          ].map((p) => (
            <li key={p.name} className="rounded-[20px] border border-line bg-surface p-5">
              <p className="font-semibold">{p.name}</p>
              <p className="mt-1 text-[15px] text-muted">{p.where}</p>
              <p
                className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  p.state === "Coming soon" ? "border border-line text-muted" : "bg-text text-canvas"
                }`}
              >
                {p.state === "Coming soon" && <span className="size-1.5 rounded-full bg-[#F35733]" />}
                {p.state}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Others */}
      <section className="mx-auto max-w-6xl px-4 pt-24 sm:px-8 sm:pt-32">
        <Heading title="Other recorders. Every month, every person." />
        <div className="mx-auto mt-12 max-w-4xl overflow-hidden rounded-[24px] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-text px-5 py-4 text-canvas sm:px-6">
            <p className="flex items-center gap-2 font-semibold">
              <LogoMark className="size-5" />
              Showthrough
            </p>
            <p className="text-[15px]">
              Free, or ${INDIVIDUAL_PRICE} once, or ${TEAM_PRICE} once for your whole team
            </p>
          </div>
          <ul className="divide-y divide-line">
            {OTHERS.map((o) => (
              <li key={o.name} className="grid gap-1 px-5 py-4 sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-6 sm:px-6">
                <p className="font-semibold">{o.name}</p>
                <p className="text-[15px] text-muted">{o.price}</p>
                <p className="text-[13px] text-faint">{o.who}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-center text-[13px] text-faint">
          From each company’s pricing page, December 2026.{" "}
          <Link href="/alternatives" className="underline underline-offset-2 hover:text-text">
            See full comparisons
          </Link>
        </p>
        <div className="mx-auto mt-16 max-w-2xl">
          <h3 className="mb-6 text-center text-[28px] leading-tight sm:text-[34px]" style={{ letterSpacing: "-0.02em" }}>
            What your team saves compared to Loom
          </h3>
          <Savings price={TEAM_PRICE} />
        </div>
      </section>

      {/* Questions */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-24 sm:px-8 sm:py-32">
        <Heading title="Questions. Answered." />
        <dl className="mt-12 divide-y divide-line border-y border-line">
          {QUESTIONS.map((item) => (
            <div key={item.q} className="py-6">
              <dt className="text-[17px] font-semibold">{item.q}</dt>
              <dd className="mt-2 leading-relaxed text-muted">{item.a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-center text-muted">
          Something else?{" "}
          <a href={`mailto:${site.contactEmail}`} className="font-medium text-text underline underline-offset-4">
            {site.contactEmail}
          </a>
        </p>
      </section>
    </>
  );
}

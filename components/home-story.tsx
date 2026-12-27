import Image from "next/image";
import { CheckIcon, LogoMark, buttonClass } from "@/components/ui";
import { AppleIcon } from "@/components/site-nav";
import { MACS, MAC_DOWNLOAD_URL, MAC_PRICE } from "@/lib/pricing";
import { macAsset } from "@/lib/mac-assets";
import { site } from "@/lib/site";
import { type Locale, fill } from "@/lib/i18n";
import { landingCopy } from "@/lib/i18n/landing";

// Home page, every language (words in lib/i18n/landing.ts): how Showthrough compares with the big names, a note from the founder,
// and the Mac app. Black and white; every colour comes from theme tokens.

function Heading({ eyebrow, title, body }: { eyebrow?: string; title: string; body?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {eyebrow && (
        <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-text shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          {eyebrow}
        </p>
      )}
      <h2 className="mt-5 text-balance text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
        {title}
      </h2>
      {body && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">{body}</p>}
    </div>
  );
}

/* ---------- Comparison ---------- */

type Cell = string | boolean;
const TOOLS = ["Showthrough", "Loom", "Cap", "Screen Studio", "ScreenCharm"] as const;
// The rows (checked on each tool's own pricing page, December 2026) are in lib/i18n/landing.ts.

function CellView({ value, ours, yes, no }: { value: Cell; ours: boolean; yes: string; no: string }) {
  if (value === true)
    return (
      <span className={`mx-auto grid size-6 place-items-center rounded-full ${ours ? "bg-canvas text-text" : "bg-text text-canvas"}`} aria-label={yes}>
        <CheckIcon className="size-3.5" />
      </span>
    );
  if (value === false)
    return (
      <span className="mx-auto block h-0.5 w-3.5 rounded-full bg-current opacity-30" aria-label={no} />
    );
  return <span>{value}</span>;
}

export function Comparison({ locale = "en" }: { locale?: Locale }) {
  const t = landingCopy(locale).compare;
  const ROWS = t.rows;
  return (
    <section id="compare" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-24 sm:px-8 sm:pt-32">
      <Heading title={t.title} body={t.body} />
      <div className="mt-12 overflow-x-auto rounded-[24px] border border-line bg-surface sm:mt-14">
        <table className="w-full min-w-[780px] sm:min-w-[860px] border-collapse text-left text-[14px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 w-[120px] bg-surface p-4 sm:w-[200px] sm:p-5" />
              {TOOLS.map((t, i) => (
                <th key={t} scope="col" className={`p-4 text-center text-[15px] sm:p-5 font-semibold ${i === 0 ? "bg-text text-canvas" : ""}`}>
                  {i === 0 ? (
                    <span className="inline-flex items-center gap-2">
                      <LogoMark className="size-5" />
                      {t}
                    </span>
                  ) : (
                    t
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th scope="row" className="sticky left-0 z-10 bg-surface p-4 text-[13px] font-medium text-text sm:p-5 sm:text-[14px]">
                  {row.label}
                </th>
                {row.cells.map((c, i) => (
                  <td
                    key={i}
                    className={`p-4 text-center leading-snug sm:p-5 ${
                      i === 0 ? "bg-text font-medium text-canvas" : "text-muted"
                    }`}
                  >
                    <CellView value={c} ours={i === 0} yes={t.yes} no={t.no} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-center text-[13px] text-faint">{t.note}</p>
    </section>
  );
}

/* ---------- Founder note ---------- */

function Avatar() {
  return (
    <Image
      src="/harsh.jpg"
      alt="Harsh"
      width={28}
      height={28}
      className="mx-0.5 inline-block size-7 -translate-y-px rounded-full object-cover align-middle ring-2 ring-surface"
    />
  );
}

/** A product's logo and name in the text, like the photo and name at the start. */
function Chip({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <span className="mx-0.5 inline-block -translate-y-px align-middle">{icon}</span> <b>{children}</b>
    </>
  );
}

/** Founder note text: **bold**, and {avatar}, {loom}, {showthrough} for the photo and logos. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\{avatar\}|\{loom\}|\{showthrough\}|\*\*[^*]+\*\*)/).map((part, i) => {
        if (part === "{avatar}") return <Avatar key={i} />;
        if (part === "{loom}")
          return (
            <Chip key={i} icon={<Image src="/loom.png" alt="" width={24} height={24} className="size-6 rounded-[6px]" />}>
              Loom
            </Chip>
          );
        if (part === "{showthrough}")
          return (
            <Chip key={i} icon={<LogoMark className="size-6" />}>
              Showthrough
            </Chip>
          );
        if (part.startsWith("**")) return <b key={i}>{part.slice(2, -2)}</b>;
        return part;
      })}
    </>
  );
}

export function FounderNote({ locale = "en" }: { locale?: Locale }) {
  const t = landingCopy(locale).founder;
  return (
    <section id="story" className="mx-auto max-w-2xl scroll-mt-20 px-5 pt-24 sm:px-8 sm:pt-32">
      <h2 className="text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
        {t.title}
      </h2>
      <div className="mt-8 space-y-5 text-[17px] leading-[1.75] text-muted [&_b]:font-semibold [&_b]:text-text">
        {t.paras.map((p) => (
          <p key={p}>
            <Rich text={p} />
          </p>
        ))}
        <p>
          <Rich text={t.listIntro} />
        </p>
        <ol className="list-decimal space-y-3 pl-6 marker:font-semibold marker:text-text">
          {t.principles.map(([head, body]) => (
            <li key={head}>
              <b>{head}</b> {body}
            </li>
          ))}
        </ol>
        <p>
          {t.email}{" "}
          <a href={`mailto:${site.contactEmail}`} className="font-medium text-text underline underline-offset-4">
            {site.contactEmail}
          </a>
          .
        </p>
        <div className="flex items-center gap-3.5 pt-4">
          <Image src="/harsh.jpg" alt="" width={56} height={56} className="size-14 rounded-full object-cover" />
          <div className="leading-tight">
            <p className="text-[22px] italic text-text" style={{ fontFamily: "var(--font-display)" }}>
              Harsh Rawat
            </p>
            <p className="mt-0.5 text-[14px]">{t.role}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Mac app ---------- */

/** The Mac app's 3D MacBook clip (assets.showthrough.com), shown on the home page and on /mac. */
export const MAC_MOCKUP_CLIP = macAsset("perfect-size-mac-recording.mp4");

// Small marks for the Mac features, drawn as plain line icons.
const MAC_ICONS = [
  // 3D mockup: a laptop
  <path key="a" d="M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5V15H5zM3 17h18l-1 2H4z" />,
  // Zoom: a magnifier with plus
  <path key="b" d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zm0 3.5v6M7.5 10.5h6M15.5 15.5 20 20" />,
  // Captions: a box with lines
  <path key="c" d="M4 6h16v12H4zM7 13h4M13 13h4M7 16h7" />,
  // Screenshot: corners and an arrow
  <path key="d" d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 15l6-6m0 0h-4m4 0v4" />,
  // Any window: two windows
  <path key="e" d="M3 5h12v9H3zM9 10h12v9H9z" />,
  // Clean: a sparkle
  <path key="f" d="M12 3c.7 4.4 2.6 6.3 7 7-4.4.7-6.3 2.6-7 7-.7-4.4-2.6-6.3-7-7 4.4-.7 6.3-2.6 7-7z" />,
];

export function MacComingSoon({ locale = "en" }: { price?: number; locale?: Locale }) {
  const t = landingCopy(locale).mac;
  return (
    <section id="mac" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-8 sm:py-32">
      <div className="mx-auto max-w-3xl text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <AppleIcon className="size-[13px] -mt-px" />
          {t.eyebrow}
        </p>
        <h2 className="mt-5 text-balance text-[40px] leading-[1.04] sm:text-[60px]" style={{ letterSpacing: "-0.025em" }}>
          {t.title}
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">{t.body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href={MAC_DOWNLOAD_URL} className={buttonClass("primary", "lg", "gap-2 px-7")}>
            <AppleIcon className="size-[18px] -mt-0.5" />
            {t.download}
          </a>
          <a href="/mac" className={buttonClass("secondary", "lg", "px-7")}>
            {t.button}
          </a>
        </div>
        <p className="mt-4 text-sm text-muted">{fill(t.note, { mac: MAC_PRICE, ind: MACS.individual, team: MACS.team, business: MACS.business })}</p>
      </div>

      {/* The Mac app's 3D MacBook, as recorded. */}
      <div className="relative mt-14 sm:mt-16">
        <div aria-hidden className="absolute inset-x-0 -inset-y-10 -z-10 sm:-inset-x-6 rounded-[48px] bg-[radial-gradient(60%_60%_at_50%_45%,rgb(243_87_51/0.16),transparent_70%)] blur-2xl" />
        <div className="overflow-hidden rounded-[24px] border border-line bg-canvas shadow-[0_50px_100px_-50px_rgb(0_0_0/0.55)]" style={{ aspectRatio: "16 / 9" }}>
          <video
            src={MAC_MOCKUP_CLIP}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
            aria-label="A screen recording shown on a 3D MacBook in the Showthrough Mac app"
            className="pointer-events-none block size-full object-cover"
          />
        </div>
      </div>

      <ul className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {t.features.map(([title, body], i) => (
          <li key={title} className="flex gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-line bg-surface text-text">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
                {MAC_ICONS[i % MAC_ICONS.length]}
              </svg>
            </span>
            <div>
              <p className="text-[16px] font-semibold">{title}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

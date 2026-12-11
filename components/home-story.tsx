import Image from "next/image";
import { CheckIcon, LogoMark, buttonClass } from "@/components/ui";
import { MacCountdownBig, MacTag } from "@/components/mac-countdown";
import { MACS } from "@/lib/pricing";
import { site } from "@/lib/site";
import { type Locale, fill } from "@/lib/i18n";
import { landingCopy } from "@/lib/i18n/landing";

// Home page, every language (words in lib/i18n/landing.ts): how Showthrough compares with the big names, a note from the founder,
// and the Mac app that's coming. Black and white; every colour comes from theme tokens.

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

/* ---------- Mac app, coming soon ---------- */

export function MacComingSoon({ price, locale = "en" }: { price: number; locale?: Locale }) {
  const t = landingCopy(locale).mac;
  return (
    <section id="mac" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-8 sm:py-32">
      <div className="relative isolate overflow-hidden rounded-[32px] border border-line bg-surface px-6 py-16 sm:px-12 sm:py-20">
        {/* Dot grid, fading out towards the edges */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 text-text opacity-[0.22]"
          style={{
            backgroundImage: "radial-gradient(currentColor 1.2px, transparent 1.3px)",
            backgroundSize: "20px 20px",
            maskImage: "radial-gradient(ellipse 75% 70% at 50% 45%, #000 30%, transparent 80%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 70% at 50% 45%, #000 30%, transparent 80%)",
          }}
        />
        <div className="text-center">
          <MacTag soon={t.soon} available={t.available} />
        </div>
        <Heading title={t.title} body={t.body} />
        <div className="text-center">
          <MacCountdownBig live={t.live} labels={t.units} timer={t.timer} />
        </div>

        {/* The Mac app in use, in the same frame as before */}
        <div className="mx-auto mt-12 max-w-3xl overflow-hidden rounded-[18px] border border-line bg-canvas shadow-[0_40px_80px_-40px_rgb(0_0_0/0.45)] sm:mt-14">
          <video
            src="https://assets.showthrough.com/landing%20page/mac-coming-soon.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
            aria-hidden
            className="pointer-events-none block h-auto w-full"
          />
        </div>

        <ul className="mx-auto mt-12 grid max-w-3xl gap-4 text-left sm:grid-cols-3">
          {t.features.map(([title, body]) => ({ t: title, b: body })).map((f) => (
            <li key={f.t} className="rounded-[16px] border border-line bg-surface/80 p-4 backdrop-blur">
              <span className="grid size-7 place-items-center rounded-full bg-text text-canvas">
                <CheckIcon className="size-3.5" />
              </span>
              <p className="mt-3 text-[15px] font-semibold">{f.t}</p>
              <p className="mt-1 text-[14px] leading-snug text-muted">{f.b}</p>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <a href="#pricing" className={buttonClass("primary", "lg")}>
            {t.button}
          </a>
          <p className="text-sm text-muted">{fill(t.note, { ind: MACS.individual, price, team: MACS.team })}</p>
        </div>
      </div>
    </section>
  );
}

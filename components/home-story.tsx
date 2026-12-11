import Image from "next/image";
import { CheckIcon, LogoMark, buttonClass } from "@/components/ui";
import { MacCountdownBig, MacTag } from "@/components/mac-countdown";
import { MACS } from "@/lib/pricing";
import { site } from "@/lib/site";

// Home page (English): how Showthrough compares with the big names, a note from the founder,
// and the Mac app that's coming. Black and white; every colour comes from theme tokens.

function Heading({ eyebrow, title, body }: { eyebrow?: string; title: string; body?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {eyebrow && (
        <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-text shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          {eyebrow}
        </p>
      )}
      <h2 className="mt-5 text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
        {title}
      </h2>
      {body && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">{body}</p>}
    </div>
  );
}

/* ---------- Comparison ---------- */

type Cell = string | boolean;
const TOOLS = ["Showthrough", "Loom", "Cap", "Screen Studio", "ScreenCharm"] as const;
// Checked on each tool's own pricing page, December 2026.
const ROWS: { label: string; cells: Cell[] }[] = [
  { label: "Price", cells: ["Free, or pay once", "$18 per person, every month", "$12 per person a month (Pro)", "$29 a month, or $9 a month yearly", "$79 once"] },
  { label: "Free plan", cells: ["No video or time limit", "25 videos, 5 minutes each", "25 links a month, 5 minutes each", false, "Free to try"] },
  { label: "Your whole team, one price", cells: [true, false, false, false, false] },
  { label: "Where videos live", cells: ["Your own Cloudflare", "Loom’s servers", "Cap’s cloud, or your own S3", "Your Mac; links on their servers", "Your Mac; links on their servers"] },
  { label: "Share link the moment you stop", cells: [true, true, true, true, true] },
  { label: "Auto zoom, backgrounds, smooth cursor", cells: [true, false, true, true, true] },
  { label: "Works on", cells: ["Chrome on any computer, Mac app soon", "Chrome, Mac, Windows, phones", "Mac, Windows, Linux", "Mac only", "Mac only"] },
];

function CellView({ value, ours }: { value: Cell; ours: boolean }) {
  if (value === true)
    return (
      <span className={`mx-auto grid size-6 place-items-center rounded-full ${ours ? "bg-canvas text-text" : "bg-text text-canvas"}`} aria-label="Yes">
        <CheckIcon className="size-3.5" />
      </span>
    );
  if (value === false)
    return (
      <span className="mx-auto block h-0.5 w-3.5 rounded-full bg-current opacity-30" aria-label="No" />
    );
  return <span>{value}</span>;
}

export function Comparison() {
  return (
    <section id="compare" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-24 sm:px-8 sm:pt-32">
      <Heading title="How Showthrough compares." body="The tools people usually weigh it against, side by side." />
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
                    <CellView value={c} ours={i === 0} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-center text-[13px] text-faint">Prices from each company’s own pricing page, December 2026. Loom’s is the monthly price for its Business plan.</p>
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

/** A product name as a small chip in the text, with its logo when there is one. */
function Chip({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <span
      className={`mx-0.5 inline-flex -translate-y-px items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pr-2.5 align-middle text-[15px] font-semibold leading-6 text-text ${icon ? "pl-1.5" : "pl-2.5"}`}
    >
      {icon}
      {children}
    </span>
  );
}

export function FounderNote() {
  return (
    <section id="story" className="mx-auto max-w-2xl scroll-mt-20 px-5 pt-24 sm:px-8 sm:pt-32">
      <h2 className="text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
        Why I built Showthrough
      </h2>
      <div className="mt-8 space-y-5 text-[17px] leading-[1.75] text-muted [&_b]:font-semibold [&_b]:text-text">
        <p>
          Hi, I&rsquo;m <Avatar /> <b>Harsh</b>. I build products on the internet.
        </p>
        <p>
          Before that, I was a freelance designer and developer, and <Chip icon={<Image src="/loom.png" alt="" width={16} height={16} className="size-4 rounded-[4px]" />}>Loom</Chip> was the tool I used most. Almost every client update was a
          video, and it saved me a lot of time.
        </p>
        <p>
          On the free plan, the <b>5-minute limit</b> meant recording two or three videos to explain one thing. So I paid. Then two or three people
          started working with me, and because Loom charges <b>per person, every month</b>, the bill kept growing.
        </p>
        <p>
          So I built{" "}
          <Chip icon={<LogoMark className="size-4" />}>Showthrough</Chip> with three things in mind:
        </p>
        <ol className="list-decimal space-y-3 pl-6 marker:font-semibold marker:text-text">
          <li>
            <b>Pay once.</b> One price, even for your whole team. No seats, no monthly bill.
          </li>
          <li>
            <b>Your videos stay yours.</b> They live in your own Cloudflare account, not on my servers. Even if you stop using Showthrough, they stay.
          </li>
          <li>
            <b>Free with no limits that get in your way.</b> No video limit and no time limit, so one explanation is one video.
          </li>
        </ol>
        <p>
          Oh, and I read every email myself:{" "}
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
            <p className="mt-0.5 text-[14px]">Founder of Showthrough</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Mac app, coming soon ---------- */

export function MacComingSoon({ price }: { price: number }) {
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
          <MacTag />
        </div>
        <Heading
          title="Showthrough for Mac."
          body="Record any app, not just Chrome. Your camera and controls float above everything, and the link is ready the moment you stop."
        />
        <div className="text-center">
          <MacCountdownBig />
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
          {[
            { t: "Any app, any window", b: "Record the whole screen, one window or just an area." },
            { t: "Share or keep it local", b: "Upload to your Cloudflare as you talk, or save an MP4 on your Mac." },
            { t: "One shortcut", b: "Start, stop and share without leaving what you’re doing." },
          ].map((f) => (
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
            See pricing
          </a>
          <p className="text-sm text-muted">
            Every paid plan comes with Mac licenses: {MACS.individual} with Individual (${price}), {MACS.team} with Team.
          </p>
        </div>
      </div>
    </section>
  );
}

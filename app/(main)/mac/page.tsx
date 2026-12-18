import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/home-sections";
import { JsonLd } from "@/components/json-ld";
import { MacCountdownPill } from "@/components/mac-countdown";
import { SiteNav } from "@/components/site-nav";
import { CheckIcon, buttonClass } from "@/components/ui";
import { INDIVIDUAL_PRICE, MACS, MAC_PRICE, TEAM_PRICE } from "@/lib/pricing";
import { breadcrumbSchema } from "@/lib/schema";
import { site } from "@/lib/site";

// The Mac app's own landing page, with its own plan: the Mac app by itself, paid once
// (/buy?plan=mac). English only for now.

export const metadata: Metadata = {
  title: `Showthrough for Mac: screen recorder, $${MAC_PRICE} once`,
  description: `Record any app on your Mac with your camera, mic and computer sound. Share a link the second you stop, or keep the video on your Mac. $${MAC_PRICE} once, no subscription.`,
  alternates: { canonical: "/mac" },
};

const BUY = "/buy?plan=mac";
const WALL = "/studio/wallpapers";

/* ---------- Small pieces ---------- */

function Scene({ wallpaper, children }: { wallpaper: string; children: React.ReactNode }) {
  return (
    <div className="relative isolate aspect-[4/3] overflow-hidden rounded-[22px] border border-line bg-sunken shadow-[0_30px_60px_-36px_rgb(0_0_0/0.4)]">
      <Image src={`${WALL}/${wallpaper}.jpg`} alt="" fill sizes="(min-width: 1024px) 520px, 100vw" className="-z-10 object-cover" />
      {children}
    </div>
  );
}

function Feature({ title, follow, body, points, flip, children }: { title: string; follow: string; body: string; points: string[]; flip?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={flip ? "lg:order-2" : ""}>
        <h2 className="text-balance text-[34px] leading-[1.06] sm:text-[44px]" style={{ letterSpacing: "-0.025em" }}>
          {title} <span className="text-faint">{follow}</span>
        </h2>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{body}</p>
        <ul className="mt-6 space-y-2.5">
          {points.map((p) => (
            <li key={p} className="flex gap-3 text-[15px]">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-text text-canvas">
                <CheckIcon className="size-3" />
              </span>
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div>{children}</div>
    </div>
  );
}

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="grid h-9 min-w-9 place-items-center rounded-[9px] border border-line bg-surface px-2 font-sans text-[15px] font-semibold shadow-[0_2px_0_rgb(0_0_0/0.08)]">{children}</kbd>
);

/* ---------- Content ---------- */

const more: [string, string][] = [
  ["Captions, made on your Mac", "Your voice becomes captions on the Mac itself. Pick a style and they follow word by word."],
  ["Draw while you record", "Circle a button or underline a number. In Studio, drawings zoom along with the screen."],
  ["A 3D MacBook frame", "Show your recording on a MacBook that moves. Steer it with your iPhone if you like."],
  ["Smooth cursor, soft backgrounds", "The cursor glides, clicks get a ring, and the screen sits on a wallpaper or a colour."],
  ["Works with AI agents", "Let Claude or another agent start and stop recordings for you. You stay in control: ask each time, allow, or off."],
  ["Uploads that don't get lost", "Wi-Fi drops or the Mac sleeps? Uploads retry and pick up where they stopped."],
];

const included = [
  "The full Mac app: instant recording and the Studio editor",
  `A license key for ${MACS.mac} Mac`,
  "Share links (with your own free Cloudflare) or MP4 files on your Mac",
  "Every future update",
];

const faqs: { group: string; items: [string, React.ReactNode, string][] }[] = [
  {
    group: "Using the Mac app",
    items: [
      [
        "Do I need a Showthrough account or Cloudflare?",
        "To save videos on your Mac, no: nothing is uploaded and no storage is needed. To get share links, connect a free Showthrough account with your own free Cloudflare, and videos upload there while you record.",
        "To save videos on your Mac, no. To get share links, connect a free Showthrough account with your own free Cloudflare.",
      ],
      [
        "Where do my videos go?",
        "Only where you send them: a folder on your Mac, or the storage in your own Cloudflare account. They never sit on our servers.",
        "A folder on your Mac, or the storage in your own Cloudflare account. Never our servers.",
      ],
      ["What can I record?", "Your whole screen, one window, or part of the screen, with your camera, your microphone and the computer's sound.", "Your whole screen, one window, or part of the screen, with camera, microphone and computer sound."],
    ],
  },
  {
    group: "Compatibility",
    items: [
      ["Which Macs does it run on?", "Any Mac with macOS 14 (Sonoma) or later.", "Any Mac with macOS 14 (Sonoma) or later."],
      ["Is there a Windows app?", "Not yet. On Windows, the free Chrome extension records your screen from the browser.", "Not yet. On Windows, use the free Chrome extension."],
    ],
  },
  {
    group: "Pricing and licenses",
    items: [
      [`What does $${MAC_PRICE} get me?`, `The Mac app on ${MACS.mac} Mac, with every future update. You pay once. There is no subscription.`, `The Mac app on ${MACS.mac} Mac, with every future update. One payment, no subscription.`],
      [
        "I already bought Individual or Team. Do I need this?",
        <>
          No. Individual comes with {MACS.individual} Mac licenses and Team with {MACS.team}. Your keys are under{" "}
          <Link href="/dashboard/mac" className="underline underline-offset-2">
            Mac licenses
          </Link>{" "}
          in your dashboard.
        </>,
        `No. Individual comes with ${MACS.individual} Mac licenses and Team with ${MACS.team}.`,
      ],
      [
        "Does it unlock the paid features on the website?",
        <>
          No, this plan is the Mac app only. Comments, view counts, folders, teams and the rest come with{" "}
          <Link href="/pricing" className="underline underline-offset-2">
            Individual (${INDIVIDUAL_PRICE}) or Team (${TEAM_PRICE})
          </Link>
          , which also include Mac licenses.
        </>,
        `No, this plan is the Mac app only. Those come with Individual ($${INDIVIDUAL_PRICE}) or Team ($${TEAM_PRICE}), which also include Mac licenses.`,
      ],
      ["Can I move it to a new Mac?", "Yes. Moving to a new Mac frees the license up for it.", "Yes. Moving to a new Mac frees the license up."],
    ],
  },
];

export default async function MacPage({ searchParams }: PageProps<"/mac">) {
  const params = await searchParams;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "SoftwareApplication",
              name: "Showthrough for Mac",
              operatingSystem: "macOS 14 or later",
              applicationCategory: "MultimediaApplication",
              url: `${site.url}/mac`,
              offers: { "@type": "Offer", price: MAC_PRICE, priceCurrency: "USD" },
            },
            breadcrumbSchema([["Mac app", "/mac"]]),
            {
              "@type": "FAQPage",
              mainEntity: faqs.flatMap((g) => g.items).map(([q, , text]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text } })),
            },
          ],
        }}
      />
      <div className="sky">
        <SiteNav />
      </div>
      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20">
          {params.error !== undefined && (
            <p role="status" className="mb-8 rounded-control border border-line bg-surface px-5 py-4 text-[15px]">
              We couldn&rsquo;t open checkout just now. Try again in a minute.
            </p>
          )}
          <MacCountdownPill label="Launches in" live="Available now" />
          <h1 className="mt-6 max-w-[14ch] text-balance text-[52px] leading-[1] sm:text-[84px]" style={{ letterSpacing: "-0.035em" }}>
            Record your Mac. Share it in a second.
          </h1>
          <p className="mt-6 max-w-xl text-xl leading-relaxed text-muted">
            A screen recorder that lives in your menu bar. Record any app with your camera and voice, then send a link or keep the file.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <a href={BUY} className={buttonClass("primary", "lg")}>
              Get it for ${MAC_PRICE}
            </a>
            <a href="#features" className={buttonClass("secondary", "lg")}>
              See what it does
            </a>
          </div>
          <p className="mt-4 text-sm text-muted">Pay once. No subscription. macOS 14 or later.</p>

          <div className="mt-14 overflow-hidden rounded-[22px] border border-line bg-canvas shadow-[0_50px_100px_-50px_rgb(0_0_0/0.5)]">
            <video
              src="https://assets.showthrough.com/landing%20page/mac-coming-soon.mp4"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              disablePictureInPicture
              aria-label="The Showthrough Mac app recording a screen"
              className="pointer-events-none block h-auto w-full"
            />
          </div>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
            Press <Key>⌥</Key>
            <Key>⇧</Key>
            <Key>S</Key> to start. Press it again to stop.
          </p>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 space-y-24 px-5 py-20 sm:space-y-32 sm:px-8 sm:py-28">
          <Feature
            title="Record anything."
            follow="Not just Chrome."
            body="Figma, Xcode, Keynote, a terminal, a game. If it's on your screen, you can record it."
            points={["The whole screen, one window, or just a part of it", "Camera, microphone and computer sound together", "Controls float above everything and stay out of the video"]}
          >
            <Scene wallpaper="alpine-sunrise-with-a-wooden-rowboat">
              <div className="absolute inset-x-[14%] inset-y-[18%] rounded-[10px] border-2 border-dashed border-white/90 bg-white/10" />
              <div className="absolute inset-x-0 bottom-5 flex justify-center gap-2 px-4">
                {["Whole screen", "One window", "Part of the screen"].map((s, i) => (
                  <span key={s} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold shadow-sm ${i === 2 ? "bg-text text-canvas" : "bg-surface/90 text-text backdrop-blur"}`}>
                    {s}
                  </span>
                ))}
              </div>
            </Scene>
          </Feature>

          <Feature
            flip
            title="Stop."
            follow="The link is already copied."
            body="Videos upload to your own Cloudflare while you talk, so there is nothing to wait for at the end. Or skip the cloud and keep an MP4."
            points={["A share link about a second after you stop", "Or save to a folder on your Mac, with nothing uploaded", "Your storage, your files: videos never sit on our servers"]}
          >
            <Scene wallpaper="golden-hour-lavender-valley-cottage">
              <div className="absolute inset-0 grid place-items-center p-6">
                <div className="w-full max-w-[340px] rounded-[16px] border border-line bg-surface p-4 shadow-[0_20px_40px_-20px_rgb(0_0_0/0.45)]">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-6 place-items-center rounded-full bg-success text-white">
                      <CheckIcon className="size-3.5" />
                    </span>
                    <p className="text-[15px] font-semibold">Link copied</p>
                  </div>
                  <p className="mt-3 truncate rounded-[9px] bg-sunken px-3 py-2 font-mono text-[13px] text-muted">showthrough.com/v/you/weekly-update</p>
                </div>
              </div>
            </Scene>
          </Feature>

          <Feature
            title="Studio mode."
            follow="It zooms so you don't have to."
            body="Record once, then polish. The editor follows your clicks with smooth zooms and lets you change the camera, the background and the cuts afterwards."
            points={["Automatic zooms on every click, all editable", "Camera in any corner, side by side or full frame, with a glass frame", "Cut, trim and export, all on your Mac"]}
          >
            <Scene wallpaper="neon-coastal-city-at-sunset">
              <div className="absolute inset-[9%] overflow-hidden rounded-[12px] border border-white/40 bg-surface shadow-[0_24px_48px_-24px_rgb(0_0_0/0.6)]">
                <div className="flex h-7 items-center gap-1.5 border-b border-line bg-sunken px-3">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="size-2 rounded-full bg-line-strong" />
                  ))}
                </div>
                <div className="space-y-2.5 p-4">
                  <div className="h-3 w-2/5 rounded-full bg-sunken" />
                  <div className="h-3 w-4/5 rounded-full bg-sunken" />
                  <div className="h-3 w-3/5 rounded-full bg-sunken" />
                  <div className="mt-4 h-16 rounded-[8px] bg-sunken" />
                </div>
              </div>
              <span className="absolute right-[13%] top-[21%] rounded-full bg-text px-2.5 py-1 text-[12px] font-semibold text-canvas">Zoom 1.8×</span>
              <div className="absolute bottom-[6%] right-[6%] size-[26%] rounded-[30%] border border-white/60 bg-white/30 p-[1.2%] shadow-[0_16px_32px_-12px_rgb(0_0_0/0.5)] backdrop-blur-md">
                <Image src="/harsh.jpg" alt="" width={160} height={160} className="size-full rounded-[27%] object-cover" />
              </div>
            </Scene>
          </Feature>
        </section>

        {/* More */}
        <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-8">
          <ul className="grid gap-x-10 gap-y-10 border-t border-line pt-14 sm:grid-cols-2 lg:grid-cols-3">
            {more.map(([title, body]) => (
              <li key={title}>
                <p className="text-[17px] font-semibold">{title}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 sm:px-8 sm:py-32">
          <h2 className="text-center text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
            Pay once. Keep it.
          </h2>
          <div className="mx-auto mt-12 max-w-md rounded-[28px] border border-line bg-surface p-7 shadow-[0_30px_60px_-40px_rgb(0_0_0/0.35)] sm:p-9">
            <p className="text-[15px] font-semibold">Showthrough for Mac</p>
            <p className="mt-4 flex items-baseline gap-2">
              <span className="text-[64px] leading-none tabular-nums" style={{ letterSpacing: "-0.03em" }}>
                ${MAC_PRICE}
              </span>
              <span className="text-muted">once</span>
            </p>
            <ul className="mt-7 space-y-3">
              {included.map((item) => (
                <li key={item} className="flex gap-3 text-[15px]">
                  <CheckIcon className="mt-0.5 size-5 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
            <a href={BUY} className={`mt-8 ${buttonClass("primary", "lg", "w-full")}`}>
              Get it for ${MAC_PRICE}
            </a>
            <p className="mt-3 text-center text-sm text-muted">macOS 14 or later</p>
          </div>
          <p className="mx-auto mt-8 max-w-md text-center text-[15px] text-muted">
            Want comments, view counts and teams on the website too?{" "}
            <Link href="/pricing" className="font-medium text-text underline underline-offset-2">
              Individual (${INDIVIDUAL_PRICE}) and Team (${TEAM_PRICE})
            </Link>{" "}
            include {MACS.individual} and {MACS.team} Mac licenses.
          </p>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 pb-28 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[40px] leading-[1.04] sm:text-[48px]" style={{ letterSpacing: "-0.025em" }}>
              Questions
            </h2>
            <a href={`mailto:${site.contactEmail}`} className={buttonClass("secondary", "sm")}>
              Ask us anything
            </a>
          </div>
          {faqs.map((group) => (
            <div key={group.group} className="mt-12">
              <h3 className="text-sm font-semibold text-muted">{group.group}</h3>
              <dl className="mt-4 divide-y divide-line border-y border-line">
                {group.items.map(([q, a]) => (
                  <div key={q} className="py-5">
                    <dt className="text-[17px] font-semibold">{q}</dt>
                    <dd className="mt-2 text-[15px] leading-relaxed text-muted">{a}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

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
  title: `Showthrough for Mac: cinematic screen recordings, $${MAC_PRICE} once`,
  description: `Record your Mac and get a polished video without editing: automatic zooms, a smooth cursor, beautiful backgrounds and your camera in a glass frame. $${MAC_PRICE} once, no subscription.`,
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

/** A looping clip of the Mac app (drop the address in `video` on a Feature to replace its drawn scene). */
function Clip({ src }: { src: string }) {
  return (
    <div className="overflow-hidden rounded-[22px] border border-line bg-canvas shadow-[0_30px_60px_-36px_rgb(0_0_0/0.4)]">
      <video src={src} autoPlay muted loop playsInline preload="metadata" disablePictureInPicture aria-hidden className="pointer-events-none block h-auto w-full" />
    </div>
  );
}

function Feature({
  title,
  follow,
  body,
  points,
  flip,
  video,
  children,
}: {
  title: string;
  follow: string;
  body: string;
  points: string[];
  flip?: boolean;
  /** A real clip, once there is one; until then the drawn scene (children) shows. */
  video?: string;
  children: React.ReactNode;
}) {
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
      <div>{video ? <Clip src={video} /> : children}</div>
    </div>
  );
}

/** A plain app window, as the recorded screen in the drawn scenes. */
function Window({ className = "" }: { className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[12px] border border-white/40 bg-surface shadow-[0_24px_48px_-24px_rgb(0_0_0/0.6)] ${className}`}>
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
  );
}

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="grid h-9 min-w-9 place-items-center rounded-[9px] border border-line bg-surface px-2 font-sans text-[15px] font-semibold shadow-[0_2px_0_rgb(0_0_0/0.08)]">{children}</kbd>
);

/* ---------- Content ---------- */

const more: [string, string][] = [
  ["Captions, made on your Mac", "Your voice becomes captions on the Mac itself. Pick a style and they follow word by word."],
  ["Draw while you record", "Circle a button or underline a number. Drawings zoom along with the screen."],
  ["Up to 4K, 60 frames a second", "Recorded sharp enough that zooming in still looks crisp."],
  ["Any shape of video", "Wide for YouTube, square or vertical for social. Change it after recording."],
  ["Share a link, or keep the file", "Export an MP4, or upload to your own Cloudflare and send a link."],
  ["Works with AI agents", "Let Claude or another agent start and stop recordings for you. You decide: ask each time, allow, or off."],
];

const included = [
  "The full Mac app: the Studio editor and instant recording",
  `A license key for ${MACS.mac} Mac`,
  "Automatic zooms, backgrounds, camera layouts, captions and the 3D MacBook",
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
          <h1 className="mt-6 max-w-[15ch] text-balance text-[52px] leading-[1] sm:text-[84px]" style={{ letterSpacing: "-0.035em" }}>
            Cinematic screen recordings. No editing.
          </h1>
          <p className="mt-6 max-w-xl text-xl leading-relaxed text-muted">
            Record your Mac the way you always do. Showthrough adds the zooms, the smooth cursor and the background, so it looks like a product video.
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

        {/* Features. Each takes a `video` once there is a clip of it; until then its drawn scene shows. */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 space-y-24 px-5 py-20 sm:space-y-32 sm:px-8 sm:py-28">
          <Feature
            title="It zooms."
            follow="So you don't have to."
            body="Every click becomes a smooth zoom to what you're showing, then eases back out. Keep them, move them, or add your own."
            points={["Automatic zooms on clicks and typing", "Change how far, how long and where, or remove one", "Zoom follows the cursor or stays on a spot"]}
          >
            <Scene wallpaper="neon-coastal-city-at-sunset">
              <Window className="absolute inset-[9%]" />
              <span className="absolute right-[13%] top-[21%] rounded-full bg-text px-2.5 py-1 text-[12px] font-semibold text-canvas">Zoom 1.8×</span>
              <span className="absolute left-[38%] top-[52%] size-12 rounded-full border-2 border-text/40 bg-text/10" />
              <svg viewBox="0 0 24 24" className="absolute left-[41%] top-[55%] size-7 drop-shadow-[0_3px_4px_rgb(0_0_0/0.35)]" aria-hidden>
                <path d="M5 3l14 8-6 1.6L10 19z" fill="#18181b" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
            </Scene>
          </Feature>

          <Feature
            flip
            title="A cursor that glides."
            follow="Even when your hand doesn't."
            body="Shaky mouse movement becomes one smooth path. Clicks get a soft ring, and the cursor can be bigger so viewers never lose it."
            points={["Smooth cursor movement, added after recording", "Click rings and a cursor size you choose", "Hide the cursor when it isn't needed"]}
          >
            <Scene wallpaper="alpine-sunrise-with-a-wooden-rowboat">
              <Window className="absolute inset-[9%]" />
              <svg viewBox="0 0 400 300" className="absolute inset-0 size-full" aria-hidden>
                <path d="M70 230 C 140 120, 220 250, 320 110" fill="none" stroke="#18181b" strokeOpacity="0.35" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
                <circle cx="320" cy="110" r="20" fill="none" stroke="#18181b" strokeOpacity="0.4" strokeWidth="2.5" />
                <path d="M314 102l22 12.5-9.5 2.5-4.5 9.5z" fill="#18181b" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </Scene>
          </Feature>

          <Feature
            title="Any background."
            follow="Not your messy desktop."
            body="Your recording sits on a wallpaper, a gradient or a colour, with rounded corners and a soft shadow. Use ours or upload your own."
            points={["Wallpapers, gradients and plain colours built in", "Padding, corner radius and shadow, all adjustable", "Crop to wide, square or vertical"]}
          >
            <Scene wallpaper="golden-hour-lavender-valley-cottage">
              <Window className="absolute inset-[13%]" />
              <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
                {["alpine-sunrise-with-a-wooden-rowboat", "golden-hour-lavender-valley-cottage", "neon-coastal-city-at-sunset"].map((w, i) => (
                  <span key={w} className={`relative size-9 overflow-hidden rounded-[9px] border-2 shadow-sm ${i === 1 ? "border-white" : "border-white/50"}`}>
                    <Image src={`${WALL}/${w}.jpg`} alt="" fill sizes="36px" className="object-cover" />
                  </span>
                ))}
              </div>
            </Scene>
          </Feature>

          <Feature
            flip
            title="You, in the frame."
            follow="Wherever you want."
            body="Your camera is recorded on its own, so you can move it, resize it or hide it later. Give it a frosted-glass frame, or go side by side with the screen."
            points={["Any corner, side by side or full frame, changed along the timeline", "Circle, rounded or smooth shapes, with a glass frame", "Shrinks out of the way when the screen zooms in"]}
          >
            <Scene wallpaper="neon-coastal-city-at-sunset">
              <Window className="absolute inset-[9%]" />
              <div className="absolute bottom-[6%] right-[6%] size-[30%] rounded-[30%] border border-white/60 bg-white/30 p-[1.4%] shadow-[0_16px_32px_-12px_rgb(0_0_0/0.5)] backdrop-blur-md">
                <Image src="/harsh.jpg" alt="" width={160} height={160} className="size-full rounded-[27%] object-cover" />
              </div>
            </Scene>
          </Feature>

          <Feature
            title="On a 3D MacBook."
            follow="That moves."
            body="Put your recording on a MacBook that drifts in and settles, like a launch video. Steer it with your iPhone to set the moves yourself."
            points={["Your screen on a 3D MacBook, lit and shadowed", "Move it with your iPhone as a remote", "The camera comes in to the screen when you zoom"]}
          >
            <Scene wallpaper="alpine-sunrise-with-a-wooden-rowboat">
              <div className="absolute inset-0 grid place-items-center" style={{ perspective: "900px" }}>
                <div className="w-[62%]" style={{ transform: "rotateX(14deg) rotateY(-22deg) rotateZ(2deg)", transformStyle: "preserve-3d" }}>
                  <div className="rounded-[10px] border-[5px] border-[#1c1c1f] bg-surface shadow-[0_30px_50px_-20px_rgb(0_0_0/0.6)]">
                    <div className="space-y-2 p-3">
                      <div className="h-2.5 w-2/5 rounded-full bg-sunken" />
                      <div className="h-2.5 w-4/5 rounded-full bg-sunken" />
                      <div className="mt-3 h-14 rounded-[6px] bg-sunken" />
                    </div>
                  </div>
                  <div className="mx-auto h-2.5 w-[108%] -translate-x-[3.7%] rounded-b-[10px] bg-gradient-to-b from-[#d4d4d8] to-[#a1a1aa]" />
                </div>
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

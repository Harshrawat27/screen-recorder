import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/home-sections";
import { JsonLd } from "@/components/json-ld";
import { ClipCard, ClipSection, EditorTour, ModeShowcase } from "@/components/mac-landing";
import { homeStill, homeVideo } from "@/lib/home-videos";
import { macAsset } from "@/lib/mac-assets";
import { AppleIcon, SiteNav } from "@/components/site-nav";
import { CheckIcon, buttonClass } from "@/components/ui";
import { BUSINESS_PRICE, INDIVIDUAL_PRICE, MACS, MAC_DOWNLOAD_URL, MAC_PRICE, TEAM_PRICE } from "@/lib/pricing";
import { breadcrumbSchema } from "@/lib/schema";
import { site } from "@/lib/site";

// The Mac app's own landing page, with its own plan: the Mac app by itself, paid once
// (/buy?plan=mac). English only for now.

export const metadata: Metadata = {
  title: `Showthrough for Mac: record once, the edit is already done. $${MAC_PRICE} once`,
  description: `A Mac screen recorder that edits for you: automatic zooms, a cursor people can follow, your camera anywhere, and screenshots you can mark up. Share a link or keep the file. $${MAC_PRICE} once.`,
  alternates: { canonical: "/mac" },
};

const BUY = "/buy?plan=mac";
const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="grid h-9 min-w-9 place-items-center rounded-[9px] border border-line bg-surface px-2 font-sans text-[15px] font-semibold shadow-[0_2px_0_rgb(0_0_0/0.08)]">{children}</kbd>
);

/* ---------- Content ---------- */

// The words and timings match the tour inside the Mac app (macapp/Showthrough/Onboarding).
const modes = [
  {
    name: "Studio mode",
    line: "Record the way you always do, then change anything.",
    file: "studio mode.mp4",
    ratio: 1600 / 1236,
    cues: [
      { at: 0, chip: "Camera", text: "Start with your camera big in the corner." },
      { at: 3.4, chip: "Zoom", text: "It zooms in on what you click, by itself." },
      { at: 6.7, chip: "Layout", text: "Move the camera to the side while you type." },
      { at: 12.8, chip: "Timeline", text: "Every change is a block on the timeline. Drag it to move it." },
      { at: 17.9, chip: "Text", text: "Hide the camera and put your words on screen." },
    ],
  },
  {
    name: "Instant mode",
    line: "For the quick update. No editing, no export.",
    file: "instant mode.mp4",
    ratio: 16 / 9,
    cues: [
      { at: 0, chip: "Record", text: "Press record and talk." },
      { at: 14, chip: "Pause", text: "Pause when you need a moment to think." },
      { at: 18.5, chip: "Carry on", text: "Pick up where you left off." },
      { at: 24, chip: "Draw", text: "Draw on the screen to point at things." },
      { at: 41, chip: "Link", text: "Stop, and the link is already copied." },
    ],
  },
];

const editorSpots: { chip: string; text: string; area: [number, number, number, number] | null }[] = [
  { chip: "Editor", text: "Everything in one window. Nothing you do here is permanent.", area: null },
  { chip: "Tabs", text: "A tab for each part: frame, zoom, cursor, camera, text, blur, captions and crop.", area: [0, 140, 572, 815] },
  { chip: "Preview", text: "The preview is the finished video. What you see is what you export.", area: [880, 165, 1190, 770] },
  { chip: "Timeline", text: "Zooms, cuts, camera, text and blur each get a row. Drag to move, pull an edge to resize.", area: [0, 960, 2380, 586] },
  { chip: "Export", text: "Pick the shape, then save an MP4 or upload it and get a link.", area: [580, 56, 1800, 80] },
];

const included = [
  "The full Mac app: Studio mode, Instant mode and the editor",
  `A license key for ${MACS.mac} Mac`,
  "Screenshots with arrows, boxes, text and blur",
  "Unlimited share links (with your own free Cloudflare), or files on your Mac",
  "Every future update",
];

const faqs: { group: string; items: [string, React.ReactNode, string][] }[] = [
  {
    group: "Using the Mac app",
    items: [
      [
        "Do I need a Showthrough account or Cloudflare?",
        "No, not to buy it and not to use it. Your license key arrives by email, and recordings are saved on your Mac. To get share links, connect a free Showthrough account with your own free Cloudflare, and videos upload there while you record.",
        "No, not to buy it and not to use it. To get share links, connect a free Showthrough account with your own free Cloudflare.",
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
        "I already bought Individual, Team or Business. Do I need this?",
        <>
          No. Individual comes with {MACS.individual} Mac licenses, Team with {MACS.team} and Business with {MACS.business}. Your keys are under{" "}
          <Link href="/dashboard/mac" className="underline underline-offset-2">
            Mac licenses
          </Link>{" "}
          in your dashboard.
        </>,
        `No. Individual comes with ${MACS.individual} Mac licenses, Team with ${MACS.team} and Business with ${MACS.business}.`,
      ],
      [
        "Does it unlock the paid features on the website?",
        <>
          No, this plan is the Mac app only. Comments, view counts, folders, teams and the rest come with{" "}
          <Link href="/pricing" className="underline underline-offset-2">
            Individual (${INDIVIDUAL_PRICE}), Team (${TEAM_PRICE}) or Business (${BUSINESS_PRICE})
          </Link>
          , which also include Mac licenses.
        </>,
        `No, this plan is the Mac app only. Those come with Individual ($${INDIVIDUAL_PRICE}), Team ($${TEAM_PRICE}) or Business ($${BUSINESS_PRICE}), which also include Mac licenses.`,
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
        <SiteNav mac={{ buy: BUY }} />
      </div>
      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-8 text-center sm:px-8 sm:pt-12">
          {params.error !== undefined && (
            <p role="status" className="mx-auto mb-8 max-w-xl rounded-control border border-line bg-surface px-5 py-4 text-[15px]">
              We couldn&rsquo;t open checkout just now. Try again in a minute.
            </p>
          )}
          <h1 className="mx-auto max-w-[18ch] text-balance text-[44px] leading-[1] sm:text-[68px]" style={{ letterSpacing: "-0.035em" }}>
            Record once. The edit is already done.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Showthrough for Mac records your screen, camera and voice, then adds the zooms, the smooth cursor and the background for you.
          </p>
          <div className="mt-7 flex justify-center">
            <a href={MAC_DOWNLOAD_URL} className={buttonClass("primary", "lg", "gap-2 !rounded-full px-7")}>
              <AppleIcon className="size-[18px] -mt-0.5" />
              Download for Mac
            </a>
          </div>
          <p className="mt-3 text-sm text-muted">
            macOS 14 or later. ${MAC_PRICE} once, no subscription.
          </p>

          {/* The Mac app's 3D MacBook mockup, as recorded. */}
          <div className="mt-9">
            <div className="mx-auto max-w-5xl overflow-hidden rounded-[22px] border border-line bg-canvas shadow-[0_50px_100px_-50px_rgb(0_0_0/0.5)]" style={{ aspectRatio: "16 / 9" }}>
              <video
                src={homeVideo("mac")}
                poster={homeStill("mac")}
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
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium text-muted">
              <span className="size-1.5 rounded-full bg-[#F35733]" />
              Built-in 3D MacBook mockup, for demo videos that look like launches
            </p>
          </div>
        </section>

        {/* The editor */}
        <section id="editor" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium">The editor</p>
            <h2 className="mt-5 text-balance text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
              Change anything after you record.
            </h2>
          </div>
          <div className="mt-10">
            <EditorTour src={macAsset("full-editor.png")} width={2380} height={1546} spots={editorSpots} />
          </div>
        </section>

        {/* Two ways to record */}
        <section id="modes" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 text-center sm:px-8 sm:py-28">
          <p className="inline-flex rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium">Two ways to record</p>
          <h2 className="mx-auto mt-5 max-w-3xl text-balance text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
            Polish it, or just send it.
          </h2>
          <div className="mt-10">
            <ModeShowcase modes={modes} />
          </div>
        </section>

        {/* Features, each with its clip */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 space-y-24 px-5 py-20 sm:space-y-32 sm:px-8 sm:py-28">
          <ClipSection
            eyebrow="Timeline"
            title="Every change is a block you can drag."
            file="time-line-recording.mov"
            natural
            cues={[{ at: 0, chip: "Timeline", text: "Zooms, cuts, camera, text and blur each get a row. Drag one to move it, pull an edge to make it longer." }]}
            tags={["Zooms", "Cuts", "Camera", "Text", "Blur"]}
          />
          <ClipSection
            eyebrow="Glass lens"
            title="A lens for the small print."
            file="glass morphisam effect.mp4"
            cues={[{ at: 0, chip: "Lens", text: "Drag across something and a glass lens magnifies it for your viewers." }]}
            tags={["Follows the cursor", "Shows only while you drag", "Switch it off in the Cursor tab"]}
          />
          <ClipSection
            eyebrow="What to record"
            title="A screen, a window, or any part of it."
            file="type-of-windows.mp4"
            cues={[
              { at: 0, chip: "Start", text: "Start from the menu bar, or press ⌥⇧S anywhere." },
              { at: 3, chip: "Screen", text: "Record a whole screen. Pick which one if you have two." },
              { at: 8, chip: "Window", text: "Or just one window." },
              { at: 12, chip: "Area", text: "Or drag out the exact area, in the shape you need." },
            ]}
          />
          <ClipSection
            eyebrow="Camera, mic and sound"
            title="Put a face and a voice to it."
            file="camera mic and sound.mp4"
            cues={[
              { at: 0, chip: "Camera", text: "Pick any camera. You show up in a bubble you can drag anywhere and resize." },
              { at: 6.9, chip: "Microphone", text: "Pick a microphone. The wave rises when it hears you." },
              { at: 14.9, chip: "Sound", text: "Switch Sound on to record what your Mac is playing." },
            ]}
          />
          <ClipSection
            eyebrow="Options"
            title="Set it up once."
            file="tons of option to select.mp4"
            cues={[{ at: 0, chip: "Options", text: "Open Options on the recording bar. Your choices are kept for next time." }]}
            tags={["1080p, 2K or 4K", "30 or 60 frames a second", "Zoom when typing", "Hide desktop icons", "Open in the editor when done"]}
          />
          <ClipSection
            eyebrow="Screenshots · free"
            title="Screenshots that explain themselves."
            body="Free forever, no license needed. Download the app and take as many as you like."
            file="take-screenshot.mp4"
            cues={[
              { at: 0, chip: "Frame", text: "Press ⌥⇧4 and drag over what you want to show." },
              { at: 10, chip: "Mark up", text: "Add arrows, boxes and text, or blur what's private." },
              { at: 18, chip: "Share", text: "Copy it to the clipboard, or save it." },
            ]}
          >
            {/* Screenshots need no license key in the Mac app (Support/License.swift). */}
            <div className="mt-8 flex flex-col items-center gap-2">
              <a href={MAC_DOWNLOAD_URL} className={buttonClass("primary", "lg", "gap-2 !rounded-full px-7")}>
                <AppleIcon className="size-[18px] -mt-0.5" />
                Download free for Mac
              </a>
              <p className="text-sm text-muted">Screenshots are free. Recording unlocks with a license key.</p>
            </div>
          </ClipSection>
        </section>

        {/* Clean by default */}
        <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium">Clean by default</p>
            <h2 className="mt-5 text-balance text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
              Only your work shows up.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted">What you see while recording isn&rsquo;t always what gets recorded.</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <ClipCard
              title="No toolbar in the video"
              body="The recording bar, its menus and the drawing tools are left out of every recording and screenshot."
              file="no toolbar in final video.mp4"
            />
            <ClipCard
              title="No desktop icons"
              body="Switch on Hide desktop icons and a messy desktop records clean. The icons stay where they are."
              file="no icon on desktop.mp4"
            />
          </div>
          <ul className="mx-auto mt-14 flex max-w-3xl flex-wrap items-center justify-center gap-x-10 gap-y-5 border-t border-line pt-10 text-[15px] text-muted">
            {(
              [
                [["⌥", "⇧", "S"], "Start or stop a recording"],
                [["⌥", "⇧", "4"], "Take a screenshot"],
                [["⌥", "⇧", "D"], "Draw on the screen"],
              ] as [string[], string][]
            ).map(([keys, label]) => (
              <li key={label} className="flex items-center gap-2">
                {keys.map((k) => (
                  <Key key={k}>{k}</Key>
                ))}
                <span className="ml-1">{label}</span>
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
            <a href={BUY} className={`mt-8 ${buttonClass("primary", "lg", "w-full !rounded-full")}`}>
              Get it for ${MAC_PRICE}
            </a>
            <p className="mt-3 text-center text-sm text-muted">macOS 14 or later</p>
          </div>
          <p className="mx-auto mt-8 max-w-md text-center text-[15px] text-muted">
            Want comments, view counts and teams on the website too?{" "}
            <Link href="/pricing" className="font-medium text-text underline underline-offset-2">
              Individual (${INDIVIDUAL_PRICE}), Team (${TEAM_PRICE}) and Business (${BUSINESS_PRICE})
            </Link>{" "}
            include {MACS.individual}, {MACS.team} and {MACS.business} Mac licenses.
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

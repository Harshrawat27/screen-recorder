import type { Metadata } from "next";
import Link from "next/link";
import { FinalCta, SiteFooter } from "@/components/home-sections";
import { currentOffer } from "@/lib/billing";
import { SiteNav } from "@/components/site-nav";
import { CheckIcon } from "@/components/ui";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Roadmap",
  alternates: { canonical: "/roadmap" },
  description: `What ${site.name} has shipped since launch, including the Mac app, Studio mode and custom domains, and what's coming next: AI titles and chapters, a Windows app and more.`,
};

const big: { title: string; body: string; points: string[]; icon: React.ReactNode; featured?: boolean; label?: string }[] = [
  {
    featured: true,
    label: "Coming back soon",
    title: "AI titles, summaries and chapters",
    body: "Every recording gets transcribed, then titled, summarized and split into chapters automatically. It all runs on Cloudflare's AI inside your own account, so your audio never goes to us or anyone else. It's built, and paused while we make it more reliable.",
    points: [
      "A clear title instead of “Recording, 4 Nov”",
      "A two-line summary at the top of every video",
      "Chapters with timestamps viewers can click to jump",
      "Captions and a searchable transcript",
    ],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden>
        <path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Windows app",
    body: "Everything the Mac app does, on Windows: record any app, then let Studio add the zooms, the smooth cursor and the background.",
    points: ["Record any app, window or area", "Studio editor with automatic zooms", "Share links or files on your PC"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden>
        <rect x="3" y="4.5" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.7" />
        <path d="M8.5 20h7M12 16.5V20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Loom import, every video",
    body: "Bring over Loom videos that only stream (HLS), not just the ones Loom offers as a download, so your whole library comes across.",
    points: ["Paste any public Loom link", "Goes straight into your own Cloudflare", "Into the folder you pick"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden>
        <path d="M12 4v10m0 0-4-4m4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

// Done since launch, newest week first. Shown faded at the top so the page reads as a timeline
// without pulling attention from what's next.
type ShippedItem = { title: string; body: string; href?: string; link?: string };
const shipped: { week: string; items: ShippedItem[] }[] = [
  {
    week: "Week 6",
    items: [
      {
        title: "Who can watch",
        body: "Add a password to a video, or let in only your team or only people you add, by email or a whole company. Part of the Team and Business plans.",
        href: "/guide/team/who-can-watch",
        link: "How it works",
      },
      {
        title: "Business plan",
        body: "Unlimited organizations, each with its own logo, custom domain, people and library.",
        href: "/guide/team/organizations",
        link: "How it works",
      },
    ],
  },
  {
    week: "Weeks 4 and 5",
    items: [
      {
        title: "Showthrough for Mac",
        body: "A native Mac app. Record any app, a window or an area in up to 4K at 60 fps, then let Studio add the zooms, a smooth cursor and the background. Captions made on your Mac, a glass lens for small print, drawing while you record, and a 3D MacBook mockup. Free screenshots with arrows, boxes, text and blur.",
        href: "/mac",
        link: "See the Mac app",
      },
      {
        title: "Studio mode in Chrome",
        body: "Record from the extension, then edit in the browser: automatic zooms on every click, camera in any corner or side by side, a glass camera frame, backgrounds, text, blur, and the video in any shape, including the one you recorded.",
      },
      {
        title: "Share links on your own domain",
        body: "Put your videos on videos.yourcompany.com. Part of the Team plan, and included for everyone who bought before Individual and Team existed.",
      },
      {
        title: "Import from Loom",
        body: "Paste public Loom links and the videos come straight into your own Cloudflare, into the folder you pick.",
      },
      {
        title: "Folders, Recent and Watch later",
        body: "Sort videos into folders, find the ones you watched, and save others for later.",
      },
      {
        title: "Live notifications and replies",
        body: "See who watched, commented or reacted the moment it happens, and answer comments in threads.",
      },
      { title: "Team name and your name", body: "Name your team and set how your name shows, so invites and links look right." },
      { title: "Rename from the video page", body: "Click the pencil, or double-click the title, to rename a video where you watch it." },
    ],
  },
  {
    week: "Week 3",
    items: [
      {
        title: "Video editor",
        body: "Trim the start and end, cut out mistakes, mute parts of the sound, blur anything private, and add arrows, boxes, highlights and text. Zoom into the timeline for precise edits. Save it as a new video, or replace the original and keep the same link.",
      },
      {
        title: "Voice and tab sound, kept apart",
        body: "New recordings keep your voice and the tab or system sound as separate tracks, so you can mute just one of them in the editor.",
      },
      {
        title: "Screenshots with notes",
        body: "Take a screenshot of the page or an area, add arrows, boxes, text and blur, and share it as a link. Free.",
      },
      {
        title: "Full-page screenshots",
        body: "Capture a whole scrolling page in one picture, top to bottom, then mark it up and share it like any screenshot.",
      },
      {
        title: "Upload your videos",
        body: "Drop an MP4, MOV or WebM into your dashboard and share it with a link, just like a recording. It goes straight to your own Cloudflare.",
      },
    ],
  },
  {
    week: "Week 2",
    items: [
      { title: "Free plan", body: "Record and share with no video or time limit, free. Paying once adds comments, teams, the editor and more." },
      { title: "In German, French and Japanese", body: "The website and the Chrome extension now speak four languages." },
    ],
  },
  {
    week: "Week 1",
    items: [
      {
        title: "Team members",
        body: "Invite people by email into one shared library, each with their own key. Be on several teams and pick where each video goes.",
        href: "/guide/team",
        link: "Team guide",
      },
      { title: "Download as MP4", body: "Save any of your recordings as a regular video file." },
      { title: "Who can see it in your team", body: "Choose which teammates find each video in the library." },
    ],
  },
];

const more: { title: string; body: string }[] = [
  { title: "Import from Zight", body: "Move your Zight videos over with their links." },
  { title: "Connect your AI tools", body: "Let Claude and other assistants find and share your videos (MCP)." },
  { title: "Slack previews", body: "Videos play right inside Slack." },
  { title: "Hover previews", body: "Scrub through a video by hovering, like YouTube." },
  { title: "Viewer insights", body: "See who watched and how far they got." },
];

export default async function RoadmapPage() {
  const offer = await currentOffer();
  return (
    <>
      <SiteNav />
      <main>
        <section className="mx-auto max-w-3xl px-5 pb-16 pt-20 text-center sm:px-8 sm:pt-28">
          <h1 className="text-[48px] leading-[1.02] sm:text-[76px]" style={{ letterSpacing: "-0.03em" }}>
            What&rsquo;s coming next
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            We ship every week. Here&rsquo;s what&rsquo;s already done and what we&rsquo;re building next. Everyone who buys at ${offer.price} gets every one of
            these updates free, forever.
          </p>
        </section>

        <section aria-labelledby="shipped" className="mx-auto max-w-3xl px-5 sm:px-8">
          <div className="opacity-60 transition-opacity duration-300 hover:opacity-100 focus-within:opacity-100">
            <div className="flex items-center gap-3 text-sm">
              <span className="grid size-6 place-items-center rounded-full bg-text text-canvas">
                <CheckIcon className="size-3.5" />
              </span>
              <h2 id="shipped" className="font-sans text-sm font-semibold">
                Shipped since launch
              </h2>
              <span className="h-px flex-1 bg-line" />
            </div>
            <ol className="relative mt-2 ml-3 border-l border-line-strong">
              {shipped.map((group) => (
                <li key={group.week}>
                  <p className="relative pt-4 pb-1 pl-7 text-xs font-semibold uppercase tracking-wide text-muted">
                    <span className="absolute -left-[3px] top-[22px] size-[5px] rounded-full bg-line-strong" aria-hidden />
                    {group.week}
                  </p>
                  <ol>
                    {group.items.map((item) => (
                      <li key={item.title} className="relative py-3 pl-7">
                        <span className="absolute -left-[5px] top-[19px] size-[9px] rounded-full bg-text" aria-hidden />
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <h3 className="font-sans text-[15px] font-semibold">{item.title}</h3>
                          <span className="rounded-full border border-line px-2 py-px text-[11px] font-semibold text-muted">Shipped</span>
                          {item.href && (
                            <Link href={item.href} className="text-[13px] text-muted underline underline-offset-2 hover:text-text">
                              {item.link}
                            </Link>
                          )}
                        </div>
                        <p className="mt-1 text-[14px] leading-relaxed text-muted">{item.body}</p>
                      </li>
                    ))}
                  </ol>
                </li>
              ))}
            </ol>
          </div>
          <div className="mt-10 mb-8 flex items-center gap-3 text-sm">
            <span className="relative grid size-6 place-items-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-text/20 motion-reduce:hidden" />
              <span className="size-2.5 rounded-full bg-text" />
            </span>
            <span className="font-semibold">Building next</span>
            <span className="h-px flex-1 border-t border-dashed border-line-strong" />
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-5 sm:px-8 md:grid-cols-2">
          {big.map((item) => (
            <article
              key={item.title}
              className={`flex flex-col rounded-[24px] border bg-surface p-7 sm:p-9 ${
                item.featured ? "border-line-strong md:col-span-2 md:grid md:grid-cols-2 md:gap-x-12 lg:p-12" : "border-line"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-4">
                  <span className="grid size-11 place-items-center rounded-full border border-line bg-sunken">{item.icon}</span>
                  <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">
                    {item.label ?? "Planned"}
                  </span>
                </div>
                <h2 className={`mt-6 leading-tight ${item.featured ? "text-[34px] sm:text-[44px]" : "text-[30px]"}`}>{item.title}</h2>
                <p className="mt-3 leading-relaxed text-muted">{item.body}</p>
              </div>
              <ul
                className={`mt-6 space-y-3 border-t border-line pt-6 text-[15px] ${
                  item.featured ? "md:mt-0 md:self-center md:border-t-0 md:border-l md:pt-0 md:pl-12" : ""
                }`}
              >
                {item.points.map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-text text-canvas">
                      <CheckIcon className="size-3" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-[40px] leading-[1.04] sm:text-[56px]" style={{ letterSpacing: "-0.025em" }}>
              And plenty more on the list
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">
              These are planned too. Tell us what you need most and it moves up the list.
            </p>
          </div>
          <div className="mt-12 grid gap-px overflow-hidden rounded-[24px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
            {more.map((item) => (
              <div key={item.title} className="bg-surface p-6 sm:max-lg:last:col-span-2">
                <h3 className="text-[20px] leading-tight">{item.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <FinalCta price={offer.price} />
      </main>
      <SiteFooter />
    </>
  );
}

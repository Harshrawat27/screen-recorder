"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { resetAnalytics } from "@/components/analytics";
import { ConnectCloudflareButton } from "@/components/connect-cloudflare";
import { TeamSwitcher } from "@/components/team-ui";
import { Logo } from "@/components/header";
import { buttonClass, CheckIcon } from "@/components/ui";
import { GuideVideo } from "@/components/hero-video";
import { HeroShader } from "@/components/hero-shader";
import { authClient } from "@/lib/auth-client";
import { site } from "@/lib/site";

// The setup screens (see app/(main)/onboarding/page.tsx). Text on the left, a picture of the
// matching Cloudflare screen on the right. Cloudflare's own pages open in a new tab, so this one
// stays where it was.

type Step = "welcome" | "account" | "r2" | "connect" | "extension" | "waiting-admin";
const OWNER_STEPS: Step[] = ["welcome", "account", "r2", "connect", "extension"];
const SIGN_UP = "https://dash.cloudflare.com/sign-up";
const R2 = "https://dash.cloudflare.com/?to=/:account/r2/overview";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

const WELCOME_POINTS = [
  { title: "You keep your videos", body: "They stay yours, even if you stop using Showthrough." },
  { title: "Nobody else sees them", body: "Not us, not anyone you don’t share a link with." },
  { title: "Free up to 10 GB", body: "About 8 hours of recordings, at no cost." },
];

/** Above the welcome headline: what Showthrough does, one line at a time. */
const WELCOME_LINES: { text: string; icon: React.ReactNode }[] = [
  { text: "Record unlimited videos", icon: <path d="M7.5 9a3 3 0 1 0 0 6c2.5 0 6.5-6 9-6a3 3 0 1 1 0 6c-2.5 0-6.5-6-9-6z" /> },
  { text: "Stay in your own Cloudflare", icon: <path d="M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z" /> },
  { text: "Share with a link", icon: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /> },
  {
    text: "Record cinematic videos",
    icon: (
      <>
        <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z" />
        <path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z" />
      </>
    ),
  },
];

function WelcomeRotator() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % WELCOME_LINES.length), 2400);
    return () => window.clearInterval(id);
  }, []);
  const line = WELCOME_LINES[i];
  return (
    <p className="inline-flex h-10 items-center overflow-hidden rounded-full border border-line bg-surface/80 px-4 text-[15px] font-medium shadow-[0_1px_2px_rgb(0_0_0/0.05)] backdrop-blur" aria-live="polite">
      <span key={line.text} className="welcome-line-in inline-flex items-center gap-2">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4 shrink-0">
          {line.icon}
        </svg>
        {line.text}
      </span>
    </p>
  );
}

function Point({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-text text-canvas">
        <CheckIcon className="size-3" />
      </span>
      <span>
        <b className="font-semibold">{title}</b> <span className="text-muted">{children}</span>
      </span>
    </li>
  );
}

/** The welcome picture: your recordings going into your own Cloudflare, not ours. */
// Off while recording the walkthrough videos: the right side stays empty (except the steps that
// already have their video). Set back to true after.
const SHOW_PICTURES = false;

// A loop that plays out what happens after setup: you record, the video uploads on its own and lands
// in your Cloudflare, and the storage counter ticks up. Nothing here is something you make yourself.
const DEMO_FILES = [
  { name: "Product demo.mp4", gb: 0.5 },
  { name: "Bug report.mp4", gb: 0.3 },
  { name: "Weekly update.mp4", gb: 0.4 },
];
const SLOT = 26; // tenths of a second per video: 0.9 s recording, then uploading, then saved
const LOOP = SLOT * DEMO_FILES.length + 30; // then hold the full list for 3 s

function OwnershipPicture() {
  const [tick, setTick] = useState(LOOP - 1); // start on the full list (and stay there with reduced motion)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = -1;
    const id = window.setInterval(() => {
      n = (n + 1) % LOOP;
      setTick(n);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const rows = DEMO_FILES.map((f, i) => {
    const at = tick - i * SLOT;
    if (at < 0) return null;
    const phase = at < 9 ? "recording" : at < 21 ? "uploading" : "saved";
    const progress = phase === "recording" ? 0 : phase === "uploading" ? (at - 9) / 12 : 1;
    return { ...f, phase, progress, seconds: Math.min(9, at) };
  }).filter((r) => r !== null);
  const used = rows.reduce((sum, r) => sum + r.gb * r.progress, 0) + 0.0;
  const latest = rows[rows.length - 1];

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="rounded-[18px] border border-line bg-surface p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,.35)]">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-7 place-items-center rounded-lg bg-[#F38020] text-white">
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
              <path d="M7 18a5 5 0 0 1-.6-9.96A6.5 6.5 0 0 1 19 9.5a4.25 4.25 0 0 1-.5 8.5z" />
            </svg>
          </span>
          Your Cloudflare account
          <span className="ml-auto rounded-full bg-sunken px-2 py-0.5 text-[11px] text-muted">Only you</span>
        </div>
        <ul className="mt-4 flex min-h-[148px] flex-col-reverse justify-end gap-2" aria-hidden>
          {rows.map((r) => (
            <li key={r.name} className="onboard-row-in flex items-center gap-3 rounded-lg border border-line bg-canvas px-3 py-2 text-sm">
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-sunken">
                {r.phase === "recording" ? (
                  <span className="size-2.5 animate-pulse rounded-full bg-[#ef4444]" />
                ) : (
                  <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
                    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
                  </svg>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{r.name}</span>
                {r.phase === "uploading" && (
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-sunken">
                    <span className="block h-full rounded-full bg-text transition-[width] duration-100 ease-linear" style={{ width: `${r.progress * 100}%` }} />
                  </span>
                )}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted">
                {r.phase === "recording" ? `Recording 0:0${r.seconds}` : r.phase === "uploading" ? "Saving…" : "Saved"}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-sunken px-3 py-2 text-xs text-muted">
          <span className="tabular-nums">Storage used: {used.toFixed(1)} GB of 10 GB free</span>
          <span className="font-semibold text-text">$0</span>
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        {latest?.phase === "recording"
          ? "You record."
          : latest?.phase === "uploading"
            ? "Showthrough saves it to your Cloudflare on its own."
            : "Showthrough records and shares. Cloudflare keeps the videos, in your account."}
      </p>
    </div>
  );
}

export function Onboarding({
  start,
  user,
  notice,
  member,
  accountName,
  teams,
}: {
  start: Step;
  user: { name: string; email: string };
  notice: string | null;
  member: { admin: string; ownId: string } | null;
  accountName: string | null;
  /** Their spaces: their own and any teams they're on. Shown as a switcher when there's more than one. */
  teams?: { choices: { ownerId: string; label: string }[]; current: string };
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(start);
  // The steps that have a how-to video on the right.
  const hasVideo = step === "account" || step === "r2" || step === "connect" || step === "extension";
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [skipping, setSkipping] = useState(false);
  const [switching, setSwitching] = useState(false);

  // The step is kept in the address (?step=r2), so a refresh or coming back continues there.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (step === "welcome" || step === "extension" || step === "waiting-admin") url.searchParams.delete("step");
    else url.searchParams.set("step", step);
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  }, [step]);

  const index = OWNER_STEPS.indexOf(step);
  const go = (s: Step) => setStep(s);
  const back = index > 0 && step !== "extension" ? () => go(OWNER_STEPS[index - 1]) : null;

  async function signOut() {
    await authClient.signOut();
    resetAnalytics();
    router.push("/");
    router.refresh();
  }

  async function skipExtension() {
    setSkipping(true);
    await fetch("/api/onboarding/skip-extension", { method: "POST" }).catch(() => {});
    window.location.assign("/dashboard");
  }

  async function useOwnSpace() {
    if (!member) return;
    setSwitching(true);
    await fetch("/api/team/switch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ownerId: member.ownId }) }).catch(() => {});
    window.location.assign("/onboarding");
  }

  const open = (key: string, url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
    setOpened((o) => ({ ...o, [key]: true }));
  };

  let title: React.ReactNode;
  let body: React.ReactNode;
  let actions: React.ReactNode;
  let picture: React.ReactNode;

  if (step === "welcome") {
    title = "Your videos, kept in your own Cloudflare";
    body = (
      <>
        <p>
          Cloudflare is one of the companies that runs the internet: a big part of the web&rsquo;s storage, speed and security goes through
          it. Showthrough saves every recording in <b className="font-semibold text-text">your own Cloudflare account</b>, not on our servers.
        </p>
        <ul className="mt-6 space-y-3.5">
          <Point title="You keep your videos.">They stay yours, even if you stop using Showthrough.</Point>
          <Point title="Nobody else can see them.">Not us, not anyone you don&rsquo;t share a link with.</Point>
          <Point title="Free up to 10 GB.">About 8 hours of recordings, every month, at no cost.</Point>
        </ul>
        <p className="mt-6">Setting up takes about 3 minutes, and you only do it once.</p>
      </>
    );
    actions = (
      <button type="button" onClick={() => go("account")} className={buttonClass("primary", "lg")}>
        Let&rsquo;s start
      </button>
    );
    picture = <OwnershipPicture />;
  } else if (step === "account") {
    title = "Create a free Cloudflare account";
    body = (
      <>
        <p>Sign up with your email and verify it. No card is needed for this part.</p>
        <p className="mt-3">Cloudflare opens in a new tab. Come back here when you&rsquo;re in.</p>
      </>
    );
    actions = (
      <>
        {opened.account ? (
          <button type="button" onClick={() => go("r2")} className={buttonClass("primary", "lg")}>
            Done, next step
          </button>
        ) : (
          <button type="button" onClick={() => open("account", SIGN_UP)} className={buttonClass("primary", "lg")}>
            Create account
          </button>
        )}
        <button type="button" onClick={() => go("r2")} className={buttonClass("secondary", "lg")}>
          I already have an account
        </button>
      </>
    );
    picture = (
      <GuideVideo
        src="https://assets.showthrough.com/first-video-onboarding.mp4"
        gif="https://assets.showthrough.com/first-video-onboarding.gif"
        label="Play the video: creating your Cloudflare account"
      />
    );
  } else if (step === "r2") {
    title = "Turn on R2, where your videos are stored";
    body = (
      <>
        <p>
          R2 is the part of Cloudflare that stores files. It&rsquo;s important: without it, there&rsquo;s nowhere to save your recordings.
        </p>
        <ol className="mt-5 list-decimal space-y-1.5 pl-5">
          <li>
            In Cloudflare, open <b className="font-semibold text-text">R2 Object Storage</b>.
          </li>
          <li>
            Click <b className="font-semibold text-text">Add R2 subscription</b> and add a card, Apple Pay or PayPal.
          </li>
          <li>
            Confirm. <b className="font-semibold text-text">Due today: $0.</b>
          </li>
        </ol>
        <div className="mt-6 rounded-[14px] border border-line bg-surface p-4 text-sm">
          <p className="font-semibold text-text">Why does it ask for a card?</p>
          <p className="mt-1">
            Cloudflare asks for one before R2 turns on, in case you ever go past the free amount. You pay $0 now.
          </p>
          <ul className="mt-3 space-y-1.5">
            <li>
              <b className="font-semibold text-text">Free:</b> 10 GB every month, about 8 hours of video. Watching is always free.
            </li>
            <li>
              <b className="font-semibold text-text">After that:</b> $0.015 per GB a month, so 100 GB costs about $1.35 a month.
            </li>
            <li>
              <b className="font-semibold text-text">To stay free:</b> delete old videos you don&rsquo;t need.
            </li>
          </ul>
        </div>
      </>
    );
    actions = (
      <>
        {opened.r2 ? (
          <button type="button" onClick={() => go("connect")} className={buttonClass("primary", "lg")}>
            R2 is on, next step
          </button>
        ) : (
          <button type="button" onClick={() => open("r2", R2)} className={buttonClass("primary", "lg")}>
            Open R2 in Cloudflare
          </button>
        )}
        <button type="button" onClick={() => go("connect")} className={buttonClass("secondary", "lg")}>
          {opened.r2 ? "Skip" : "It's already on"}
        </button>
      </>
    );
    picture = (
      <GuideVideo
        src="https://assets.showthrough.com/r2active.mp4"
        gif="https://assets.showthrough.com/r2active.gif"
        label="Play the video: turning on R2"
      />
    );
  } else if (step === "connect") {
    title = "Connect Cloudflare to Showthrough";
    body = (
      <>
        <p>
          Press <b className="font-semibold text-text">Connect</b>, then <b className="font-semibold text-text">Authorize</b> on Cloudflare.
          We set up private storage for your videos in your account automatically. It takes about 30 seconds.
        </p>
        <p className="mt-3 text-sm">We use that permission once, to set things up. We never see your videos.</p>
      </>
    );
    actions = <ConnectCloudflareButton label="Connect" />;
    picture = (
      <GuideVideo
        src="https://assets.showthrough.com/authorisation-step.mp4"
        gif="https://assets.showthrough.com/authorisation-step.gif"
        label="Play the video: connecting Cloudflare to Showthrough"
      />
    );
  } else if (step === "extension") {
    title = "Connect the Chrome extension";
    body = (
      <>
        {!member && (
          <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-sunken px-3 py-1 text-sm text-text">
            <span className="grid size-4 place-items-center rounded-full bg-success text-white">
              <CheckIcon className="size-2.5" />
            </span>
            Cloudflare connected{accountName ? ` to ${accountName}` : ""}
          </p>
        )}
        {member && <p className="mb-5 text-sm">Your videos are saved in {member.admin}&rsquo;s Cloudflare, for the team.</p>}
        <p>
          The extension is how you record: pick your screen, camera and mic, then pause, restart or finish from a small bar. Connecting it
          tells it where to save your videos.
        </p>
        <p className="mt-3">Already have it? Just press Connect extension.</p>
      </>
    );
    actions = (
      <>
        {/* A full page load: the extension only talks to /extension/connect when that page loads. */}
        <a href="/extension/connect?from=onboarding" className={buttonClass("primary", "lg")}>
          Connect extension
        </a>
        <a href={site.chromeStoreUrl} {...external} className={buttonClass("secondary", "lg")}>
          Add to Chrome
        </a>
      </>
    );
    picture = (
      <GuideVideo
        src="https://assets.showthrough.com/step-5.mp4"
        gif="https://assets.showthrough.com/step-5.gif"
        label="Play the video: connecting the Chrome extension"
      />
    );
  } else {
    title = `Waiting for ${member?.admin ?? "your admin"}`;
    body = (
      <>
        <p>
          You&rsquo;re on {member?.admin ?? "your admin"}&rsquo;s team, and your videos will be saved in their Cloudflare. They haven&rsquo;t
          connected it yet.
        </p>
        <p className="mt-3">Once they do, come back here to connect your extension. Or set up your own Cloudflare to record on your own.</p>
      </>
    );
    actions = (
      <>
        <button type="button" onClick={() => window.location.reload()} className={buttonClass("primary", "lg")}>
          Check again
        </button>
        <button type="button" onClick={useOwnSpace} disabled={switching} className={buttonClass("secondary", "lg")}>
          {switching ? "One moment…" : "Set up my own Cloudflare"}
        </button>
      </>
    );
    picture = <OwnershipPicture />;
  }

  const total = member ? 1 : OWNER_STEPS.length;
  const current = member ? 1 : index + 1;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-text">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4 sm:px-8">
        <Logo />
        {teams && teams.choices.length > 1 && (
          <div className="order-last flex w-full items-center gap-2 text-sm text-muted md:order-none md:w-auto">
            <span className="shrink-0">Want to open</span>
            <div className="w-48">
              <TeamSwitcher choices={teams.choices} current={teams.current} />
            </div>
          </div>
        )}
        {step !== "waiting-admin" && step !== "welcome" && (
          <div className="ml-auto hidden items-center gap-3 sm:flex" aria-label={`Step ${current} of ${total}`}>
            <span className="text-sm text-muted">
              Step {current} of {total}
            </span>
            <span className="flex gap-1.5">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`h-1.5 w-7 rounded-full ${i < current ? "bg-text" : "bg-line"}`} />
              ))}
            </span>
          </div>
        )}
        <div className={`flex items-center gap-3 text-sm ${step === "waiting-admin" || step === "welcome" ? "ml-auto" : "ml-auto sm:ml-6"}`}>
          {/* Offline videos need no Cloudflare, so they're open from every step. */}
          <Link href="/dashboard/offline" className={buttonClass("secondary", "sm")}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
              <rect x="2.8" y="4" width="14.4" height="9.6" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
              <path d="M1.8 16h16.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <span className="hidden sm:inline">Access offline videos</span>
            <span className="sm:hidden">Offline videos</span>
          </Link>
          <span className="hidden max-w-[200px] truncate text-muted md:inline" title={user.email}>
            {user.email}
          </span>
          <button type="button" onClick={signOut} className="text-muted underline-offset-2 hover:text-text hover:underline">
            Sign out
          </button>
        </div>
      </header>

      {notice && (
        <p role="status" className="border-b border-line bg-surface px-5 py-2.5 text-center text-sm sm:px-8">
          {notice}
        </p>
      )}

      {step === "welcome" ? (
        <main className="relative isolate flex flex-1 items-center justify-center overflow-hidden px-5 py-16 sm:py-20">
          <HeroShader />
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <WelcomeRotator />
            <h1 className="mt-7 text-[38px] leading-[1.05] sm:text-[60px]" style={{ letterSpacing: "-0.03em" }}>
              {title}
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
              Cloudflare runs a big part of the internet. Showthrough saves every recording in{" "}
              <b className="font-semibold text-text">your own Cloudflare account</b>, not on our servers.
            </p>
            <ul className="mt-10 grid w-full gap-3 text-left sm:grid-cols-3">
              {WELCOME_POINTS.map((pt) => (
                <li key={pt.title} className="rounded-[16px] border border-line bg-surface/80 p-4 backdrop-blur">
                  <span className="grid size-7 place-items-center rounded-full bg-text text-canvas">
                    <CheckIcon className="size-3.5" />
                  </span>
                  <p className="mt-3 text-[15px] font-semibold">{pt.title}</p>
                  <p className="mt-1 text-[14px] leading-snug text-muted">{pt.body}</p>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-col items-center gap-3">
              {actions}
              <p className="text-sm text-muted">About 3 minutes, and you only do it once.</p>
            </div>
          </div>
        </main>
      ) : (
      <main className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-16 xl:px-24">
          <div className="max-w-[520px]">
            {!member && step !== "waiting-admin" && <p className="text-sm font-semibold text-brand">Step {current}</p>}
            <h1 className="mt-2 text-[34px] leading-[1.08] sm:text-[42px]" style={{ letterSpacing: "-0.02em" }}>
              {title}
            </h1>
            <div className="mt-5 text-[16px] leading-relaxed text-muted">{body}</div>
            <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {back && (
                <button type="button" onClick={back} className="text-muted hover:text-text">
                  ← Back
                </button>
              )}
              {step === "extension" && (
                <button type="button" onClick={skipExtension} disabled={skipping} className="text-muted underline-offset-2 hover:text-text hover:underline">
                  {skipping ? "One moment…" : "Not using Chrome? Skip for now"}
                </button>
              )}
              {hasVideo && (
                <span className="text-muted">
                  Stuck? Watch the video <span aria-hidden className="lg:hidden">👇</span>
                  <span aria-hidden className="hidden lg:inline">👉</span>
                </span>
              )}
            </div>
          </div>
        </section>
        <aside className="flex items-center justify-center border-t border-line bg-sunken px-5 py-10 sm:px-12 lg:border-t-0 lg:border-l">
          <div className="w-full max-w-[640px]">{(SHOW_PICTURES || hasVideo) && picture}</div>
        </aside>
      </main>
      )}
    </div>
  );
}

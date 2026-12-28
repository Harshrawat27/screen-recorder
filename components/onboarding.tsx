"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { resetAnalytics } from "@/components/analytics";
import { ConnectCloudflareButton } from "@/components/connect-cloudflare";
import { type OrgChoice, OrgSwitcher } from "@/components/app/org-switcher";
import { FocusHead, FocusPage } from "@/components/app/focus";
import { Icon } from "@/components/app/icon";
import { Light, Notice, btn } from "@/components/app/ui";
import { GuideVideo } from "@/components/hero-video";
import { LogoMark } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { site } from "@/lib/site";

// The setup screens (see app/(main)/onboarding/page.tsx). Text on the left; on the right, every step
// has a short video of the same thing being done. Cloudflare's own pages open in a new tab, so
// this one stays where it was.

type Step = "welcome" | "account" | "r2" | "connect" | "extension" | "waiting-admin";
/** The steps people count, after the welcome. */
const STEPS: Step[] = ["account", "r2", "connect", "extension"];
const SIGN_UP = "https://dash.cloudflare.com/sign-up";
const R2 = "https://dash.cloudflare.com/?to=/:account/r2/overview";

const VIDEOS: Partial<Record<Step, { file: string; label: string }>> = {
  account: { file: "first-video-onboarding", label: "Play the video: creating your Cloudflare account" },
  r2: { file: "r2active", label: "Play the video: turning on R2" },
  connect: { file: "authorisation-step", label: "Play the video: connecting Cloudflare to Showthrough" },
  extension: { file: "step-5", label: "Play the video: connecting the Chrome extension" },
};

const WELCOME_POINTS = [
  { title: "You keep them.", body: "They stay yours, even if you stop using Showthrough." },
  { title: "Nobody else sees them.", body: "Not us, not anyone you don’t share a link with." },
  { title: "Free up to 10 GB.", body: "About 8 hours of recordings, at no cost." },
];

const RECORDINGS = [
  ["Product demo", "4:12"],
  ["Bug report", "0:46"],
  ["Weekly update", "2:35"],
];

/** Where recordings go: from Showthrough into your own Cloudflare account. */
function OwnershipPicture() {
  const tile = "grid size-18 place-items-center rounded-dialog bg-surface shadow-pop";
  return (
    <div className="grid min-h-[400px] place-items-center rounded-dialog bg-ground p-6 sm:p-10">
      <div className="flex w-full max-w-[320px] flex-col items-center gap-7">
        <div aria-hidden className="flex items-center gap-4">
          <span className={tile}>
            <LogoMark className="size-10" />
          </span>
          <span className="relative h-0.5 w-20 bg-line-strong">
            <Light className="travel absolute! -top-[3px]" />
          </span>
          <span className={tile}>
            <Icon name="cloud" size={30} />
          </span>
        </div>
        <ul className="w-full divide-y divide-line rounded-card bg-surface shadow-pop">
          {RECORDINGS.map(([name, length]) => (
            <li key={name} className="flex h-12 items-center gap-3 px-4">
              <span className="min-w-0 flex-1 font-medium">{name}</span>
              <span className="tabular text-small text-muted">{length}</span>
              <Icon name="lock" size={15} className="text-faint" />
            </li>
          ))}
        </ul>
        <p className="text-center text-small text-muted">Your Cloudflare account. Only you can open it.</p>
      </div>
    </div>
  );
}

export function Onboarding({
  start,
  user,
  notice,
  member,
  accountName,
  org,
  added,
  leave,
  teams,
}: {
  start: Step;
  /** The organization being set up. */
  org: string;
  /** One they added, whose Cloudflare was disconnected: its name. It only needs connecting. */
  added: string | null;
  /** Nothing made them set up: they can go back to their dashboard. */
  leave: boolean;
  user: { name: string; email: string };
  notice: string | null;
  member: { admin: string; ownId: string } | null;
  accountName: string | null;
  /** Their spaces: their own and any teams they're on. Shown as a switcher when there's more than one. */
  teams?: { choices: OrgChoice[]; current: string };
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(start);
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

  const number = STEPS.indexOf(step) + 1;
  const go = (s: Step) => setStep(s);
  const back = number > 0 && step !== "extension" && !added ? () => go(number === 1 ? "welcome" : STEPS[number - 2]) : null;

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

  const link = "text-small font-medium text-text underline decoration-line-strong underline-offset-4 hover:decoration-current";
  let title: string;
  let body: React.ReactNode;
  let actions: React.ReactNode;

  if (step === "welcome") {
    title = "Your videos, kept in your own Cloudflare";
    body = (
      <>
        <p>Showthrough records and shares. Cloudflare keeps the videos, in your account, not on our servers.</p>
        <ul className="mt-7 space-y-3.5">
          {WELCOME_POINTS.map((point) => (
            <li key={point.title} className="flex gap-3">
              <Icon name="check" className="mt-0.5 text-text" />
              <span>
                <b className="font-semibold text-text">{point.title}</b> {point.body}
              </span>
            </li>
          ))}
        </ul>
      </>
    );
    actions = (
      <>
        <button type="button" onClick={() => go("account")} className={btn("primary", "lg")}>
          Start setup
        </button>
        <span className="text-small text-muted">About 3 minutes, once</span>
      </>
    );
  } else if (step === "account") {
    title = "Create a free Cloudflare account";
    body = <p>Sign up with your email and verify it. No card is needed for this part. Cloudflare opens in a new tab; come back here when you&rsquo;re in.</p>;
    actions = (
      <>
        {opened.account ? (
          <button type="button" onClick={() => go("r2")} className={btn("primary", "lg")}>
            Done, next step
          </button>
        ) : (
          <button type="button" onClick={() => open("account", SIGN_UP)} className={btn("primary", "lg")}>
            Create account
            <Icon name="arrow-up-right" />
          </button>
        )}
        <button type="button" onClick={() => go("r2")} className={btn("quiet", "lg")}>
          I already have one
        </button>
      </>
    );
  } else if (step === "r2") {
    title = "Turn on R2, where your videos live";
    body = (
      <>
        <p>
          In Cloudflare, open <b className="font-semibold text-text">R2 Object Storage</b>, press <b className="font-semibold text-text">Add R2 subscription</b>, and add a card, Apple Pay or PayPal. You pay{" "}
          <b className="font-semibold text-text">$0 today</b>.
        </p>
        <details className="group mt-4 text-small">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-medium text-text [&::-webkit-details-marker]:hidden">
            Why does it ask for a card?
            <Icon name="chevron-down" size={14} className="transition-transform group-open:rotate-180" />
          </summary>
          <p className="mt-1.5 text-pretty">
            Cloudflare asks before R2 turns on, in case you ever pass the free amount. You get 10 GB free every month, about 8 hours of video, and watching is always free. After that it&rsquo;s $0.015 per GB a month, so 100 GB costs about
            $1.35. To stay free, delete old videos you don&rsquo;t need.
          </p>
        </details>
      </>
    );
    actions = (
      <>
        {opened.r2 ? (
          <button type="button" onClick={() => go("connect")} className={btn("primary", "lg")}>
            R2 is on, next step
          </button>
        ) : (
          <button type="button" onClick={() => open("r2", R2)} className={btn("primary", "lg")}>
            Open R2 in Cloudflare
            <Icon name="arrow-up-right" />
          </button>
        )}
        <button type="button" onClick={() => go("connect")} className={btn("quiet", "lg")}>
          {opened.r2 ? "Skip" : "It’s already on"}
        </button>
      </>
    );
  } else if (step === "connect") {
    title = added ? `Connect ${added}’s Cloudflare again` : "Connect Cloudflare to Showthrough";
    body = (
      <>
        <p>
          Press <b className="font-semibold text-text">Connect</b>, then <b className="font-semibold text-text">Authorize</b> on Cloudflare. We set up private storage in your account. It takes about 30 seconds.
        </p>
        <p className="mt-3 text-small">{added ? "Sign in to the same Cloudflare account as before, and its videos and links come back." : "We use that permission once, to set things up. We never see your videos."}</p>
      </>
    );
    actions = <ConnectCloudflareButton org={org} label="Connect" size="lg" />;
  } else if (step === "extension") {
    title = "Add the Chrome extension";
    body = (
      <>
        <p>It&rsquo;s how you record: pick your screen, camera and mic, then pause or finish from a small bar. Already have it? Just connect it.</p>
        <p className="mt-3 flex items-center gap-1.5 text-small">
          <Icon name="check" className="text-success" />
          {member ? `Your videos are saved in ${member.admin}’s Cloudflare, for the team.` : `Cloudflare is connected${accountName ? ` to ${accountName}` : ""}.`}
        </p>
      </>
    );
    actions = (
      <>
        {/* A full page load: the extension only talks to /extension/connect when that page loads. */}
        <a href="/extension/connect?from=onboarding" className={btn("primary", "lg")}>
          Connect extension
        </a>
        <a href={site.chromeStoreUrl} target="_blank" rel="noopener noreferrer" className={btn("secondary", "lg")}>
          Add to Chrome
          <Icon name="arrow-up-right" />
        </a>
        {/* In a team there's a library to look at, also without recording. */}
        {member && (
          <button type="button" onClick={skipExtension} disabled={skipping} className={btn("quiet", "lg")}>
            {skipping ? "One moment…" : "Skip for now"}
          </button>
        )}
      </>
    );
  } else {
    const admin = member?.admin ?? "your admin";
    title = `Waiting for ${admin}`;
    body = (
      <p>
        You&rsquo;re on {admin}&rsquo;s team, and your videos will be saved in their Cloudflare. They haven&rsquo;t connected it yet. Once they do, come back here. Or set up your own, to record on your own.
      </p>
    );
    actions = (
      <>
        <button type="button" onClick={() => window.location.reload()} className={btn("primary", "lg")}>
          Check again
        </button>
        <button type="button" onClick={useOwnSpace} disabled={switching} className={btn("secondary", "lg")}>
          {switching ? "One moment…" : "Set up my own Cloudflare"}
        </button>
      </>
    );
  }

  const video = VIDEOS[step];

  return (
    <FocusPage
      wide
      foot={false}
      right={
        <>
          {teams && teams.choices.length > 1 && (
            <div className="hidden w-48 sm:block">
              <OrgSwitcher admin choices={teams.choices} current={teams.current} />
            </div>
          )}
          {/* Offline videos need no Cloudflare, so they're open from every step. */}
          <Link href="/dashboard/offline" aria-label="Videos on this device" className={btn("quiet", "sm")}>
            <Icon name="hard-drive" size={14} />
            <span className="hidden sm:inline">On this device</span>
          </Link>
          <span className="hidden max-w-[220px] truncate text-small text-muted md:inline" title={user.email}>
            {user.email}
          </span>
          <button type="button" onClick={signOut} className={btn("quiet", "sm", "-mr-2.5")}>
            Sign out
          </button>
        </>
      }
      notice={
        notice && (
          <div className="mx-auto w-full max-w-[1104px] px-5 sm:px-12 xl:px-0">
            <Notice icon="check">{notice}</Notice>
          </div>
        )
      }
    >
      <div className="mx-auto grid w-full max-w-[1104px] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-14">
        <section className="max-w-[460px]">
          {number > 0 && !member && !added && (
            <div className="mb-5">
              <div aria-hidden className="mb-3 flex max-w-[200px] gap-1.5">
                {STEPS.map((s, i) => (
                  <i key={s} className={`h-1 flex-1 rounded-full ${i < number ? "bg-text" : "bg-sunken"}`} />
                ))}
              </div>
              <p className="text-small text-muted">
                Step {number} of {STEPS.length}
              </p>
            </div>
          )}
          <FocusHead title={title}>{body}</FocusHead>
          <div className="mt-7 flex flex-wrap items-center gap-2">{actions}</div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-small text-muted">
            {back && (
              <button type="button" onClick={back} className={btn("quiet", "sm", "-ml-2.5 text-muted")}>
                <Icon name="arrow-left" size={14} />
                Back
              </button>
            )}
            {leave && (step === "welcome" || step === "waiting-admin") && (
              <Link href="/dashboard" className={btn("quiet", "sm", "-ml-2.5 text-muted")}>
                <Icon name="arrow-left" size={14} />
                Back
              </Link>
            )}
            {step === "extension" && !member && (
              <button type="button" onClick={skipExtension} disabled={skipping} className={`cursor-pointer ${link}`}>
                {skipping ? "One moment…" : "Not using Chrome? Skip for now"}
              </button>
            )}
          </div>
        </section>
        <aside>{video ? <GuideVideo key={step} src={`https://assets.showthrough.com/${video.file}.mp4`} gif={`https://assets.showthrough.com/${video.file}.gif`} label={video.label} /> : <OwnershipPicture />}</aside>
      </div>
    </FocusPage>
  );
}

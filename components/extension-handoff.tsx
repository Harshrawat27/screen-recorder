"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui";
import { site } from "@/lib/site";

export type ExtensionConfig = {
  version: 1;
  email: string;
  /** The account's id, so the extension can find this person's profile photo. */
  userId: string;
  space: string;
  uploadUrl: string;
  uploadKey: string;
  ownerId?: string;
  teamName?: string;
  /** Spaces of every team they're still on; the extension forgets the others. */
  teams?: string[];
  mediaBase: string;
  playerBase: string;
};

// The Showthrough extension runs a tiny script on this page only. We hand it the
// account settings through window messages, and it confirms when they're saved.
export function ExtensionHandoff({
  config,
  afterJoin = false,
  onboarding = false,
}: {
  config: ExtensionConfig;
  afterJoin?: boolean;
  /** From the last onboarding step: once connected, a moment's "Connected", then the dashboard. */
  onboarding?: boolean;
}) {
  const [status, setStatus] = useState<"waiting" | "connected" | "missing">("waiting");

  useEffect(() => {
    let done = false;
    const send = () => window.postMessage({ type: "showthrough:config", config }, window.location.origin);
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (event.data?.type === "showthrough:connected" && !done) {
        done = true;
        setStatus("connected");
        const marked = fetch("/api/extension/connected", { method: "POST" }).catch(() => {});
        if (afterJoin || onboarding) marked.finally(() => window.setTimeout(() => window.location.replace("/dashboard"), onboarding ? 1500 : 1200));
      }
    };
    window.addEventListener("message", onMessage);
    send();
    const retry = window.setInterval(() => !done && send(), 1000);
    const giveUp = window.setTimeout(() => {
      if (done) return;
      // Just joined a team and there's no extension here: no need to stop them on this page.
      // The dashboard shows them how to add it.
      if (afterJoin) window.location.replace("/dashboard");
      else setStatus("missing");
    }, 4000);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(retry);
      window.clearTimeout(giveUp);
    };
  }, [config, afterJoin, onboarding]);

  // Recording into someone else's team (they're not the admin).
  const member = Boolean(config.ownerId && config.ownerId !== config.userId);

  if (status === "connected" && onboarding) {
    return (
      <div role="status" className="text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-success text-white">
          <svg viewBox="0 0 20 20" fill="none" className="size-7" aria-hidden>
            <path d="M5 10.5l3.2 3.2L15 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <h1 className="mt-6 text-[28px] font-bold tracking-[-0.02em]">Yes, connected!</h1>
        <p className="mt-2 text-muted">You&rsquo;re all set to record. Taking you to your library…</p>
      </div>
    );
  }

  if (status === "connected") {
    return (
      <div role="status">
        <span className="grid size-12 place-items-center rounded-full bg-success text-white">
          <svg viewBox="0 0 20 20" fill="none" className="size-6" aria-hidden>
            <path d="M5 10.5l3.2 3.2L15 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <h1 className="mt-6 text-[28px] font-bold tracking-[-0.02em]">
          {afterJoin && config.teamName ? `You're in ${config.teamName}` : "Extension connected"}
        </h1>
        <p className="mt-2 text-muted">
          {afterJoin ? (
            <>Your extension is ready for this team. Taking you to your library…</>
          ) : (
            <>
              Click the Showthrough icon in Chrome&rsquo;s toolbar and choose <b>Start recording</b>.{" "}
              {member && config.teamName
                ? `Your videos go to ${config.teamName}.`
                : "Your videos go straight to your own Cloudflare."}
            </>
          )}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {/* A full page load, not a client-side one: the extension only adds its panel to /record when the page loads. */}
          <a href="/record" className={buttonClass("primary", "md")}>
            Start recording
          </a>
          <Link href="/dashboard" className={buttonClass("secondary", "md")}>
            Go to your library
          </Link>
        </div>
      </div>
    );
  }

  if (onboarding && status === "waiting") {
    return (
      <div role="status" className="text-center">
        <span className="mx-auto block size-12 animate-spin rounded-full border-[3px] border-line border-t-text motion-reduce:animate-none" aria-hidden />
        <h1 className="mt-6 text-[28px] font-bold tracking-[-0.02em]">Checking for the extension…</h1>
        <p className="mt-2 text-muted">One moment.</p>
      </div>
    );
  }

  if (onboarding) {
    return (
      <div role="status">
        <h1 className="text-[28px] font-bold tracking-[-0.02em]">Add the extension first</h1>
        <p className="mt-2 text-muted">
          We couldn&rsquo;t find the Showthrough extension in this browser. Add it from the Chrome Web Store, then press Check again.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={site.chromeStoreUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
            Add to Chrome
          </a>
          <button type="button" onClick={() => window.location.reload()} className={buttonClass("secondary", "md")}>
            Check again
          </button>
        </div>
        <Link href="/onboarding" className="mt-6 inline-block text-sm text-muted underline-offset-2 hover:text-text hover:underline">
          ← Back to setup
        </Link>
      </div>
    );
  }

  return (
    <div role="status">
      <h1 className="text-[28px] font-bold tracking-[-0.02em]">
        {status === "waiting" ? (afterJoin ? "You're in. Setting things up…" : "Connecting the extension…") : "Install the extension first"}
      </h1>
      {status === "waiting" ? (
        <p className="mt-2 text-muted">{afterJoin ? "Connecting your Showthrough extension to the team, if it's installed. One moment." : "One moment."}</p>
      ) : (
        <>
          <p className="mt-2 text-muted">We couldn&rsquo;t find the Showthrough extension in this browser. Install it, then this page connects it automatically.</p>
          <a href={site.chromeStoreUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md", "mt-8")}>
            Add to Chrome
          </a>
          <p className="mt-4 text-sm text-muted">Once it&rsquo;s added, come back and refresh this page.</p>
        </>
      )}
    </div>
  );
}

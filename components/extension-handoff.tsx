"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FocusHead } from "@/components/app/focus";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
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
  org,
  afterJoin = false,
  onboarding = false,
}: {
  config: ExtensionConfig;
  /** The organization being connected: another tab may have switched to a different one by now. */
  org: string;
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
        const marked = fetch("/api/extension/connected", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ org }) }).catch(() => {});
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
  }, [config, org, afterJoin, onboarding]);

  // Recording into someone else's team (they're not the admin).
  const member = Boolean(config.ownerId && config.ownerId !== config.userId);

  const add = (
    <a href={site.chromeStoreUrl} target="_blank" rel="noopener noreferrer" className={btn("primary", "lg", "w-full")}>
      Add to Chrome
      <Icon name="arrow-up-right" />
    </a>
  );

  if (status === "connected") {
    const moving = onboarding || afterJoin;
    return (
      <div role="status">
        <FocusHead icon="check" tone="ok" title={afterJoin && config.teamName ? `You’re in ${config.teamName}` : "Extension connected"}>
          {moving
            ? "You’re set to record. Taking you to your library…"
            : `${member && config.teamName ? `Your videos go to ${config.teamName}.` : "Your videos go straight to your own Cloudflare."} Press the Showthrough icon in Chrome to record.`}
        </FocusHead>
        {!moving && (
          <div className="mt-7 flex flex-col gap-2">
            {/* A full page load, not a client-side one: the extension only adds its panel to /record when the page loads. */}
            <a href="/record" className={btn("primary", "lg", "w-full")}>
              Record your first video
            </a>
            <Link href="/dashboard" className={btn("quiet", "lg", "w-full")}>
              Go to your library
            </Link>
          </div>
        )}
      </div>
    );
  }

  if (status === "waiting") {
    return (
      <div role="status">
        <FocusHead icon="loader-circle" busy title={afterJoin ? "You’re in. Setting things up" : onboarding ? "Looking for the extension" : "Connecting the extension"}>
          One moment.
        </FocusHead>
      </div>
    );
  }

  return (
    <div role="status">
      <FocusHead icon="puzzle" title="Add the extension first">
        We looked for it in this browser and it isn&rsquo;t here yet. Add it from the Chrome Web Store, then come back.
      </FocusHead>
      <div className="mt-7 flex flex-col gap-2">
        {add}
        <button type="button" onClick={() => window.location.reload()} className={btn("quiet", "lg", "w-full")}>
          Check again
        </button>
      </div>
      {onboarding && (
        <Link href="/onboarding" className={btn("quiet", "sm", "-ml-2.5 mt-4 text-muted")}>
          <Icon name="arrow-left" size={14} />
          Back to setup
        </Link>
      )}
    </div>
  );
}

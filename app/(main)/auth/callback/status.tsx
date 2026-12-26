"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { OAUTH_STORAGE_KEY, startCloudflareConnect } from "@/components/connect-cloudflare";
import { FocusHead } from "@/components/app/focus";
import { Icon } from "@/components/app/icon";
import { Badge, btn } from "@/components/app/ui";
import { cloudflareRedirectUri } from "@/lib/config";
import { safeNext, withoutContinue } from "@/lib/safe-next";

// Cloudflare sends people back here after "Allow" with ?code=…&state=… (or ?error=…).
type State =
  | { kind: "working" }
  | { kind: "done"; accountName: string | null }
  | { kind: "denied" }
  | { kind: "failed"; message: string; detail?: string };

const STEPS = ["Checking your Cloudflare account", "Creating private storage for your videos", "Setting up your library", "Turning on your video address"];

export function CallbackStatus() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "working" });
  const [step, setStep] = useState(0);
  // Updating from the middle of something: the page to return to, which goes on with it.
  const [back, setBack] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Run after the first paint so the progress screen shows immediately.
    Promise.resolve().then(run);

    function run() {
      const params = new URLSearchParams(window.location.search);
      const fail = (message: string, detail?: string) => setState({ kind: "failed", message, detail });
      let saved: { state: string; verifier: string; back?: string } | null = null;
      try {
        saved = JSON.parse(sessionStorage.getItem(OAUTH_STORAGE_KEY) ?? "null");
      } catch {
        saved = null;
      }
      const back = saved && saved.state === params.get("state") ? safeNext(saved.back, "") : "";
      setBack(back);
      if (params.get("error") === "access_denied") return setState({ kind: "denied" });
      if (params.get("error")) return fail("Cloudflare couldn’t connect.", params.get("error_description") ?? params.get("error") ?? undefined);

      const code = params.get("code");
      if (!code || !saved || saved.state !== params.get("state")) {
        return fail("This Cloudflare response doesn’t match a connection started in this browser. Start again from your dashboard.");
      }
      sessionStorage.removeItem(OAUTH_STORAGE_KEY);

      const ticker = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2500);
      fetch("/api/cloudflare/connect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, verifier: saved.verifier, redirectUri: cloudflareRedirectUri(window.location.origin) }),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (res.status === 401) return fail("Your Showthrough session ended. Sign in, then connect Cloudflare again.");
          if (!res.ok) return fail(data.error ?? "Setup failed.", data.detail);
          setState({ kind: "done", accountName: data.accountName ?? null });
          window.setTimeout(() => (back ? window.location.replace(back) : router.replace("/onboarding")), 1200);
        })
        .catch(() => fail("We lost the connection while setting up. Try again."))
        .finally(() => window.clearInterval(ticker));
    }
  }, [router]);

  if (state.kind === "working" || state.kind === "done") {
    const done = state.kind === "done";
    return (
      <div role="status">
        <FocusHead title={back ? (done ? "You’re up to date" : "Updating") : done ? "Cloudflare is connected" : "Setting up your Cloudflare"}>
          {done && back ? "Taking you back to where you were…" : done ? `${state.accountName ? `Saving to ${state.accountName}. ` : ""}Taking you to the next step…` : "This takes about 30 seconds. Keep this page open."}
        </FocusHead>
        <ol className="mt-7 divide-y divide-line rounded-card border border-line">
          {STEPS.map((label, i) => {
            const complete = done || i < step;
            const active = !done && i === step;
            return (
              <li key={label} className={`flex min-h-12 items-center gap-3 px-4 py-2.5 ${complete || active ? "" : "text-faint"}`}>
                <span className="min-w-0 flex-1">{label}</span>
                {complete ? <Badge tone="ok">Done</Badge> : active ? <Icon name="loader-circle" className="animate-spin text-muted" /> : null}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const failed = state.kind === "failed" ? state : null;
  return (
    <div role="alert">
      <FocusHead icon="triangle-alert" title={back ? "The update didn’t finish" : failed ? "Setup didn’t finish" : "Cloudflare wasn’t connected"}>
        {failed ? failed.message : back ? "You chose not to allow access, so nothing changed. Your videos and links work as before." : "You chose not to allow access. Your videos need somewhere to live, so connect Cloudflare to continue."}
      </FocusHead>
      {failed?.detail && <p className="mt-3 break-words rounded-control bg-ground px-3 py-2 text-small text-muted">{failed.detail}</p>}
      <div className="mt-7 flex flex-col gap-2">
        <button type="button" onClick={() => startCloudflareConnect(back || undefined)} className={btn("primary", "lg", "w-full")}>
          {back ? "Try again" : "Connect again"}
        </button>
        <Link href={back ? withoutContinue(back) : "/onboarding"} className={btn("quiet", "lg", "w-full")}>
          {back ? "Not now" : "Back to setup"}
        </Link>
      </div>
    </div>
  );
}

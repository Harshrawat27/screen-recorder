"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { type ConnectFor, NEW_ORGANIZATION_KEY, OAUTH_STORAGE_KEY, startCloudflareConnect } from "@/components/connect-cloudflare";
import { FocusHead } from "@/components/app/focus";
import { Icon } from "@/components/app/icon";
import { Badge, btn, radio } from "@/components/app/ui";
import { cloudflareRedirectUri } from "@/lib/config";
import { safeNext, withoutContinue } from "@/lib/safe-next";

// Cloudflare sends people back here after "Allow" with ?code=…&state=… (or ?error=…).
type Choice = {
  /** Several accounts in the login; the one they already use when they asked for another; or not the one they asked for. */
  why: "several" | "same" | "not-there";
  accounts: { id: string; name: string; usedBy: string | null }[];
  ticket: string;
};
type State =
  | { kind: "working" }
  | { kind: "choose"; choice: Choice }
  | { kind: "done"; accountName: string | null }
  | { kind: "denied" }
  | { kind: "failed"; message: string; detail?: string };

const STEPS = ["Checking your Cloudflare account", "Creating private storage for your videos", "Setting up your library", "Turning on your video address"];

export function CallbackStatus() {
  const [state, setState] = useState<State>({ kind: "working" });
  const [step, setStep] = useState(0);
  // What this connection is for, so "Connect again" and "Back" stay with the same organization.
  const [what, setWhat] = useState<ConnectFor>({});
  // "Update first" (components/app/ready.tsx): `next` is where they were, and goes on with it.
  const updating = Boolean(what.next && !what.name);
  const started = useRef(false);

  function connect(what: ConnectFor, more: Record<string, string>) {
    setState({ kind: "working" });
    setStep(0);
    const fail = (message: string, detail?: string) => setState({ kind: "failed", message, detail });
    const ticker = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2500);
    fetch("/api/cloudflare/connect", {
      method: "POST",
      headers: { "content-type": "application/json" },
      // Updating from a share page leaves the dashboard on the organization it shows.
      body: JSON.stringify({ org: what.org, where: what.where, like: what.like, stay: Boolean(what.next && !what.next.startsWith("/dashboard")), ...more }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401) return fail("Your Showthrough session ended. Sign in, then connect Cloudflare again.");
        if (!res.ok) return fail(data.error ?? "Setup failed.", data.detail);
        if (data.choose) return setState({ kind: "choose", choice: data.choose as Choice });
        if (what.name) sessionStorage.removeItem(NEW_ORGANIZATION_KEY);
        setState({ kind: "done", accountName: data.accountName ?? null });
        // A full load: the sidebar loaded for "Back" still shows the organization that was open before.
        window.setTimeout(() => window.location.replace(what.next ?? "/onboarding"), 1200);
      })
      .catch(() => fail("We lost the connection while setting up. Try again."))
      .finally(() => window.clearInterval(ticker));
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Run after the first paint so the progress screen shows immediately.
    Promise.resolve().then(run);

    function run() {
      const params = new URLSearchParams(window.location.search);
      const fail = (message: string, detail?: string) => setState({ kind: "failed", message, detail });
      let saved: (ConnectFor & { state: string; verifier: string }) | null = null;
      try {
        saved = JSON.parse(sessionStorage.getItem(OAUTH_STORAGE_KEY) ?? "null");
      } catch {
        saved = null;
      }
      // Only what was started here counts: an answer to something else says nothing about it.
      const ours = saved && saved.state === params.get("state") ? saved : null;
      const { org, name, where, like, next } = ours ?? saved ?? {};
      const what: ConnectFor = { org, name, where, like, next: safeNext(next, "") || undefined };
      setWhat(what);

      if (params.get("error") === "access_denied") return setState({ kind: "denied" });
      if (params.get("error")) return fail("Cloudflare couldn’t connect.", params.get("error_description") ?? params.get("error") ?? undefined);
      const code = params.get("code");
      if (!code || !ours) {
        return fail("This Cloudflare response doesn’t match a connection started in this browser. Start again from your dashboard.");
      }
      sessionStorage.removeItem(OAUTH_STORAGE_KEY);
      connect(what, { code, verifier: ours.verifier, redirectUri: cloudflareRedirectUri(window.location.origin) });
    }
    // Once, when the page opens.
  }, []);

  // A new organization goes back to its popup, filled in as it was, and an update to where it was
  // started. Anything else goes back to setup.
  const back = what.name
    ? { href: "/dashboard?new=organization", label: "Back" }
    : what.next
      ? { href: withoutContinue(what.next), label: "Not now" }
      : { href: "/onboarding", label: "Back to setup" };

  if (state.kind === "working" || state.kind === "done") {
    const done = state.kind === "done";
    return (
      <div role="status">
        <FocusHead title={updating ? (done ? "You’re up to date" : "Updating") : done ? (what.name ? `${what.name} is ready` : "Cloudflare is connected") : what.name ? `Setting up ${what.name}` : "Setting up your Cloudflare"}>
          {!done
            ? "This takes about 30 seconds. Keep this page open."
            : updating
              ? "Taking you back to where you were…"
              : `${state.accountName ? `Saving to ${state.accountName}. ` : ""}${what.name ? "Taking you there…" : "Taking you to the next step…"}`}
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

  if (state.kind === "choose") {
    const { choice } = state;
    return (
      <ChooseAccount
        choice={choice}
        what={what}
        // The choice made here replaces "same" or "another", which this login couldn't settle.
        onChoose={(account) => connect(what, { ticket: choice.ticket, account })}
        back={back}
      />
    );
  }

  const failed = state.kind === "failed" ? state : null;
  return (
    <div role="alert">
      <FocusHead icon="triangle-alert" title={updating ? "The update didn’t finish" : failed ? "Setup didn’t finish" : "Cloudflare wasn’t connected"}>
        {failed
          ? failed.message
          : updating
            ? "You chose not to allow access, so nothing changed. Your videos and links work as before."
            : `You chose not to allow access. ${what.name ? `${what.name}’s` : "Your"} videos need somewhere to live, so connect Cloudflare to continue.`}
      </FocusHead>
      {failed?.detail && <p className="mt-3 break-words rounded-control bg-ground px-3 py-2 text-small text-muted">{failed.detail}</p>}
      <div className="mt-7 flex flex-col gap-2">
        <button type="button" onClick={() => startCloudflareConnect(what)} className={btn("primary", "lg", "w-full")}>
          {updating ? "Try again" : "Connect again"}
        </button>
        <Link href={back.href} className={btn("quiet", "lg", "w-full")}>
          {back.label}
        </Link>
      </div>
    </div>
  );
}

/** Nothing has been made yet: which Cloudflare account should this organization use? */
function ChooseAccount({ choice, what, onChoose, back }: { choice: Choice; what: ConnectFor; onChoose: (account: string) => void; back: { href: string; label: string } }) {
  const { why, accounts } = choice;
  const only = accounts.length === 1 ? accounts[0] : null;
  const [picked, setPicked] = useState(only?.id ?? "");
  const users = [...new Set(accounts.flatMap((a) => a.usedBy ?? []))].join(" and ");
  const words = {
    several: ["Which Cloudflare account?", "Your login has more than one."],
    same: ["That’s the Cloudflare you already use", `${users} ${users.includes(" and ") ? "live" : "lives"} there. ${what.name ?? "This one"} can too, with separate storage and one bill. For a separate bill, sign in to another Cloudflare account.`],
    "not-there": ["That’s another Cloudflare account", `It isn’t the one you use now. ${what.name ?? "This one"} can live there, with its own bill, or you can sign in to the other one.`],
  }[why];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (picked) onChoose(picked);
      }}
    >
      <FocusHead icon="cloud" title={words[0]}>
        {words[1]}
      </FocusHead>
      <div role="radiogroup" aria-label="Cloudflare account" className="mt-7 flex flex-col gap-2">
        {accounts.map((a) => (
          <label key={a.id} className={`flex cursor-pointer gap-3 rounded-card border p-3.5 ${picked === a.id ? "border-text ring-1 ring-inset ring-text" : "border-line-strong"}`}>
            <input type="radio" name="account" checked={picked === a.id} onChange={() => setPicked(a.id)} className={`${radio} mt-px`} />
            <span className="min-w-0">
              <span className="block break-words font-medium">{a.name}</span>
              {a.usedBy && <span className="block break-words text-small text-muted">{a.usedBy} is here</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="mt-7 flex flex-col gap-2">
        <button type="submit" disabled={!picked} className={btn("primary", "lg", "w-full")}>
          Use this account
        </button>
        {why !== "several" && (
          <button type="button" onClick={() => startCloudflareConnect(what)} className={btn("secondary", "lg", "w-full")}>
            Sign in to another one
          </button>
        )}
        <Link href={back.href} className={btn("quiet", "lg", "w-full")}>
          {back.label}
        </Link>
      </div>
    </form>
  );
}

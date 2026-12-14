"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui";

// Paid plan: share links on your own domain (lib/custom-domain.ts). Type a subdomain, add one
// CNAME record, and once Cloudflare sees it the links become https://<domain>/<id>.

type State = { domain: string; active: boolean } | null;

const inputClass =
  "h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-3.5 text-[15px] text-text outline-none! transition-colors placeholder:text-faint focus:border-text";

function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {}
      }}
      className={buttonClass("ghost", "sm", "shrink-0")}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** The record's name as most DNS providers want it: the part before the root domain. */
const recordName = (domain: string) => domain.split(".").slice(0, -2).join(".") || "@";

export function DomainSetting({ initial, target }: { initial: State; target: string }) {
  const [state, setState] = useState<State>(initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // While the DNS record isn't seen yet, check again every 10 seconds.
  useEffect(() => {
    if (!state || state.active) return;
    const timer = window.setInterval(async () => {
      const res = await fetch("/api/settings/domain", { cache: "no-store" }).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { state: State }) : null;
      if (body) setState(body.state);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [state]);

  async function call(method: "POST" | "DELETE", domain?: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/settings/domain", {
        method,
        headers: { "content-type": "application/json" },
        body: domain ? JSON.stringify({ domain }) : undefined,
      });
      // On the free plan the upgrade popup opens (components/upgrade.tsx).
      if (res.status === 402) return;
      const body = (await res.json().catch(() => ({}))) as { state?: State; error?: string };
      if (!res.ok) throw new Error(body.error || "Couldn’t save that. Try again.");
      setState(body.state ?? null);
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl">Your own domain</h2>
      <p className="mt-2 text-muted">Share links like videos.yourcompany.com/abc instead of showthrough.com.</p>

      {!state ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) void call("POST", input);
          }}
          className="mt-5 flex flex-col gap-2 sm:flex-row"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="videos.yourcompany.com"
            aria-label="Your domain"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className={inputClass}
          />
          <button type="submit" disabled={busy || !input.trim()} className={buttonClass("primary", "md", "shrink-0")}>
            {busy ? "Adding…" : "Add domain"}
          </button>
        </form>
      ) : state.active ? (
        <div className="mt-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-2 rounded-full bg-success" aria-hidden />
            https://{state.domain}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/extension/connect" className={buttonClass("secondary", "sm")}>
              Update the extension
            </Link>
            <button type="button" onClick={() => call("DELETE")} disabled={busy} className={buttonClass("ghost", "sm")}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <p className="text-sm font-semibold">Add this record where you manage {state.domain.split(".").slice(-2).join(".")}</p>
          <div className="mt-3 overflow-hidden rounded-card border border-line text-[13px]">
            {[
              ["Type", "CNAME"],
              ["Name", recordName(state.domain)],
              ["Target", target],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center gap-3 border-t border-line px-4 py-2 first:border-t-0">
                <span className="w-14 shrink-0 text-muted">{label}</span>
                <code className="min-w-0 flex-1 truncate">{value}</code>
                {label !== "Type" && <Copy text={value} />}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">On Cloudflare, set it to DNS only.</p>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <span className="size-2 animate-pulse rounded-full bg-faint" aria-hidden />
            Waiting for the record. Usually a few minutes.
          </p>
          <button type="button" onClick={() => call("DELETE")} disabled={busy} className={buttonClass("ghost", "sm", "mt-3")}>
            Remove
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

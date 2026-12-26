"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/app/icon";
import { Badge, Row, RowMore, Rows, btn, iconBtn, input } from "@/components/app/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLinkItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

// Paid plan: share links on your own domain (lib/custom-domain.ts). Type a subdomain, add one
// CNAME record, and once Cloudflare sees it the links become https://<domain>/<id>.

type State = { domain: string; active: boolean } | null;

function Copy({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy the ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {}
      }}
      className={iconBtn("sm")}
    >
      <Icon name={copied ? "check" : "copy"} size={14} />
    </button>
  );
}

/** The record's name as most DNS providers want it: the part before the root domain. */
const recordName = (domain: string) => domain.split(".").slice(0, -2).join(".") || "@";

export function DomainSetting({ org, initial, target }: { org: string; initial: State; target: string }) {
  const [state, setState] = useState<State>(initial);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // While the DNS record isn't seen yet, check again every 10 seconds.
  useEffect(() => {
    if (!state || state.active) return;
    const timer = window.setInterval(async () => {
      const res = await fetch(`/api/settings/domain?org=${encodeURIComponent(org)}`, { cache: "no-store" }).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { state: State }) : null;
      if (body) setState(body.state);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [org, state]);

  async function call(method: "POST" | "DELETE", domain?: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/settings/domain", {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ org, domain }),
      });
      // On the free plan the upgrade popup opens (components/upgrade.tsx).
      if (res.status === 402) return;
      const body = (await res.json().catch(() => ({}))) as { state?: State; error?: string };
      if (!res.ok) throw new Error(body.error || "Couldn’t save that. Try again.");
      setState(body.state ?? null);
      setValue("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const problem = error && (
    <p role="alert" className="pb-3.5 text-small text-danger">
      {error}
    </p>
  );
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Domain options" disabled={busy} className={iconBtn("sm")}>
        <Icon name="ellipsis" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-52">
        <DropdownMenuLinkItem href="/extension/connect">
          <Icon name="refresh-cw" />
          Update the extension
        </DropdownMenuLinkItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => call("DELETE")}>
          <Icon name="trash-2" />
          Remove domain
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (!state) {
    return (
      <Rows>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) void call("POST", value);
          }}
          className="flex gap-2 py-3.5"
        >
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="videos.yourcompany.com"
            aria-label="Your domain"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className={input("max-w-[360px]")}
          />
          <button type="submit" disabled={busy || !value.trim()} className={btn("secondary")}>
            {busy ? "Adding…" : "Add domain"}
          </button>
        </form>
        {problem}
      </Rows>
    );
  }
  if (state.active) {
    return (
      <Rows>
        <Row title={state.domain} note="New links you copy use it. Old ones keep working.">
          <Badge tone="ok">Connected</Badge>
          {menu}
        </Row>
        {problem}
      </Rows>
    );
  }
  return (
    <Rows>
      <Row title={state.domain} note={`Add this record where you manage ${state.domain.split(".").slice(-2).join(".")}. On Cloudflare, set it to DNS only.`}>
        <span role="status" className="flex items-center gap-2 text-small text-muted">
          <Icon name="loader-circle" size={14} className="animate-spin" />
          Waiting for the record
        </span>
        {menu}
      </Row>
      <RowMore>
        <dl className="grid gap-x-6 gap-y-1 text-small sm:grid-cols-[auto_1fr_2fr] [&>div]:flex [&>div]:items-center [&>div]:gap-1 sm:[&>div]:block">
          <div>
            <dt className="w-16 text-muted">Type</dt>
            <dd className="font-mono leading-7">CNAME</dd>
          </div>
          <div>
            <dt className="w-16 text-muted">Name</dt>
            <dd className="flex min-w-0 items-center gap-1 font-mono">
              <span className="truncate">{recordName(state.domain)}</span>
              <Copy text={recordName(state.domain)} label="name" />
            </dd>
          </div>
          <div>
            <dt className="w-16 text-muted">Value</dt>
            <dd className="flex min-w-0 items-center gap-1 font-mono">
              <span className="truncate">{target}</span>
              <Copy text={target} label="value" />
            </dd>
          </div>
        </dl>
      </RowMore>
      {problem}
    </Rows>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";

// The admin names their team ("Acme Inc."). Invites, the join page and teammates' extensions
// show it; empty means "Harsh's team".
export function TeamNameSetting({ initial, fallback }: { initial: string | null; fallback: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial ?? "");
  const [saved, setSaved] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/team/name", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
      const body = (await res.json().catch(() => ({}))) as { name?: string | null; error?: string };
      if (!res.ok) throw new Error(body.error || "Couldn’t save the name. Try again.");
      setSaved(body.name ?? "");
      setName(body.name ?? "");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save the name. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 max-w-3xl rounded-panel border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl">Team name</h2>
      <p className="mt-1.5 text-muted">Shown on invites and to everyone on your team.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="mt-5 flex flex-col gap-2 sm:flex-row"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder={fallback}
          aria-label="Team name"
          className="h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-3.5 text-[15px] text-text outline-none! transition-colors placeholder:text-faint focus:border-text"
        />
        <button type="submit" disabled={busy || name.trim() === saved.trim()} className={buttonClass("primary", "md", "shrink-0")}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

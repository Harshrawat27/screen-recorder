"use client";

import { useRef, useState } from "react";
import { Problem } from "@/components/app/focus";
import { Icon } from "@/components/app/icon";
import { btn, input } from "@/components/app/ui";

/** Where a locked video's files are, for someone who may watch it (GET or POST /api/v/…/watch). */
export type WatchSources = { ok: true; title: string | null; src: string; poster: string; image: string | null };

const PROBLEMS: Record<string, string> = {
  wrong: "Wrong password. Try again.",
  too_many: "Too many tries. Wait 15 minutes, then try again.",
};

function usePassword(address: string, onOpen: (sources: WatchSources) => void) {
  const field = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!password) return field.current?.focus();
    setBusy(true);
    setProblem(null);
    const res = await fetch(address, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as WatchSources | { ok: false; error: string } | null;
    if (data?.ok) return onOpen(data);
    setBusy(false);
    // Changed while they were typing: the page shows what's needed now.
    if (data && ["sign_in", "not_shared", "not_found"].includes(data.error)) return window.location.reload();
    setProblem(PROBLEMS[data?.error ?? ""] ?? "Something went wrong. Try again in a moment.");
    field.current?.select();
  }

  return {
    busy,
    problem,
    submit,
    field: {
      ref: field,
      type: "password",
      value: password,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value),
      "aria-invalid": Boolean(problem),
      autoComplete: "off",
      maxLength: 200,
    } as const,
  };
}

/** On the video's own page, or a folder's. */
export function WatchPassword({ space, id, folder }: { space: string; id: string; folder: boolean }) {
  // The page is made again on the server, now with what's behind it.
  const { busy, problem, submit, field } = usePassword(folder ? `/api/f/${space}/${id}/open` : `/api/v/${space}/${id}/watch`, () => window.location.reload());
  return (
    <form onSubmit={submit} className="mt-7">
      <label className="block">
        <span className="mb-1.5 block font-medium">Password</span>
        <input {...field} autoFocus className={input("h-11! px-3.5!")} />
      </label>
      {problem && (
        <div className="mt-2">
          <Problem>{problem}</Problem>
        </div>
      )}
      <button type="submit" disabled={busy} className={btn("primary", "lg", "mt-3 w-full")}>
        {busy ? "Opening…" : folder ? "Open" : "Watch"}
      </button>
    </form>
  );
}

/** Inside an embed on another website: small, in the middle of the player. */
export function EmbedPassword({ space, id, onOpen }: { space: string; id: string; onOpen: (sources: WatchSources) => void }) {
  const { busy, problem, submit, field } = usePassword(`/api/v/${space}/${id}/watch`, onOpen);
  return (
    <form onSubmit={submit} className="w-[280px] max-w-full">
      <Icon name="lock" size={24} className="mx-auto mb-3.5 [@media(max-height:200px)]:hidden" />
      <label className="block">
        <b className="mb-3.5 block text-heading [@media(max-height:200px)]:mb-2">This video has a password</b>
        <input {...field} aria-label="Password" placeholder="Password" className={input("bg-white/10! text-white!")} />
      </label>
      {problem && (
        <p role="alert" className="mt-1.5 text-small text-danger">
          {problem}
        </p>
      )}
      <button type="submit" disabled={busy} className={btn("primary", "md", "mt-2 w-full")}>
        {busy ? "Opening…" : "Watch"}
      </button>
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/app/icon";
import { LogoDrop, shrinkLogo, useLogoDrop } from "@/components/app/logo";
import { Field, OrgMark, btn, iconBtn, input, radio } from "@/components/app/ui";
import { NEW_ORGANIZATION_KEY, startCloudflareConnect } from "@/components/connect-cloudflare";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { openUpgrade } from "@/components/upgrade";
import type { NewOrganization } from "@/lib/new-organization";
import { site } from "@/lib/site";

// "New organization", wherever it's pressed: the switcher, General settings and Billing. What
// opens is decided on the server (lib/new-organization.ts). Coming back from Cloudflare or from
// paying, the page's address says ?new=organization and it carries on by itself.

type Value = {
  /** Undefined while Business can't be bought yet and they don't have it: the buttons aren't shown. */
  add?: () => void;
};
const Context = createContext<Value>({});
export const useOrganizations = () => useContext(Context);

/** What they typed, kept in this tab while Cloudflare's screen is open. */
type Draft = { id?: string; name: string; logo: string | null; file: string; where: "same" | "another" };
const EMPTY: Draft = { name: "", logo: null, file: "", where: "same" };

function savedDraft(): Draft | null {
  try {
    return { ...EMPTY, ...(JSON.parse(sessionStorage.getItem(NEW_ORGANIZATION_KEY) ?? "null") as Draft) };
  } catch {
    return null;
  }
}
const forgetDraft = () => sessionStorage.removeItem(NEW_ORGANIZATION_KEY);

/** This page's address without what we add to it. Where Cloudflare and paying come back to. */
function here() {
  const url = new URL(window.location.href);
  for (const key of ["new", "confirming", "checkout", "payment_id", "status"]) url.searchParams.delete(key);
  return url.pathname + url.search;
}

/** Paying comes back to this page, and carries on with the new organization if they were adding one. */
const buyLink = (adding: boolean) => `/buy?${new URLSearchParams({ plan: "business", back: here(), ...(adding ? { new: "1" } : {}) })}`;

export function OrganizationsProvider({ current, state, children }: { /** The organization the dashboard shows. */ current: string; state: NewOrganization; children: React.ReactNode }) {
  const [open, setOpen] = useState<"form" | "price" | "confirming" | null>(null);
  const [again, setAgain] = useState("");
  const { step } = state;
  function checkAgain() {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- an API route that redirects back here
    window.location.assign(`/api/billing/return?${again}`);
  }
  useFollowTabs(current);

  const add = useCallback(() => {
    if (step === "plans") return openUpgrade("organizations");
    if (step === "update") {
      // UPDATE FIRST: open the "Update first" popup here. Its button starts the update with
      // startCloudflareConnect({ org: current, next: `${here()}?new=organization` }), and this
      // continues when they're back. Until then the server never answers "update".
      return;
    }
    if (step === "price" || step === "write") return setOpen("price");
    if (step === "form") return setOpen("form");
  }, [step]);

  // Back from Cloudflare's Allow screen, from an update, or from paying.
  useEffect(() => {
    const url = new URL(window.location.href);
    const go = url.searchParams.get("new") === "organization";
    const confirming = url.searchParams.get("confirming");
    if (!go && confirming === null) return;
    url.searchParams.delete("new");
    url.searchParams.delete("confirming");
    window.history.replaceState(window.history.state, "", url);
    // After this first paint, so the page is there behind the popup.
    const timer = window.setTimeout(() => {
      if (confirming !== null && step !== "form") {
        setAgain(confirming);
        setOpen("confirming");
      } else if (go) add();
    });
    return () => window.clearTimeout(timer);
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<Value>(() => ({ add: step === "hidden" ? undefined : add }), [add, step]);
  const close = () => setOpen(null);

  return (
    <Context.Provider value={value}>
      {children}
      <NewOrganizationDialog open={open === "form"} onClose={close} same={state.same ?? null} />
      <BusinessDialog open={open === "price"} onClose={close} state={state} />
      <Dialog open={open === "confirming"} onOpenChange={(next) => !next && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>We’re confirming your payment</DialogTitle>
            <DialogDescription>This usually takes a few seconds.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose className={btn("quiet")}>Close</DialogClose>
            <button type="button" onClick={checkAgain} className={btn("primary")}>
              Check again
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Context.Provider>
  );
}

const OPEN_ORG = "showthrough:org";

/**
 * The dashboard shows one organization at a time, in every tab: switching in one tab moves the
 * others to it too. Otherwise a folder made in an old tab would land in the other organization.
 */
function useFollowTabs(current: string) {
  const router = useRouter();
  useEffect(() => {
    localStorage.setItem(OPEN_ORG, current);
  }, [current]);
  useEffect(() => {
    const follow = () => {
      const open = localStorage.getItem(OPEN_ORG);
      if (!open || open === current) return;
      router.push("/dashboard");
      router.refresh();
    };
    const seen = () => document.visibilityState === "visible" && follow();
    const changed = (e: StorageEvent) => e.key === OPEN_ORG && follow();
    window.addEventListener("storage", changed);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.removeEventListener("storage", changed);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [current, router]);
}

// ---- What Business costs them -------------------------------------------------------------------

function BusinessDialog({ open, onClose, state, adding = true }: { open: boolean; onClose: () => void; state: NewOrganization; /** They pressed "New organization", so its popup follows. */ adding?: boolean }) {
  const write = state.step === "write";
  const perks = ["Unlimited organizations", "A separate logo for each", "A separate custom domain for each", "Separate people and library for each"];
  if (state.macs) perks.push(`${state.macs} more Mac licenses`);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upgrade to Business</DialogTitle>
          <DialogDescription>{write ? "You bought Showthrough on AppSumo, so we set this up with you." : "You pay only the difference."}</DialogDescription>
        </DialogHeader>
        <ul className="mt-5 flex flex-col gap-2.5">
          {perks.map((perk) => (
            <li key={perk} className="flex gap-2.5">
              <Icon name="check" className="mt-0.5 text-muted" />
              {perk}
            </li>
          ))}
        </ul>
        {!write && (
          <p className="mt-5">
            <b className="tabular text-display font-semibold tracking-[-0.02em]">${state.price}</b>
            <span className="ml-1.5 text-muted">once, for life</span>
          </p>
        )}
        <DialogFooter>
          <DialogClose className={btn("quiet")}>Cancel</DialogClose>
          {write ? (
            <a href={WRITE_TO_US} className={btn("primary")}>
              Write to us
            </a>
          ) : (
            <button type="button" onClick={() => window.location.assign(buyLink(adding))} className={btn("primary")}>
              Upgrade to Business
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const WRITE_TO_US = `mailto:${site.contactEmail}?subject=${encodeURIComponent("Business plan (I bought on AppSumo)")}`;

// ---- The two popups -----------------------------------------------------------------------------

const toDataUrl = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = () => fail(new Error("We couldn’t open that picture. Try another one."));
    reader.readAsDataURL(blob);
  });

function NewOrganizationDialog({ open, onClose, same }: { open: boolean; onClose: () => void; same: { id: string; name: string } | null }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [page, setPage] = useState<"name" | "where">("name");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [logoError, setLogoError] = useState("");
  const [wasOpen, setWasOpen] = useState(false);
  // Opening it: what they had when they went to Cloudflare, or nothing yet.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const saved = savedDraft();
      setDraft(saved ?? EMPTY);
      setPage(saved?.name && same ? "where" : "name");
      setBusy(false);
      setError("");
      setLogoError("");
    }
  }

  const name = draft.name.replace(/\s+/g, " ").trim();
  const change = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }));

  async function pickLogo(file: File) {
    setLogoError("");
    try {
      change({ logo: await toDataUrl(await shrinkLogo(file)), file: file.name });
    } catch (err) {
      setLogoError((err as Error).message);
    }
  }

  const { over, area } = useLogoDrop((file) => page === "name" && pickLogo(file));

  async function toCloudflare() {
    if (busy || !name) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("name", name);
      if (draft.id) form.set("draft", draft.id);
      if (draft.logo) form.set("logo", await (await fetch(draft.logo)).blob());
      const res = await fetch("/api/organizations", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !body.id) throw new Error(body.error || "Something went wrong. Try again.");
      sessionStorage.setItem(NEW_ORGANIZATION_KEY, JSON.stringify({ ...draft, name, id: body.id }));
      const where = same ? draft.where : undefined;
      await startCloudflareConnect({ org: body.id, name, where, like: where && same?.id, next: "/dashboard" });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const onward = (
    <button type="submit" disabled={busy || !name} className={btn("primary")}>
      {busy ? "Opening Cloudflare…" : "Continue to Cloudflare"}
      {!busy && <Icon name="arrow-up-right" size={14} />}
    </button>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next || busy) return;
        forgetDraft();
        onClose();
      }}
    >
      <DialogContent {...area}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name) return;
            if (page === "name" && same) setPage("where");
            else void toCloudflare();
          }}
        >
          {page === "name" ? (
            <>
              <DialogHeader>
                <DialogTitle>New organization</DialogTitle>
              </DialogHeader>
              <div className="mt-5">
                <Field label="Name">
                  <input autoFocus value={draft.name} maxLength={60} onChange={(e) => change({ name: e.target.value })} placeholder="Halden" autoComplete="off" className={input()} />
                </Field>
              </div>
              <div className="mt-4" role="group" aria-label="Logo, optional">
                <div aria-hidden className="mb-1.5 flex items-baseline justify-between font-medium">
                  Logo <span className="text-small font-normal text-faint">Optional</span>
                </div>
                {draft.logo ? (
                  <div className="flex items-center gap-3.5 rounded-card border border-line p-3">
                    <OrgMark name={name} logo={draft.logo} size="xl" />
                    <span className="min-w-0 flex-1 truncate font-medium">{draft.file}</span>
                    <button type="button" onClick={() => change({ logo: null, file: "" })} aria-label="Remove the logo" className={iconBtn("sm")}>
                      <Icon name="x" />
                    </button>
                  </div>
                ) : (
                  <LogoDrop onPick={pickLogo} over={over} />
                )}
                {logoError && (
                  <p role="alert" className="mt-1.5 text-small text-danger">
                    {logoError}
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="break-words">Where should {name}’s videos live?</DialogTitle>
              </DialogHeader>
              <div role="radiogroup" aria-label={`Where should ${name}’s videos live?`} className="mt-5 flex flex-col gap-2">
                {(
                  [
                    ["same", `Same Cloudflare as ${same?.name}`, "Separate storage, one bill"],
                    ["another", "Another Cloudflare account", "Its own storage and its own bill"],
                  ] as const
                ).map(([id, title, note]) => (
                  <label key={id} className={`flex cursor-pointer gap-3 rounded-card border p-3.5 ${draft.where === id ? "border-text ring-1 ring-inset ring-text" : "border-line-strong"}`}>
                    <input type="radio" name="where" checked={draft.where === id} onChange={() => change({ where: id })} className={`${radio} mt-px`} />
                    <span className="min-w-0">
                      <span className="block break-words font-medium">{title}</span>
                      <span className="block text-small text-muted">{note}</span>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="mt-4 text-small text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            {page === "name" ? (
              <DialogClose className={btn("quiet")} disabled={busy}>
                Cancel
              </DialogClose>
            ) : (
              <button type="button" onClick={() => setPage("name")} disabled={busy} className={btn("quiet")}>
                Back
              </button>
            )}
            {page === "name" && same ? (
              <button type="submit" disabled={!name} className={btn("primary")}>
                Next
              </button>
            ) : (
              onward
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---- Buttons ------------------------------------------------------------------------------------

/** The dashed button in General settings and Billing. Not there while it leads nowhere. */
export function NewOrganizationButton({ full = false }: { full?: boolean }) {
  const { add } = useOrganizations();
  if (!add) return null;
  return (
    <button type="button" onClick={add} className={btn("new", "md", full ? "w-full" : "")}>
      <Icon name="plus" />
      New organization
    </button>
  );
}

/** "Upgrade" in Billing: what Business costs them, then the checkout, and back to Billing. */
export function UpgradeToBusiness({ state }: { state: NewOrganization }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn("secondary")}>
        {state.step === "write" ? "Write to us" : "Upgrade"}
      </button>
      <BusinessDialog open={open} onClose={() => setOpen(false)} state={state} adding={false} />
    </>
  );
}

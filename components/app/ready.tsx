"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
import { startCloudflareConnect } from "@/components/connect-cloudflare";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { openUpgrade } from "@/components/upgrade";
import type { Lock, PaidFeature } from "@/lib/plan";
import { CONTINUE, withoutContinue } from "@/lib/safe-next";
import type { Standing } from "@/lib/standing";

// Pressing something their version or plan doesn't have yet. One order, for every feature:
//
//   1. "Update first", if they pay and their Worker is older than the feature needs
//   2. the upgrade popup, if their plan is lower
//   3. what they pressed
//
// Cloudflare and checkout both leave the site. The address to come back to carries what was pressed,
// and the page goes on with it. Free accounts skip the update and see the plans; teammates are told
// who to ask. A new feature needs its version in PAID_FEATURES (lib/plan.ts), and then:
//
//   const { ready } = useReady();
//   onClick={() => ready("whoCanWatch", open, { as: `watch:${id}` })}
//   useContinue("watch", (id) => ready("whoCanWatch", …));   // back from Cloudflare or a payment

type Options = {
  /** What to go on with after coming back: "<name>:<anything>", for useContinue("<name>"). */
  as?: string;
  /** False: only the version matters here, because what opens shows by itself what the plan adds. */
  plan?: boolean;
  /** Something else was shown instead. */
  onStop?: () => void;
};
type Ready = (feature: PaidFeature, run: () => void, options?: Options) => void;

const Context = createContext<{ ready: Ready; forget: () => void; /** Why their plan doesn't have it, for a badge. */ lockOf: (feature: PaidFeature) => Lock | null }>({
  ready: (_feature, run) => run(),
  forget: () => {},
  lockOf: () => null,
});
export const useReady = () => useContext(Context);

type Ask =
  | { kind: "update"; org: string | null; needs: number; has: number; admin: string | null; included: boolean; back: string }
  | { kind: "plan"; admin: string };

/** This page's address, to come back to and go on with `as`. */
function addressFor(as: string | undefined) {
  const url = new URL(window.location.href);
  if (as) url.searchParams.set(CONTINUE, as);
  else url.searchParams.delete(CONTINUE);
  return url.pathname + url.search;
}

export function ReadyProvider({ standing: first, children }: { standing: Standing; children: React.ReactNode }) {
  const standing = useRef(first);
  useEffect(() => {
    standing.current = first;
  }, [first]);
  // They may have updated or paid since this page was made: ask the server before saying no again.
  const old = useRef(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [open, setOpen] = useState(false);

  const ready = useCallback<Ready>((feature, run, { as, plan = true, onStop } = {}) => {
    const show = (next: Ask) => {
      setAsk(next);
      setOpen(true);
    };
    const decide = () => {
      const { org, version, admin, paid, appsumo, needs } = standing.current;
      const { version: wanted, lock } = needs[feature];
      const behind = paid && version < wanted;
      if (!behind && !(plan && lock)) return run();
      old.current = true;
      onStop?.();
      const back = addressFor(as);
      if (behind || lock === "update") show({ kind: "update", org, needs: wanted, has: version, admin, included: lock !== "update", back });
      else if (admin) show({ kind: "plan", admin });
      else openUpgrade(feature, { upgrade: lock === "upgrade", appsumo, back });
    };
    const { space } = standing.current;
    if (!old.current || !space) return decide();
    fetch(`/api/standing?space=${space}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Standing>) : null))
      .catch(() => null)
      .then((now) => {
        if (now) standing.current = now;
        decide();
      });
  }, []);
  const value = useMemo(() => ({ ready, forget: () => void (old.current = true), lockOf: (feature: PaidFeature) => first.needs[feature].lock }), [ready, first]);

  return (
    <Context.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>{ask?.kind === "update" ? <UpdateFirst ask={ask} /> : ask && <AskToUpgrade admin={ask.admin} />}</DialogContent>
      </Dialog>
    </Context.Provider>
  );
}

function UpdateFirst({ ask }: { ask: Extract<Ask, { kind: "update" }> }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { org, needs, has, admin, included, back } = ask;

  async function update() {
    setPending(true);
    setError("");
    try {
      await startCloudflareConnect({ org: org ?? undefined, next: back });
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Update first</DialogTitle>
        <DialogDescription>
          {admin
            ? `This needs version ${needs}. Ask ${admin} to press Update.`
            : included
              ? `This needs version ${needs} and you have version ${has}. It takes about 10 seconds, and your videos and links stay as they are.`
              : `This needs version ${needs}, which isn’t included in your purchase.`}
        </DialogDescription>
      </DialogHeader>
      {error && (
        <p role="alert" className="mt-3 text-small text-danger">
          {error}
        </p>
      )}
      <DialogFooter>
        {admin ? (
          <DialogClose className={btn("secondary")}>OK</DialogClose>
        ) : (
          <>
            <DialogClose className={btn("quiet")}>Cancel</DialogClose>
            {included ? (
              <button type="button" onClick={update} disabled={pending} className={btn("primary")}>
                {pending ? "Opening Cloudflare…" : "Update"}
                {!pending && <Icon name="arrow-up-right" size={14} />}
              </button>
            ) : (
              <a href="/support" className={btn("primary")}>
                Get help
              </a>
            )}
          </>
        )}
      </DialogFooter>
    </>
  );
}

const AskToUpgrade = ({ admin }: { admin: string }) => (
  <>
    <DialogHeader>
      <DialogTitle>Not in your team&rsquo;s plan</DialogTitle>
      <DialogDescription>Ask {admin} to upgrade. Then it turns on for everyone.</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <DialogClose className={btn("secondary")}>OK</DialogClose>
    </DialogFooter>
  </>
);

/**
 * Back from Cloudflare or a payment: goes on with what was pressed. `run` gets what followed
 * "<name>:" and presses it again, so what's still missing (an upgrade after the update) comes next.
 * Answering false leaves it for another part of the page.
 */
export function useContinue(name: string, run: (rest: string) => void | false) {
  const { forget } = useReady();
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get(CONTINUE);
    if (!wanted?.startsWith(`${name}:`)) return;
    forget();
    if (latest.current(wanted.slice(name.length + 1)) === false) return;
    // Once: reloading or sharing this address doesn't do it again.
    window.history.replaceState(window.history.state, "", withoutContinue(window.location.pathname + window.location.search + window.location.hash));
  }, [name, forget]);
}

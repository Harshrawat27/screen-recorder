"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/app/icon";
import { Field, btn, input } from "@/components/app/ui";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Invite = { token: string; email: string; link: string; emailed?: boolean };

/** Inviting someone: their email, then the link to send them. Opened by every "+" next to the team. */
export function InviteDialog({ org, open, onClose }: { org: string; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function reset() {
    setEmail("");
    setInvite(null);
    setCopied(false);
    setError("");
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/team/invites", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ org, email }) });
      const body = (await res.json().catch(() => ({}))) as { invite?: Invite; emailed?: boolean; error?: string };
      if (!res.ok || !body.invite) throw new Error(body.error || "Something went wrong. Try again.");
      setInvite({ ...body.invite, emailed: body.emailed });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite!.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()} onOpenChangeComplete={(isOpen) => !isOpen && reset()}>
      <DialogContent>
        {invite ? (
          <>
            <DialogHeader>
              <DialogTitle>Invite ready</DialogTitle>
              <DialogDescription>
                {invite.emailed ? `We emailed this link to ${invite.email}.` : `Send this link to ${invite.email}.`} It only works for that email.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 flex gap-2">
              <input readOnly value={invite.link} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} className={input()} />
              <button type="button" onClick={copy} className={btn("primary")}>
                <Icon name={copied ? "check" : "link"} />
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <DialogFooter>
              <button type="button" onClick={reset} className={btn("new", "md", "sm:mr-auto")}>
                <Icon name="plus" />
                Invite someone else
              </button>
              <DialogClose className={btn("secondary")}>Done</DialogClose>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={create}>
            <DialogHeader>
              <DialogTitle>Invite someone</DialogTitle>
              <DialogDescription>They sign in with this email. Their videos go to your Cloudflare.</DialogDescription>
            </DialogHeader>
            <div className="mt-5">
              <Field label="Email" error={error}>
                <input
                  autoFocus
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  aria-invalid={error ? true : undefined}
                  className={input()}
                />
              </Field>
            </div>
            <DialogFooter>
              <DialogClose className={btn("quiet")}>Cancel</DialogClose>
              <button type="submit" disabled={busy || !email.trim()} className={btn("primary")}>
                {busy ? "Creating…" : "Create invite"}
              </button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

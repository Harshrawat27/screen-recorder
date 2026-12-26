"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Row, btn, input } from "@/components/app/ui";

// "Disconnect" in Settings, Storage. It asks the person to type "disconnect" first,
// because their library and share links stop working here until they connect again.

const WORD = "disconnect";

export function DisconnectCloudflare({ org, email, space }: { org: string; email: string; space: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const ready = typed.trim().toLowerCase() === WORD;

  async function disconnect(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/cloudflare/disconnect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ org }) });
      if (!res.ok) throw new Error();
      // Tell the extension (if it's installed) to forget this connection too.
      window.postMessage({ type: "showthrough:disconnected", email, space }, window.location.origin);
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Couldn't disconnect. Try again in a moment.");
      setBusy(false);
    }
  }

  return (
    <>
      <Row title="Disconnect" note="Nothing is deleted. Recording stops until you connect again.">
        <button type="button" onClick={() => setOpen(true)} className={btn("danger-quiet")}>
          Disconnect
        </button>
      </Row>

      <Dialog
        open={open}
        onOpenChange={(next) => !next && !busy && setOpen(false)}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) {
            setTyped("");
            setError("");
          }
        }}
      >
        <DialogContent>
          <form onSubmit={disconnect}>
            <DialogHeader>
              <DialogTitle>Disconnect Cloudflare?</DialogTitle>
              <DialogDescription>
                Nothing is deleted: your videos stay in your account. But your library here is empty, share links don&rsquo;t open and the
                extension stops recording. Connect the same account later and everything comes back, links included.
              </DialogDescription>
            </DialogHeader>
            <label className="mt-5 block">
              <span className="mb-1.5 block">
                Type <b className="font-semibold">{WORD}</b> to confirm
              </span>
              <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} className={input()} />
            </label>
            {error && (
              <p role="alert" className="mt-2 text-small text-danger">
                {error}
              </p>
            )}
            <DialogFooter>
              <DialogClose className={btn("quiet")} disabled={busy}>
                Cancel
              </DialogClose>
              <button type="submit" disabled={!ready || busy} className={btn("danger")}>
                {busy ? "Disconnecting…" : "Disconnect"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

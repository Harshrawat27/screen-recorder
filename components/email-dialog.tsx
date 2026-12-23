"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonClass } from "@/components/ui";
import { type EmailPreview, copyForEmail, emailPreview } from "@/lib/email-preview";

// "Copy for email": a moving preview that opens the video, ready to paste into Gmail or Outlook.
export function EmailDialog({ space, id, open, onOpenChange }: { space: string; id: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Copy for email</DialogTitle>
          <DialogDescription>Paste it into Gmail, Outlook or any email. Clicking it opens your video.</DialogDescription>
        </DialogHeader>
        {open && <Preview key={`${space}/${id}`} space={space} id={id} />}
      </DialogContent>
    </Dialog>
  );
}

function Preview({ space, id }: { space: string; id: string }) {
  const [preview, setPreview] = useState<EmailPreview | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    emailPreview(space, id)
      .then((p) => live && setPreview(p))
      .catch((err: Error) => live && setError(err.message || "Something went wrong. Try again."));
    return () => {
      live = false;
    };
  }, [space, id]);

  async function copy() {
    if (!preview) return;
    try {
      await copyForEmail(preview);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Your browser didn't allow copying. Try again in Chrome.");
    }
  }

  return (
    <>
      <div className="mt-5 grid aspect-video place-items-center overflow-hidden rounded-xl border border-line bg-sunken">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- served from the sender's own Cloudflare
          <img src={preview.gif} alt="The moving preview" className="size-full object-contain" />
        ) : (
          !error && <p className="text-sm text-muted">Making the preview…</p>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-muted">
          {error}
        </p>
      )}
      <button type="button" onClick={copy} disabled={!preview} className={buttonClass("primary", "md", "mt-5")}>
        {copied ? "Copied" : "Copy for email"}
      </button>
    </>
  );
}

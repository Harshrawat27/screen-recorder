"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
import { type EmailPreview, copyForEmail, emailPreview } from "@/lib/email-preview";

// "Copy for email": a moving preview that opens the video, ready to paste into Gmail or Outlook.
export function EmailDialog({ space, id, open, onOpenChange }: { space: string; id: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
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

  // Locked: only its link. A picture would show the video to anyone the email is forwarded to.
  const plain = preview && !preview.gif;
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
      {plain && <p className="mt-5 text-pretty text-muted">Not everyone can watch this video, so there&rsquo;s no picture. You get a plain link to paste.</p>}
      <div className={`mt-5 aspect-video place-items-center overflow-hidden rounded-card bg-sunken ${plain ? "hidden" : "grid"}`}>
        {preview?.gif ? (
          // eslint-disable-next-line @next/next/no-img-element -- served from the sender's own Cloudflare
          <img src={preview.gif} alt="The moving preview" className="size-full object-contain" />
        ) : (
          !error && <p className="flex items-center gap-2 text-muted"><Icon name="loader-circle" className="animate-spin" />Making the preview…</p>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-4 text-small text-muted">
          {error}
        </p>
      )}
      <DialogFooter>
        <button type="button" onClick={copy} disabled={!preview} className={btn("primary")}>
          <Icon name={copied ? "check" : "copy"} />
          {copied ? "Copied" : plain ? "Copy link" : "Copy"}
        </button>
      </DialogFooter>
    </>
  );
}

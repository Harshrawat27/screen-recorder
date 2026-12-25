"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/app/icon";
import { Field, btn, input } from "@/components/app/ui";
import { embedCode, embedUrl } from "@/lib/embed";

// "Embed": the code to put this video on any website (Notion, Webflow, WordPress, a help centre).
export function EmbedDialog({
  space,
  id,
  title,
  open,
  onOpenChange,
}: {
  space: string;
  id: string;
  title?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const code = embedCode(space, id, title);
  const copy = async (what: "code" | "link") => {
    await navigator.clipboard?.writeText(what === "code" ? code : `${window.location.origin}/v/${space}/${id}`).catch(() => {});
    setCopied(what);
    window.setTimeout(() => setCopied(null), 2000);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]!">
        <DialogHeader>
          <DialogTitle>Embed</DialogTitle>
          <DialogDescription>Plays right on your page, like any video player. In Notion and Medium, pasting the link is enough.</DialogDescription>
        </DialogHeader>
        <div className="mt-5 overflow-hidden rounded-card bg-stage">
          <iframe src={embedUrl(space, id).replace(/^https?:\/\/[^/]+/, "")} title="Preview" className="block aspect-video w-full border-0" allow="fullscreen" />
        </div>
        <div className="mt-4">
          <Field label="Code">
            <textarea readOnly value={code} rows={3} onFocus={(e) => e.currentTarget.select()} className={input("h-auto! resize-none py-2.5 font-mono text-small!")} />
          </Field>
        </div>
        <DialogFooter>
          <button type="button" onClick={() => copy("link")} className={btn("secondary")}>
            {copied === "link" ? "Copied" : "Copy link"}
          </button>
          <button type="button" onClick={() => copy("code")} className={btn("primary")}>
            <Icon name={copied === "code" ? "check" : "copy"} />
            {copied === "code" ? "Copied" : "Copy code"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

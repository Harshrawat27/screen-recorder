"use client";

import { useState } from "react";
import { useReady } from "@/components/app/ready";
import { Row } from "@/components/app/ui";
import { Switch } from "@/components/app/switch";

// Whether captions, a title and a summary are written for this organization's videos. Off: nothing
// is listened to any more, and the ones there are don't show on the pages.
export function CaptionsSetting({ org, initialOn }: { org: string; initialOn: boolean }) {
  const { ready } = useReady();
  const [on, setOn] = useState(initialOn);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(next: boolean) {
    setOn(next);
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/settings/captions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ org, off: !next }),
      });
      if (res.status === 402) return setOn(!next); // the upgrade popup opens by itself
      if (!res.ok) throw new Error();
    } catch {
      setOn(!next);
      setError("Couldn’t save that. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Row
      title="Captions, title and summary"
      note={
        error ? (
          <span role="alert" className="text-danger">
            {error}
          </span>
        ) : (
          "Written by your own Cloudflare for every new video."
        )
      }
    >
      <Switch on={on} onChange={(next) => (next ? ready("ai", () => save(true)) : save(false))} disabled={saving} label="Captions, title and summary" />
    </Row>
  );
}

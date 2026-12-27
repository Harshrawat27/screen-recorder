"use client";

import { useState } from "react";
import { Row, Rows } from "@/components/app/ui";
import { Switch } from "@/components/app/switch";
import { Picture } from "@/components/app/video-card";
import { LogoMark } from "@/components/ui";

// Paid plan: show or hide "Recorded with Showthrough" under your videos on their share pages. The
// small page above the switch shows what changes.
export function BadgeSetting({
  org,
  initialHidden,
  video,
  children,
}: {
  org: string;
  initialHidden: boolean;
  video: { title: string; thumb: string } | null;
  /** Other rows about what people see, between the small page and the switch. */
  children?: React.ReactNode;
}) {
  const [hidden, setHidden] = useState(initialHidden);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function set(show: boolean) {
    const next = !show;
    setHidden(next);
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/settings/badge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ org, hide: next }),
      });
      // On the free plan the upgrade popup opens (components/upgrade.tsx); just put the switch back.
      if (res.status === 402) {
        setHidden(!next);
        return;
      }
      if (!res.ok) throw new Error();
    } catch {
      setHidden(!next);
      setError("Couldn’t save that. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Rows>
      {video && (
        <div className="py-3.5">
          <div aria-hidden className="grid place-items-center rounded-control bg-ground p-4">
            <div className="w-full max-w-[304px] rounded-card border border-line bg-surface p-3">
              <Picture src={video.thumb} className="rounded-control!" />
              <p className="mt-2.5 truncate font-semibold">{video.title}</p>
              {!hidden && (
                <p className="mt-1 flex items-center gap-1.5 text-small text-muted">
                  Recorded with <LogoMark className="size-3.5" /> Showthrough
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {children}
      <Row
        title="Show “Recorded with Showthrough”"
        note={
          error ? (
            <span role="alert" className="text-danger">
              {error}
            </span>
          ) : (
            "Turn it off to keep our name off your pages."
          )
        }
      >
        <Switch on={!hidden} onChange={set} disabled={saving} label="Show “Recorded with Showthrough”" />
      </Row>
    </Rows>
  );
}

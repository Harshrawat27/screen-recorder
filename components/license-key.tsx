"use client";

import { useState } from "react";
import { Icon } from "@/components/app/icon";
import { Row, btn, iconBtn, input } from "@/components/app/ui";

/** A license key with a copy button, on the page after buying the Mac app. */
export function LicenseKey({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="flex gap-2">
      <input readOnly value={value} aria-label="Your license key" onFocus={(e) => e.currentTarget.select()} className={input("font-mono")} />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(value).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
        className={btn("secondary")}
      >
        <Icon name={copied ? "check" : "copy"} />
        {copied ? "Copied" : "Copy"}
      </button>
    </span>
  );
}

/** A Mac license: its key, half hidden until shown, how many Macs use it, and a copy button. */
export function LicenseRow({ name, value, used, limit, missing }: { name: string; value: string | null; used: number; limit: number; missing: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const masked = value?.replace(/[A-Za-z0-9]/g, (c, i) => (i < 4 || i >= value.length - 4 ? c : "•"));
  return (
    <Row
      left={
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-control bg-sunken text-muted">
          <Icon name="key-round" size={17} />
        </span>
      }
      title={name}
      note={value ? <span className="block break-all font-mono text-text">{shown ? value : masked}</span> : missing}
    >
      {value && (
        <>
          <span className="tabular mr-1 text-small text-muted">
            {used} of {limit} {limit === 1 ? "Mac" : "Macs"} used
          </span>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(value).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
            className={btn("secondary", "sm")}
          >
            {copied ? "Copied" : "Copy key"}
          </button>
          <button type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide the key" : "Show the key"} aria-pressed={shown} className={iconBtn("sm")}>
            <Icon name="eye" />
          </button>
        </>
      )}
    </Row>
  );
}

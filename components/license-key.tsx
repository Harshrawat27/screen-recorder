"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui";

/** A license key, half hidden until shown, with a copy button. */
export function LicenseKey({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const masked = value.replace(/[A-Za-z0-9]/g, (c, i) => (i < 4 || i >= value.length - 4 ? c : "•"));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-control border border-line bg-canvas px-3.5 py-2.5 font-mono text-[14px] tracking-wide">
        {shown ? value : masked}
      </code>
      <button type="button" onClick={() => setShown((s) => !s)} className={buttonClass("secondary", "md")}>
        {shown ? "Hide" : "Show"}
      </button>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(value).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
        className={buttonClass("primary", "md", "min-w-[5.5rem]")}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

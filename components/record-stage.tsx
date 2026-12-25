"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FocusHead } from "@/components/app/focus";
import { Icon } from "@/components/app/icon";
import { Light, btn } from "@/components/app/ui";
import { site } from "@/lib/site";

// The extension marks <html data-showthrough="ready"> when it loads on this page.
const hasExtension = () =>
  document.documentElement.dataset.showthrough === "ready";

export function RecordStage() {
  const [status, setStatus] = useState<"checking" | "ready" | "missing">(
    "checking",
  );

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (hasExtension()) setStatus("ready");
      else if (Date.now() - started > 2500) setStatus("missing");
      else return;
      clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, []);

  if (status === "missing") {
    return (
      <>
        <FocusHead icon="puzzle" title="Add the extension to record">
          We looked for it in this browser and it isn&rsquo;t here yet.
        </FocusHead>
        <div className="mt-7 flex flex-col gap-2">
          <a href={site.chromeStoreUrl} className={btn("primary", "lg", "w-full")}>
            Add to Chrome
            <Icon name="arrow-up-right" />
          </a>
          <Link href="/dashboard" className={btn("quiet", "lg", "w-full")}>
            Go to your library
          </Link>
        </div>
      </>
    );
  }

  return (
    <div className={`transition-opacity duration-300 ${status === "ready" ? "opacity-100" : "opacity-0"}`}>
      <span className="mb-6 grid size-12 place-items-center rounded-card bg-sunken">
        <Light />
      </span>
      <FocusHead title="Ready when you are">Pick a tab, a window or your whole screen in the panel, then press Start recording.</FocusHead>
      <button type="button" onClick={() => document.dispatchEvent(new CustomEvent("showthrough:open"))} className={btn("secondary", "lg", "mt-7 w-full")}>
        Open the panel again
      </button>
    </div>
  );
}

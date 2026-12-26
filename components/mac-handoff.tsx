"use client";

import { useEffect, useState } from "react";
import { FocusHead } from "@/components/app/focus";
import { OrgMark, btn } from "@/components/app/ui";

/** Opens the Mac app with the one-time code, and offers a button in case the browser asks first. */
export function MacHandoff({ href, places }: { href: string; places: { name: string; logo: string | null }[] }) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.location.href = href;
      setOpened(true);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [href]);

  return (
    <>
      <FocusHead icon="laptop" title={opened ? "Back to the app" : "Opening Showthrough"}>
        If your browser asks, choose Open Showthrough. Your Mac can then save recordings to:
      </FocusHead>
      <ul className="mt-5 divide-y divide-line rounded-card border border-line">
        {places.map(({ name, logo }, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3 font-medium">
            <OrgMark name={name} logo={logo} />
            {name}
          </li>
        ))}
      </ul>
      <a href={href} className={btn("primary", "lg", "mt-5 w-full")}>
        Open Showthrough
      </a>
      <p className="mt-4 text-small text-muted">Close this tab once the app says Connected.</p>
    </>
  );
}

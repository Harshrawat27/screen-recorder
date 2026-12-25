"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";

export function RefreshButton() {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <button type="button" onClick={() => start(() => router.refresh())} disabled={busy} className={btn("secondary")}>
      <Icon name="refresh-cw" className={busy ? "animate-spin" : ""} />
      Refresh
    </button>
  );
}

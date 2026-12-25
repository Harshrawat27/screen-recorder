"use client";

import { useRouter } from "next/navigation";
import { SavedText } from "@/components/app/saved-text";

// The admin names their organization ("Fernway"). The sidebar, invites, the join page and
// teammates' extensions show it; empty means "Harsh’s organization".
export function OrgName({ initial, fallback }: { initial: string | null; fallback: string }) {
  const router = useRouter();
  return (
    <SavedText
      label="Organization name"
      value={initial ?? ""}
      placeholder={fallback}
      max={60}
      save={async (name) => {
        const res = await fetch("/api/team/name", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
        const body = (await res.json().catch(() => ({}))) as { name?: string | null; error?: string };
        if (!res.ok) throw new Error(body.error || "Couldn’t save the name. Try again.");
        router.refresh();
        return body.name ?? "";
      }}
    />
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/app/icon";
import { useOrganizations } from "@/components/app/organizations";
import { OrgMark, btn } from "@/components/app/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** An organization in the list (lib/team.ts, teamChoices). */
export type OrgChoice = { ownerId: string; label: string; logo: string | null };

/** Moves the whole dashboard to another organization. */
function useSwitch() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go(ownerId: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/team/switch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ownerId }) });
      if (!res.ok) return;
      router.push("/dashboard");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return { busy, go };
}

export function SwitchOrg({ ownerId }: { ownerId: string }) {
  const { busy, go } = useSwitch();
  return (
    <button type="button" onClick={() => go(ownerId)} disabled={busy} className={btn("secondary", "sm")}>
      {busy ? "Switching…" : "Switch"}
    </button>
  );
}

/**
 * The organization you're in, always at the top left, with the name its admin gave it. Pressing it
 * switches to another one you're on, or opens its settings. `phone`: the one in the phone's top bar.
 */
export function OrgSwitcher({ choices, current, admin, phone = false }: { choices: OrgChoice[]; current: string; admin: boolean; phone?: boolean }) {
  const router = useRouter();
  const { busy, go } = useSwitch();
  const { add } = useOrganizations();
  const active = choices.find((c) => c.ownerId === current) ?? choices[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={busy}
        aria-label={`${active.label}. Switch organization`}
        className={
          phone
            ? "flex min-w-0 cursor-pointer items-center gap-2.5 rounded-control py-1.5 pr-1.5 text-left font-semibold"
            : "flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-control border border-line bg-canvas px-2.5 text-left font-semibold transition-colors duration-75 hover:border-line-strong data-popup-open:border-line-strong"
        }
      >
        <OrgMark name={active.label} logo={active.logo} />
        <span className={`min-w-0 truncate ${phone ? "" : "flex-1"}`}>{busy ? "Switching…" : active.label}</span>
        <Icon name="chevrons-up-down" size={14} className="text-faint" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className={phone ? "w-64" : "w-(--anchor-width)"}>
        {choices.map((c) => (
          <DropdownMenuItem key={c.ownerId} onClick={() => c.ownerId !== active.ownerId && go(c.ownerId)}>
            <OrgMark name={c.label} logo={c.logo} size="sm" />
            <span className="min-w-0 flex-1 truncate">{c.label}</span>
            {c.ownerId === active.ownerId && <Icon name="check" className="text-text!" />}
          </DropdownMenuItem>
        ))}
        {add && (
          <DropdownMenuItem onClick={add}>
            <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-[6px] border-[1.5px] border-dashed border-control">
              <Icon name="plus" size={12} />
            </span>
            New organization
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push(admin ? "/dashboard/general" : "/dashboard/team-members")}>
          <Icon name="settings" />
          Organization settings
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

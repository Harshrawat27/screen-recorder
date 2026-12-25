"use client";

import { useActions } from "@/components/app/actions";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";

/** The last card on the Team page: a person who could be here. */
export function InviteCard() {
  const { invite } = useActions();
  return (
    <button
      type="button"
      onClick={invite}
      className="flex h-full w-full cursor-pointer items-center gap-3 rounded-card border-[1.5px] border-dashed border-control p-3.5 font-medium text-muted transition-colors duration-75 hover:border-text hover:bg-ground hover:text-text"
    >
      <span className="grid size-9 place-items-center rounded-full border-[1.5px] border-dashed border-control">
        <Icon name="plus" />
      </span>
      Invite someone
    </button>
  );
}

export function InviteButton({ full = false }: { full?: boolean }) {
  const { invite } = useActions();
  return (
    <button type="button" onClick={invite} className={btn("new", "md", full ? "w-full" : "")}>
      <Icon name="plus" />
      Invite someone
    </button>
  );
}

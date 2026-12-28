"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/app/icon";
import { copyFolderLink, toast } from "@/components/app/toast";
import { Face, Light, btn, iconBtn } from "@/components/app/ui";
import { FolderMark } from "@/components/page-logo";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { SharedItem } from "@/lib/shared-folders";

// Folders other people shared with you: their icon with a small badge of who, the menu to leave one, and
// what tells the server that one is open.

type By = SharedItem["by"];

/** The folder, and on its corner who shared it: the organization's logo, their photo, or their first letter. */
export function SharedMark({ item, size = "sm", ring = "ring-ground" }: { item: Pick<SharedItem, "name" | "logo" | "by">; size?: "sm" | "md"; ring?: string }) {
  const { by } = item;
  const spot = `absolute -bottom-[5px] -right-[6px] ring-[1.5px] ${ring} ${size === "sm" ? "size-3.5" : "size-4"}`;
  return (
    // In the left panel a bit bigger than the other icons there, so the badge doesn't cover it. The names still line up.
    <span className={`relative grid shrink-0 place-items-center ${size === "sm" ? "-mx-0.5 size-5" : "size-6"}`}>
      <FolderMark name={item.name} logo={item.logo} size={size === "sm" ? "badged" : size} />
      {by.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- already small
        <img src={by.logo} alt="" className={`${spot} rounded-[4px] bg-white object-contain`} />
      ) : by.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- already small
        <img src={by.image} alt="" referrerPolicy="no-referrer" className={`${spot} rounded-full bg-sunken object-cover`} />
      ) : (
        <span aria-hidden className={`${spot} grid place-items-center rounded-full bg-brand text-[8px] font-semibold leading-none text-on-brand`}>
          {by.name.trim().charAt(0).toUpperCase() || "?"}
        </span>
      )}
    </span>
  );
}

export function SharedBy({ by, className = "" }: { by: By; className?: string }) {
  return (
    <span className={`flex min-w-0 items-center gap-2 text-muted ${className}`}>
      <Face name={by.name} image={by.image} size="xs" />
      <span className="truncate">Shared by {by.name}</span>
    </span>
  );
}

/** Asks once, then leaves. Only ever for whoever is signed in. */
function LeaveDialog({ item, open, onClose, onLeft }: { item: Pick<SharedItem, "space" | "id" | "name" | "by" | "offList">; open: boolean; onClose: () => void; onLeft: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function leave() {
    setBusy(true);
    setFailed(false);
    const res = await fetch(`/api/f/${item.space}/${item.id}/leave`, { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setFailed(true);
    onClose();
    onLeft();
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="line-clamp-2 break-words">Leave {item.name}?</DialogTitle>
          <DialogDescription>{item.offList ? `You won’t see its videos any more. ${item.by.name} can add you again.` : "It goes from your dashboard. You can open it again with the link."}</DialogDescription>
        </DialogHeader>
        {failed && (
          <p role="alert" className="mt-3 text-small text-danger">
            Couldn&rsquo;t leave it just now. Try again in a moment.
          </p>
        )}
        <DialogFooter>
          <DialogClose disabled={busy} className={btn("quiet")}>
            Cancel
          </DialogClose>
          <button type="button" onClick={leave} disabled={busy} className={btn("danger")}>
            {busy ? "Leaving…" : "Leave folder"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** ⋯ on a folder someone shared with you. `page`: on the folder's own page, not in the dashboard. */
export function SharedMenu({ item, page = false, onLeft }: { item: Pick<SharedItem, "space" | "id" | "name" | "by" | "offList">; page?: boolean; onLeft: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const [sheet, setSheet] = useState(false);
  const router = useRouter();
  const first = page
    ? { icon: "layout-dashboard" as const, label: "Open in my dashboard", run: () => router.push(`/dashboard/shared/${item.space}/${item.id}`) }
    : {
        icon: "link" as const,
        label: "Copy link",
        run: () => {
          void copyFolderLink(item.space, item.id);
          toast("Link copied");
        },
      };
  const dots = <Icon name="ellipsis" size={18} />;
  const line = "flex h-13 w-full cursor-pointer items-center gap-3.5 rounded-control px-3 text-left text-base";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="More actions" title="More actions" className={iconBtn("md", "max-sm:hidden!")}>
          {dots}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-58">
          <DropdownMenuItem onClick={first.run}>
            <Icon name={first.icon} />
            {first.label}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setLeaving(true)}>
            <Icon name="log-out" />
            Leave folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* The same on a phone, from the bottom of the screen. */}
      <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-label="More actions" className={iconBtn("lg", "size-11! sm:hidden!")}>
        {dots}
      </button>
      <Dialog open={sheet} onOpenChange={setSheet}>
        <DialogContent
          flush
          showCloseButton={false}
          className="bottom-0 left-0! top-auto! w-full! max-w-none! translate-x-0! translate-y-0! rounded-b-none! data-starting-style:translate-y-4! data-ending-style:translate-y-4!"
        >
          <DialogTitle className="sr-only">{item.name}</DialogTitle>
          <div className="p-2 pb-[max(20px,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => {
                setSheet(false);
                first.run();
              }}
              className={line}
            >
              <Icon name={first.icon} size={20} className="text-muted" />
              {first.label}
            </button>
            <button
              type="button"
              onClick={() => {
                setSheet(false);
                setLeaving(true);
              }}
              className={`${line} text-danger`}
            >
              <Icon name="log-out" size={20} />
              Leave folder
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <LeaveDialog item={item} open={leaving} onClose={() => setLeaving(false)} onLeft={onLeft} />
    </>
  );
}

/** Tells the server this folder is open in front of someone. `onSaved`: it's new in their dashboard. */
export function useOpened(space: string, id: string, on: boolean, onSaved?: () => void) {
  useEffect(() => {
    if (!on) return;
    let live = true;
    fetch(`/api/f/${space}/${id}/opened`, { method: "POST" })
      .then((res) => (res.ok ? (res.json() as Promise<{ saved: boolean }>) : null))
      .then((data) => live && data?.saved && onSaved?.())
      .catch(() => {});
    return () => {
      live = false;
    };
    // Once for each time it's opened, whatever is drawn again meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space, id, on]);
}

/** On a shared folder's page in the dashboard. Opened there for the first time, the left panel needs it too. */
export function Opened({ space, id }: { space: string; id: string }) {
  const router = useRouter();
  useOpened(space, id, true, () => router.refresh());
  return null;
}

const place = (item: SharedItem) => `/dashboard/shared/${item.space}/${item.id}`;

/** All of them as rows. The dot: they didn't open it yet. */
export function SharedList({ items }: { items: SharedItem[] }) {
  return (
    <ul className="divide-y divide-line rounded-card border border-line">
      {items.map((item) => (
        <li key={item.space + item.id}>
          <Link href={place(item)} prefetch={false} className="flex min-h-16 items-center gap-4 rounded-card px-4 py-2.5 hover:bg-sunken/60">
            <SharedMark item={item} size="md" ring="ring-canvas" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{item.name}</span>
              <span className="block truncate text-small text-muted">
                {item.videos} video{item.videos === 1 ? "" : "s"}, shared by {item.by.name}
              </span>
            </span>
            {item.fresh && (
              <span role="img" aria-label="New">
                <Light />
              </span>
            )}
            <Icon name="chevron-right" className="text-faint" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Above the library on phones, where there's no sidebar to list them. */
export function SharedRow({ count }: { count: number }) {
  if (!count) return null;
  return (
    <Link href="/dashboard/shared" className="mx-4 mt-3 flex min-h-12 items-center gap-3 rounded-card border border-line px-3.5 font-medium lg:hidden">
      <Icon name="folder" className="text-muted" />
      <span className="flex-1">Shared with me</span>
      <span className="tabular text-small font-normal text-faint">{count}</span>
      <Icon name="chevron-right" className="text-faint" />
    </Link>
  );
}

/** For someone who only has folders shared with them: their own Showthrough is one press away. */
export function SetupBox({ className = "" }: { className?: string }) {
  return (
    <div className={`rounded-card border border-line bg-canvas p-3 ${className}`}>
      <p className="font-medium">Record your own videos</p>
      <p className="mt-1 text-small text-muted">Free, kept in your own Cloudflare.</p>
      <Link href="/onboarding" className={btn("secondary", "sm", "mt-3 w-full")}>
        Set up
      </Link>
    </div>
  );
}

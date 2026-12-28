"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { useActions } from "@/components/app/actions";
import { Icon, type IconName } from "@/components/app/icon";
import { Face, iconBtn } from "@/components/app/ui";
import { FolderMark } from "@/components/page-logo";
import { SharedMark } from "@/components/shared-with-me";
import type { FolderItem } from "@/lib/dashboard-data";
import { SETTINGS_HOME, isSettings } from "@/lib/settings-pages";
import type { SharedItem } from "@/lib/shared-folders";

// Moving around the dashboard: the list in the sidebar, the folders under it, and the bar at the
// bottom on phones. The sidebar is the same on every page; settings opens over it.

type Place = { href: string; label: string; icon: IconName };

export const PLACES: Place[] = [
  { href: "/dashboard", label: "Library", icon: "play-square" },
  { href: "/dashboard/recent", label: "Recent", icon: "clock" },
  { href: "/dashboard/watch-later", label: "Watch later", icon: "bookmark" },
  { href: "/dashboard/offline", label: "On this device", icon: "hard-drive" },
  { href: "/dashboard/team", label: "Team", icon: "users" },
];
const DEVICE = PLACES[3];
const TEAM = PLACES[4];

const PlaceContext = createContext("/dashboard");
const GoContext = createContext<(href: string) => void>(() => {});

/**
 * Which page you're on, for the sidebar and the top bar. It changes the moment a link is pressed,
 * before the page itself arrives. While settings is open it stays the page settings was opened
 * over, which is also where closing goes back to.
 */
export function PlaceProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [seen, setSeen] = useState(pathname);
  const [place, setPlace] = useState(isSettings(pathname) ? "/dashboard" : pathname);
  if (pathname !== seen) {
    setSeen(pathname);
    if (!isSettings(pathname)) setPlace(pathname);
  }
  return (
    <GoContext.Provider value={setPlace}>
      <PlaceContext.Provider value={place}>{children}</PlaceContext.Provider>
    </GoContext.Provider>
  );
}
export const usePlace = () => useContext(PlaceContext);

/** A link to another page of the dashboard. (Not called when it opens in a new tab.) */
export function PlaceLink({ href, ...rest }: Omit<React.ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string }) {
  const go = useContext(GoContext);
  return <Link href={href} onNavigate={() => go(href)} {...rest} />;
}

const isOn = (place: string, href: string) => (href === "/dashboard" ? place === "/dashboard" : place === href || place.startsWith(`${href}/`));

const row = (on: boolean) =>
  `flex h-8 min-w-0 items-center gap-2.5 rounded-control px-2 font-medium transition-colors duration-75 ${on ? "bg-sunken text-text" : "text-muted hover:bg-sunken/60"}`;

function NavLink({ place, item, count, mark, title, shared }: { place: string; item: Place; count?: number; /** In place of its icon. */ mark?: React.ReactNode; title?: string; /** Other people were added to it. */ shared?: boolean }) {
  const on = isOn(place, item.href);
  return (
    <PlaceLink href={item.href} title={title} aria-current={on ? "page" : undefined} className={row(on)}>
      {mark ?? <Icon name={item.icon} />}
      <span className="truncate">{item.label}</span>
      {(count || shared) && (
        <span className="tabular ml-auto flex shrink-0 items-center gap-1.5 text-small font-normal text-faint">
          {shared && (
            <span role="img" aria-label="Shared with others" title="Shared with others" className="grid">
              <Icon name="users" size={13} />
            </span>
          )}
          {count || null}
        </span>
      )}
    </PlaceLink>
  );
}

type Person = { id: string; name: string; image: string | null };

/** `people`: who's on the team, you first. `limited`: Cloudflare isn't connected yet. */
export function SidebarNav({ videos, people, canInvite, limited = false }: { videos?: number; people: Person[]; canInvite: boolean; limited?: boolean }) {
  const place = usePlace();
  if (limited)
    return (
      <nav aria-label="Dashboard" className="flex flex-col gap-0.5">
        <Link href="/onboarding" className={row(false)}>
          <Icon name="check" />
          Finish setup
        </Link>
        <NavLink place={place} item={DEVICE} />
      </nav>
    );
  const team = isOn(place, TEAM.href);
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-0.5">
      {PLACES.filter((p) => p !== TEAM).map((item) => (
        <NavLink key={item.href} place={place} item={item} count={item.href === "/dashboard" ? videos : undefined} />
      ))}
      {/* The faces lean on each other, so the link and the plus beside it are separate. */}
      <div className={`group flex items-center rounded-control pr-1.5 ${team ? "bg-sunken" : "hover:bg-sunken/60"}`}>
        <PlaceLink href={TEAM.href} aria-current={team ? "page" : undefined} className={`flex h-8 min-w-0 flex-1 items-center gap-2.5 rounded-control px-2 font-medium ${team ? "text-text" : "text-muted"}`}>
          <Icon name={TEAM.icon} />
          {TEAM.label}
        </PlaceLink>
        <Faces people={people} canInvite={canInvite} on={team} />
      </div>
    </nav>
  );
}

/** You, up to two more people, and a plus. Alone: you and three pluses. */
function Faces({ people, canInvite, on }: { people: Person[]; canInvite: boolean; on: boolean }) {
  const { invite } = useActions();
  const alone = people.length < 2;
  const ring = on ? "ring-sunken" : "ring-ground group-hover:ring-[color-mix(in_srgb,var(--sunken)_60%,var(--ground))]";
  const step = alone ? "-ml-1.5" : "-ml-2.5";
  return (
    <span className="flex shrink-0 items-center">
      {people.slice(0, 3).map((p, i) => (
        <Face key={p.id} name={p.name} image={p.image} size="sm" className={`ring-2 ${ring} ${i ? step : ""}`} />
      ))}
      {canInvite &&
        Array.from({ length: alone ? 3 : 1 }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={invite}
            aria-label="Invite someone"
            tabIndex={i ? -1 : undefined}
            className={`${step} grid size-6 cursor-pointer place-items-center rounded-full border-[1.5px] border-dashed border-control text-muted ring-2 ${ring} ${on ? "bg-sunken" : "bg-ground"} hover:border-text hover:bg-sunken hover:text-text`}
          >
            <Icon name="plus" size={12} />
          </button>
        ))}
    </span>
  );
}

export function FolderLinks({ folders }: { folders: FolderItem[] }) {
  const place = usePlace();
  return (
    <ul className="flex flex-col gap-0.5">
      {folders.map((f) => (
        <li key={f.id}>
          <NavLink place={place} item={{ href: `/dashboard/folders/${f.id}`, label: f.name, icon: "folder" }} count={f.videos} shared={f.shared} mark={<FolderMark name={f.name} logo={f.logo} />} />
        </li>
      ))}
    </ul>
  );
}

const SHARED = "/dashboard/shared";
export const sharedHref = (item: Pick<SharedItem, "space" | "id">) => `${SHARED}/${item.space}/${item.id}`;

/** Folders of other organizations that someone added you to. The same in every organization you switch to. */
export function SharedLinks({ items }: { items: SharedItem[] }) {
  const place = usePlace();
  if (!items.length) return null;
  return (
    <>
      <div className="mt-5 flex h-7 items-center pl-2 text-small font-medium text-faint">Shared with me</div>
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => (
          <li key={item.space + item.id}>
            <NavLink
              place={place}
              item={{ href: sharedHref(item), label: item.name, icon: "folder" }}
              count={item.videos}
              title={`Shared by ${item.by.name}`}
              mark={<SharedMark item={item} ring={isOn(place, sharedHref(item)) ? "ring-sunken" : "ring-ground"} />}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

export function NewFolderIcon() {
  const { newFolder, foldersHint } = useActions();
  return (
    <button type="button" onClick={newFolder} disabled={Boolean(foldersHint)} title={foldersHint} aria-label="New folder" className={iconBtn("sm", "ml-auto")}>
      <Icon name="plus" />
    </button>
  );
}

/** Phones: five places at the bottom of the screen. The last one is you, and opens settings. */
export function PhoneTabs({ me }: { me: Person }) {
  const pathname = usePathname();
  const place = usePlace();
  if (isSettings(pathname)) return null;
  const tabs = [
    { ...PLACES[0] },
    { ...PLACES[1] },
    { ...PLACES[2], label: "Saved" },
    { ...TEAM },
  ];
  const look = (on: boolean) => `flex flex-col items-center justify-center gap-1 rounded-control text-xs font-medium ${on ? "text-text" : "text-faint"}`;
  return (
    <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-canvas px-1 pb-[max(6px,env(safe-area-inset-bottom))] pt-1.5 lg:hidden">
      {tabs.map((t) => {
        const on = isOn(place, t.href);
        return (
          <PlaceLink key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`h-12 ${look(on)}`}>
            <Icon name={t.icon} size={22} />
            {t.label}
          </PlaceLink>
        );
      })}
      <Link href={SETTINGS_HOME} className={`h-12 ${look(false)}`}>
        <Face name={me.name} image={me.image} size="sm" className="size-[22px]!" />
        You
      </Link>
    </nav>
  );
}

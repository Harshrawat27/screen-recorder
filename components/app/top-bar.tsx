"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, use, useState } from "react";
import { useActions } from "@/components/app/actions";
import { Icon } from "@/components/app/icon";
import { PLACES, PlaceLink, usePlace } from "@/components/app/nav";
import { useReady } from "@/components/app/ready";
import { copyFolderLink, toast } from "@/components/app/toast";
import { Light, btn, iconBtn } from "@/components/app/ui";
import { FolderMenu } from "@/components/folder-ui";
import { PageLogo } from "@/components/page-logo";
import { SharedBy, SharedMark, SharedMenu } from "@/components/shared-with-me";
import { Block } from "@/components/skeletons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { FolderItem } from "@/lib/dashboard-data";
import type { SharedItem } from "@/lib/shared-folders";

export type Folders = Promise<FolderItem[]>;
export type People = Promise<{ id: string; name: string }[]>;
type Shared = Promise<SharedItem[]>;

/**
 * The bar above every page: where you are on the left, Add and Record on the right. It's part of
 * the frame (dashboard/layout.tsx), not of the pages, so it stays put while pages change and only
 * the heading's words are different. Pages don't draw one of their own.
 */
export function TopBar({ folders, people, shared, admin, guest }: { folders: Folders; people: People; shared: Shared; admin: boolean; /** Not set up: here for a team, or a folder shared with them. */ guest: boolean }) {
  const place = usePlace();
  // Nothing to add to someone else's folder.
  const theirs = inside(place, SHARED) !== null;
  const home = guest && place === HOME;
  return (
    <header className="flex h-14 items-center gap-2 px-4 lg:sticky lg:top-0 lg:z-20 lg:border-b lg:border-line lg:bg-canvas lg:pl-8 lg:pr-5">
      {home ? <GuestHeading /> : theirs ? <SharedHeading place={place} shared={shared} guest={guest} /> : <Heading folders={folders} people={people} admin={admin} />}
      {!theirs && !home && (
        <>
          <AddMenu />
          <RecordButton />
        </>
      )}
    </header>
  );
}

const h1 = "min-w-0 truncate text-title lg:text-heading";
const inside = (place: string, href: string) => (place.startsWith(href) ? decodeURIComponent(place.slice(href.length)) : null);

const HOME = "/dashboard";
const SHARED = "/dashboard/shared";

/** Record is here too: pressing it is how they start their own setup. */
function GuestHeading() {
  return (
    <>
      <h1 className={h1}>Home</h1>
      <span className="flex-1" />
      <Link href="/onboarding" className={btn("primary", "md", "hidden! gap-2.5 sm:inline-flex!")}>
        <Light />
        Record
      </Link>
    </>
  );
}

function SharedHeading({ place, shared, guest }: { place: string; shared: Shared; guest: boolean }) {
  const at = inside(place, `${SHARED}/`);
  if (!at) return <h1 className={h1}>Shared with me</h1>;
  return (
    <>
      {guest ? <Crumb href={HOME} label="Home" /> : <Crumb href={SHARED} label="Shared with me" />}
      <Suspense fallback={<Block className="h-4 w-32" />}>
        <SharedName key={at} at={at} shared={shared} guest={guest} />
      </Suspense>
    </>
  );
}

function SharedName({ at, shared, guest }: { at: string; shared: Shared; guest: boolean }) {
  const item = use(shared).find((i) => `${i.space}/${i.id}` === at);
  const router = useRouter();
  if (!item) return <h1 className={h1}>Shared folder</h1>;
  const left = () => {
    toast(`You left ${item.name}`, { label: "OK", run: () => {} });
    router.push(guest ? SHARED : "/dashboard");
    router.refresh();
  };
  return (
    <>
      <PlaceLink href={guest ? HOME : SHARED} aria-label={guest ? "Home" : "Shared with me"} className={iconBtn("lg", "-ml-2.5 size-11! sm:hidden!")}>
        <Icon name="chevron-left" size={20} />
      </PlaceLink>
      <span className="mr-1.5 flex shrink-0" title={`Shared by ${item.by.name}`}>
        <SharedMark item={item} size="md" ring="ring-canvas" />
      </span>
      <h1 className={h1}>{item.name}</h1>
      <span className="flex-1" />
      <SharedBy by={item.by} className="max-sm:hidden" />
      <SharedMenu item={item} onLeft={left} />
    </>
  );
}

function Heading({ folders, people, admin }: { folders: Folders; people: People; admin: boolean }) {
  const place = usePlace();
  const folder = inside(place, "/dashboard/folders/");
  const person = inside(place, "/dashboard/team/");
  // The one wait is for the names, once, when the dashboard is opened on a folder or a person.
  const wait = (
    <>
      <Block className="h-4 w-32" />
      <span className="flex-1" />
    </>
  );
  if (folder)
    return (
      <>
        <Crumb href="/dashboard" label="Library" />
        <Suspense fallback={wait}>
          <FolderName key={folder} id={folder} folders={folders} admin={admin} />
        </Suspense>
      </>
    );
  if (person)
    return (
      <>
        <Crumb href="/dashboard/team" label="Team" />
        <Suspense fallback={wait}>
          <PersonName id={person} people={people} />
        </Suspense>
      </>
    );
  return (
    <>
      <h1 className={h1}>{(PLACES.find((p) => p.href === place) ?? PLACES[0]).label}</h1>
      <span className="flex-1" />
    </>
  );
}

function FolderName({ id, folders, admin }: { id: string; folders: Folders; admin: boolean }) {
  const folder = use(folders).find((f) => f.id === id);
  const { space } = useActions();
  return (
    <>
      {folder?.logo && <PageLogo logo={folder.logo} box={{ width: 96, height: 24 }} className="mx-0.5 shrink-0" />}
      {folder ? <h1 className={h1}>{folder.name}</h1> : <Block className="h-4 w-32" />}
      <span className="flex-1" />
      {/* A team's folders are shared; changing or deleting them is for the admin. */}
      {folder && admin && <FolderMenu id={folder.id} name={folder.name} videos={folder.videos} locked={folder.locked} people={folder.people} space={space} />}
      {folder && space && <CopyFolderLink space={space} id={folder.id} />}
    </>
  );
}

/** One link for every video in it (app/(main)/f). */
function CopyFolderLink({ space, id }: { space: string; id: string }) {
  const { ready } = useReady();
  const [copied, setCopied] = useState(false);
  async function copy() {
    await copyFolderLink(space, id);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button type="button" onClick={() => ready("folders", copy)} aria-label={copied ? "Link copied" : "Copy link"} className={btn("secondary", "md", "max-sm:w-9 max-sm:px-0!")}>
      <Icon name={copied ? "check" : "link"} />
      <span className="max-sm:hidden">{copied ? "Link copied" : "Copy link"}</span>
    </button>
  );
}

function PersonName({ id, people }: { id: string; people: People }) {
  const person = use(people).find((p) => p.id === id);
  return (
    <>
      {person ? <h1 className={h1}>{person.name}</h1> : <Block className="h-4 w-32" />}
      <span className="flex-1" />
    </>
  );
}

/** The page this one belongs to. Not on phones: the bar at the bottom already goes there. */
function Crumb({ href, label }: { href: string; label: string }) {
  return (
    <>
      <PlaceLink href={href} className="hidden shrink-0 text-heading font-medium text-muted hover:text-text sm:block">
        {label}
      </PlaceLink>
      <Icon name="chevron-right" className="hidden text-faint sm:block" />
    </>
  );
}

/** Ways to get a video in, or a folder to put it in. */
function AddMenu() {
  const { upload, importLoom, newFolder, foldersHint } = useActions();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={btn("new", "md", "data-popup-open:border-text data-popup-open:bg-sunken")}>
        <Icon name="plus" className="-ml-0.5" />
        Add
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-58">
        <DropdownMenuItem onClick={upload}>
          <Icon name="upload" />
          Upload a video
        </DropdownMenuItem>
        <DropdownMenuItem onClick={importLoom}>
          <Icon name="import" />
          Import from Loom
        </DropdownMenuItem>
        <DropdownMenuItem onClick={newFolder} disabled={Boolean(foldersHint)} title={foldersHint}>
          <Icon name="folder-plus" />
          New folder
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** /record opens the extension's recording panel by itself (or explains how to install it). Not on phones. */
export function RecordButton({ label = "Record" }: { label?: string }) {
  return (
    <a href="/record" className={btn("primary", "md", "hidden! gap-2.5 sm:inline-flex!")}>
      <Light />
      {label}
    </a>
  );
}

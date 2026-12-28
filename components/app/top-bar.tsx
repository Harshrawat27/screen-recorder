"use client";

import { Suspense, use, useState } from "react";
import { useActions } from "@/components/app/actions";
import { Icon } from "@/components/app/icon";
import { PLACES, PlaceLink, usePlace } from "@/components/app/nav";
import { useReady } from "@/components/app/ready";
import { Light, btn } from "@/components/app/ui";
import { FolderMenu } from "@/components/folder-ui";
import { PageLogo } from "@/components/page-logo";
import { Block } from "@/components/skeletons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { FolderItem } from "@/lib/dashboard-data";

export type Folders = Promise<FolderItem[]>;
export type People = Promise<{ id: string; name: string }[]>;

/**
 * The bar above every page: where you are on the left, Add and Record on the right. It's part of
 * the frame (dashboard/layout.tsx), not of the pages, so it stays put while pages change and only
 * the heading's words are different. Pages don't draw one of their own.
 */
export function TopBar({ folders, people, admin }: { folders: Folders; people: People; admin: boolean }) {
  return (
    <header className="flex h-14 items-center gap-2 px-4 lg:sticky lg:top-0 lg:z-20 lg:border-b lg:border-line lg:bg-canvas lg:pl-8 lg:pr-5">
      <Heading folders={folders} people={people} admin={admin} />
      <AddMenu />
      <RecordButton />
    </header>
  );
}

const h1 = "min-w-0 truncate text-title lg:text-heading";
const inside = (place: string, href: string) => (place.startsWith(href) ? decodeURIComponent(place.slice(href.length)) : null);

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
      {folder && admin && <FolderMenu id={folder.id} name={folder.name} videos={folder.videos} locked={folder.locked} space={space} />}
      {folder && space && <CopyFolderLink space={space} id={folder.id} />}
    </>
  );
}

/** One link for every video in it (app/(main)/f). */
function CopyFolderLink({ space, id }: { space: string; id: string }) {
  const { ready } = useReady();
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard?.writeText(`${window.location.origin}/f/${space}/${id}`).catch(() => {});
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

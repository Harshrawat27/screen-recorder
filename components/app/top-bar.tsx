"use client";

import { useActions } from "@/components/app/actions";
import { Icon } from "@/components/app/icon";
import { Light, btn } from "@/components/app/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** The bar at the top of every page: its name on the left, its actions on the right, nothing else. */
export function TopBar({ title, before, children }: { title: string; before?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex h-14 items-center gap-2 px-4 lg:sticky lg:top-0 lg:z-20 lg:border-b lg:border-line lg:bg-canvas lg:pl-8 lg:pr-5">
      {before}
      <h1 className="min-w-0 truncate text-title lg:text-heading">{title}</h1>
      <span className="flex-1" />
      {children}
    </header>
  );
}

/** Ways to get a video in, or a folder to put it in. */
export function AddMenu() {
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

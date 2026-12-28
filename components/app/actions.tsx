"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useState } from "react";
import { useContinue, useReady } from "@/components/app/ready";
import { InviteDialog } from "@/components/app/invite-dialog";
import { FolderDialog } from "@/components/folder-dialog";
import type { OpenStart } from "@/components/folder-watch";
import { NameDialog, createFolder } from "@/components/folder-ui";
import { LoomImportDialog } from "@/components/loom-import";
import { openUpgrade } from "@/components/upgrade";
import { useVideoUploads } from "@/components/video-upload";

// Things that can be started from several places (the sidebar, the Add menu, the Team page):
// each opens the same dialog, once, from here. On the free plan they offer the upgrade instead.

type Actions = {
  newFolder: () => void;
  invite: () => void;
  importLoom: () => void;
  upload: () => void;
  /** Why folders can't be used yet (the Cloudflare part needs an update), if so. */
  foldersHint?: string;
  /** Where the organization's videos and logos are, once Cloudflare is connected. */
  space: string;
};
const none = () => {};
const Context = createContext<Actions>({ newFolder: none, invite: none, importLoom: none, upload: none, space: "" });
export const useActions = () => useContext(Context);

export function AppActions({
  org,
  space,
  admin,
  foldersLocked,
  foldersHint,
  teamLock,
  children,
}: {
  /** The organization the dashboard shows. */
  org: string;
  space: string;
  /** Members make a folder with only a name. */
  admin: boolean;
  foldersLocked: boolean;
  foldersHint?: string;
  /** What inviting offers instead, when the plan has no team members. */
  teamLock: "team" | "upgrade" | "upgrade-appsumo" | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const uploads = useVideoUploads();
  const [open, setOpen] = useState<"folder" | "invite" | "loom" | null>(null);
  const [start, setStart] = useState<OpenStart>();
  const close = () => {
    setOpen(null);
    setStart(undefined);
  };
  const { ready } = useReady();
  // Back from an update or a payment that a new folder's "Who can open it" asked for.
  useContinue("folder", (rest) => {
    const [folder, wanted] = rest.split(":");
    if (folder !== "new" || !admin) return false;
    ready(
      "folderLock",
      () => {
        setStart(wanted as OpenStart);
        setOpen("folder");
      },
      { as: `folder:${rest}` },
    );
  });

  const actions = useMemo<Actions>(
    () => ({
      newFolder: () => (foldersLocked ? openUpgrade("folders") : setOpen("folder")),
      invite: () => (teamLock ? openUpgrade(teamLock) : setOpen("invite")),
      importLoom: () => (uploads?.locked ? openUpgrade("upload") : setOpen("loom")),
      upload: () => uploads?.pick(),
      foldersHint,
      space,
    }),
    [foldersLocked, foldersHint, teamLock, uploads, space],
  );

  return (
    <Context.Provider value={actions}>
      {children}
      <NameDialog
        open={open === "folder" && !admin}
        onClose={close}
        onSave={async (name) => {
          const folder = await createFolder(name);
          router.push(`/dashboard/folders/${folder.id}`);
          router.refresh();
        }}
      />
      <FolderDialog folder={null} space={space} open={open === "folder" && admin} start={start} onClose={close} />
      <InviteDialog org={org} open={open === "invite"} onClose={close} />
      {open === "loom" && <LoomImportDialog onClose={close} />}
    </Context.Provider>
  );
}

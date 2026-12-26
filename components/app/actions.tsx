"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useState } from "react";
import { InviteDialog } from "@/components/app/invite-dialog";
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
};
const none = () => {};
const Context = createContext<Actions>({ newFolder: none, invite: none, importLoom: none, upload: none });
export const useActions = () => useContext(Context);

export function AppActions({
  org,
  foldersLocked,
  foldersHint,
  teamLock,
  children,
}: {
  /** The organization the dashboard shows. */
  org: string;
  foldersLocked: boolean;
  foldersHint?: string;
  /** What inviting offers instead, when the plan has no team members. */
  teamLock: "team" | "upgrade" | "upgrade-appsumo" | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const uploads = useVideoUploads();
  const [open, setOpen] = useState<"folder" | "invite" | "loom" | null>(null);
  const close = () => setOpen(null);

  const actions = useMemo<Actions>(
    () => ({
      newFolder: () => (foldersLocked ? openUpgrade("folders") : setOpen("folder")),
      invite: () => (teamLock ? openUpgrade(teamLock) : setOpen("invite")),
      importLoom: () => (uploads?.locked ? openUpgrade("upload") : setOpen("loom")),
      upload: () => uploads?.pick(),
      foldersHint,
    }),
    [foldersLocked, foldersHint, teamLock, uploads],
  );

  return (
    <Context.Provider value={actions}>
      {children}
      <NameDialog
        open={open === "folder"}
        onClose={close}
        title="New folder"
        action="Create folder"
        busyLabel="Creating…"
        onSave={async (name) => {
          const folder = await createFolder(name);
          router.push(`/dashboard/folders/${folder.id}`);
          router.refresh();
        }}
      />
      <InviteDialog org={org} open={open === "invite"} onClose={close} />
      {open === "loom" && <LoomImportDialog onClose={close} />}
    </Context.Provider>
  );
}

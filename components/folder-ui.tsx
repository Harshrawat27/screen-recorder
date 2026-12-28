"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useContinue, useReady } from "@/components/app/ready";
import { Icon } from "@/components/app/icon";
import { FolderDialog } from "@/components/folder-dialog";
import { MoveAsk, type OpenStart } from "@/components/folder-watch";
import { WatchDialog, type WatchStart } from "@/components/watch-dialog";
import { Face, Field, btn, iconBtn, input, radio } from "@/components/app/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { type WatchRules } from "@/lib/watch";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Folders: create, change (components/folder-dialog.tsx), delete, and add a video to one. Videos always stay in the library
// too; a folder is just another place to find them. Everything is stored in the
// user's own Cloudflare (D1) through /api/folders and /api/videos.

export type FolderOption = { id: string; name: string };

const NAME_MAX = 80;
async function request<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

export const createFolder = (name: string) => request<{ folder: FolderOption }>("/api/folders", "POST", { name }).then((d) => d.folder);

type Asked = { folder: { name: string } & WatchRules; open: boolean };
/** Moves a video. Into a locked folder it asks first, unless `keep` already says whether its link stays open. */
export async function moveVideo(videoId: string, folderId: string | null, keep?: boolean): Promise<Asked | null> {
  const res = await fetch(`/api/videos/${videoId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ folderId, keep }) });
  if (res.ok) return null;
  const answer = (await res.json().catch(() => null)) as (Asked & { error?: string }) | null;
  if (answer?.error === "asks") return answer;
  throw new Error(String(res.status));
}

/** A new folder with only a name, for a team member. The admin gets more to choose (FolderDialog). */
export function NameDialog({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clean = name.replace(/\s+/g, " ").trim();

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!clean || busy) return;
    setBusy(true);
    setError("");
    try {
      await onSave(clean);
      onClose();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !busy && onClose()}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          setName("");
          setError("");
        }
      }}
    >
      <DialogContent>
        <form onSubmit={save}>
          <DialogHeader>
            <DialogTitle>New folder</DialogTitle>
          </DialogHeader>
          <div className="mt-5">
            <Field label="Name" error={error}>
              <input autoFocus value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="Client demos" className={input()} />
            </Field>
          </div>
          <DialogFooter>
            <DialogClose className={btn("quiet")}>Cancel</DialogClose>
            <button type="submit" disabled={!clean || busy} className={btn("primary")}>
              {busy ? "Creating…" : "Create folder"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Settings and delete, in the top bar of a folder's own page. */
export function FolderMenu({ id, name, videos, locked, people = [], space }: { id: string; name: string; videos: number; /** Not open to everyone. */ locked: boolean; /** The first ones on its list, when it has one. */ people?: string[]; space: string }) {
  const [dialog, setDialog] = useState<"settings" | "delete" | "people" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const { ready } = useReady();
  const [start, setStart] = useState<OpenStart>();
  // Back from an update or a payment that "Who can open it" asked for.
  useContinue("folder", (rest) => {
    const [folder, wanted] = rest.split(":");
    if (folder !== id) return false;
    ready(
      "folderLock",
      () => {
        setStart(wanted as OpenStart);
        setDialog("settings");
      },
      { as: `folder:${rest}` },
    );
  });
  const [wanted, setWanted] = useState<WatchStart>();
  const openPeople = (on?: WatchStart) => {
    setWanted(on);
    setDialog("people");
  };
  // The same, from "Who can open".
  useContinue("open", (rest) => {
    const [folder, on] = rest.split(":");
    if (folder !== id) return false;
    ready("folderLock", () => openPeople(on as WatchStart), { as: `open:${rest}` });
  });

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await request(`/api/folders/${id}`, "DELETE");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Couldn’t delete the folder. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      {people.length > 0 && (
        <button type="button" onClick={() => openPeople()} className={btn("quiet", "md", "max-sm:hidden!")}>
          <span aria-hidden className="flex">
            {people.map((who, i) =>
              who.startsWith("@") ? (
                <span key={who} className={`grid size-6 place-items-center rounded-[6px] bg-sunken ring-2 ring-canvas ${i ? "-ml-1.5" : ""}`}>
                  <Icon name="building-2" size={13} />
                </span>
              ) : (
                <Face key={who} name={who} size="sm" className={`ring-2 ring-canvas ${i ? "-ml-1.5" : ""}`} />
              ),
            )}
          </span>
          Shared
        </button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Folder options" className={iconBtn()}>
          <Icon name="ellipsis" size={18} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-48">
          <DropdownMenuItem onClick={() => openPeople()}>
            <Icon name="users" />
            Who can open it
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setStart(undefined);
              setDialog("settings");
            }}
          >
            <Icon name="settings" />
            Folder settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
            <Icon name="trash-2" />
            Delete folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <WatchDialog space={space} id={id} folder={name} open={dialog === "people"} start={wanted} onClose={() => setDialog(null)} onSaved={() => router.refresh()} />

      <FolderDialog folder={{ id, name }} space={space} open={dialog === "settings"} start={start} onClose={() => setDialog(null)} onDelete={() => setDialog("delete")} />

      <Dialog open={dialog === "delete"} onOpenChange={(next) => !next && !busy && setDialog(null)} onOpenChangeComplete={(isOpen) => !isOpen && setError("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{name}”?</DialogTitle>
            <DialogDescription>
              Only the folder is deleted. {videos > 0 && (videos === 1 ? `Its video stays in your library and its link keeps working${locked ? ", for the same people" : ""}.` : `Its ${videos} videos stay in your library and their links keep working${locked ? ", for the same people" : ""}.`)}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="mt-4 text-small text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose disabled={busy} className={btn("quiet")}>
              Cancel
            </DialogClose>
            <button type="button" onClick={remove} disabled={busy} className={btn("danger")}>
              {busy ? "Deleting…" : "Delete folder"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Pick a folder for a video, or make a new one on the spot. */
export function MoveDialog({
  open,
  onClose,
  videoId,
  videoTitle,
  current,
  folders,
  onMoved,
}: {
  open: boolean;
  onClose: () => void;
  videoId: string;
  videoTitle: string;
  current: string | null;
  folders: FolderOption[];
  onMoved: (folderId: string | null, name: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(current);
  /** The name being typed for a new folder; null while picking one. */
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** The folder isn't open to everyone: what that means for this video. */
  const [asked, setAsked] = useState<Asked | null>(null);
  const clean = (fresh ?? "").replace(/\s+/g, " ").trim();

  async function save(keep?: boolean) {
    if (busy || (fresh !== null && !clean)) return;
    if (fresh === null && picked === current) return onClose();
    setBusy(true);
    setError("");
    try {
      const folder = fresh === null ? (folders.find((f) => f.id === picked) ?? null) : await createFolder(clean);
      const asks = await moveVideo(videoId, folder?.id ?? null, keep);
      if (asks) return setAsked(asks);
      onMoved(folder?.id ?? null, folder?.name ?? "");
      onClose();
    } catch {
      setAsked(null);
      setError(fresh === null ? "Couldn’t move the video. Please try again." : "Couldn’t create the folder. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !busy && onClose()}
      onOpenChangeComplete={(isOpen) => {
        setPicked(current);
        if (!isOpen) {
          setFresh(null);
          setAsked(null);
          setError("");
        }
      }}
    >
      <DialogContent>
        {asked ? (
          <MoveAsk {...asked} busy={busy} onAnswer={(keep) => void save(keep)} />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <DialogHeader>
              <DialogTitle>Add to folder</DialogTitle>
              <DialogDescription className="line-clamp-2">“{videoTitle}” stays in your library too.</DialogDescription>
            </DialogHeader>
            {fresh === null ? (
              <div role="radiogroup" aria-label="Folder" className="mt-5 max-h-[min(320px,45vh)] divide-y divide-line overflow-y-auto rounded-card border border-line">
                {[{ id: null as string | null, name: "No folder" }, ...folders].map((f) => (
                  <label key={f.id ?? "none"} className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 py-2 hover:bg-ground">
                    <input type="radio" name="folder" checked={picked === f.id} onChange={() => setPicked(f.id)} className={radio} />
                    <span className="min-w-0 truncate font-medium">{f.name}</span>
                  </label>
                ))}
              </div>
            ) : (
              <div className="mt-5">
                <Field label="New folder">
                  <input autoFocus value={fresh} maxLength={NAME_MAX} onChange={(e) => setFresh(e.target.value)} placeholder="Client demos" className={input()} />
                </Field>
              </div>
            )}
            {error && (
              <p role="alert" className="mt-3 text-small text-danger">
                {error}
              </p>
            )}
            <DialogFooter>
              {fresh === null ? (
                <button type="button" onClick={() => setFresh("")} disabled={busy} className={btn("new", "md", "sm:mr-auto")}>
                  <Icon name="plus" />
                  New folder
                </button>
              ) : (
                <button type="button" onClick={() => setFresh(null)} disabled={busy} className={btn("quiet", "md", "sm:mr-auto")}>
                  Back
                </button>
              )}
              <DialogClose disabled={busy} className={btn("quiet")}>
                Cancel
              </DialogClose>
              <button type="submit" disabled={busy || (fresh !== null && !clean)} className={btn("primary")}>
                {busy ? "Moving…" : fresh === null ? "Move" : "Create and move"}
              </button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

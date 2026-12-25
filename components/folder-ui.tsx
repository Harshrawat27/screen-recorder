"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/app/icon";
import { Field, btn, iconBtn, input, radio } from "@/components/app/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Folders: create, rename, delete, and add a video to one. Videos always stay in the library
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
export const moveVideo = (videoId: string, folderId: string | null) => request(`/api/videos/${videoId}`, "PATCH", { folderId });

/** A one-field dialog for naming a folder (new or renamed). */
export function NameDialog({
  open,
  onClose,
  title,
  description,
  initial = "",
  action,
  busyLabel,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  initial?: string;
  action: string;
  busyLabel: string;
  onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clean = name.replace(/\s+/g, " ").trim();

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!clean || busy) return;
    if (clean === initial) return onClose();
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
          setName(initial);
          setError("");
        }
      }}
    >
      <DialogContent>
        <form onSubmit={save}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="mt-5">
            <Field label="Name" error={error}>
              <input
                autoFocus
                value={name}
                maxLength={NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
                placeholder="Client demos"
                className={input()}
              />
            </Field>
          </div>
          <DialogFooter>
            <DialogClose className={btn("quiet")}>Cancel</DialogClose>
            <button type="submit" disabled={!clean || busy} className={btn("primary")}>
              {busy ? busyLabel : action}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rename and delete, in the top bar of a folder's own page. */
export function FolderMenu({ id, name, videos }: { id: string; name: string; videos: number }) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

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
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Folder options" className={iconBtn()}>
          <Icon name="ellipsis" size={18} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-48">
          <DropdownMenuItem onClick={() => setDialog("rename")}>
            <Icon name="pencil" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
            <Icon name="trash-2" />
            Delete folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <NameDialog
        open={dialog === "rename"}
        onClose={() => setDialog(null)}
        title="Rename folder"
        initial={name}
        action="Save"
        busyLabel="Saving…"
        onSave={async (next) => {
          await request(`/api/folders/${id}`, "PATCH", { name: next });
          router.refresh();
        }}
      />

      <Dialog open={dialog === "delete"} onOpenChange={(next) => !next && !busy && setDialog(null)} onOpenChangeComplete={(isOpen) => !isOpen && setError("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{name}”?</DialogTitle>
            <DialogDescription>
              Only the folder is deleted. {videos > 0 && (videos === 1 ? "Its video stays in your library and its link keeps working." : `Its ${videos} videos stay in your library and their links keep working.`)}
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
  const clean = (fresh ?? "").replace(/\s+/g, " ").trim();

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy || (fresh !== null && !clean)) return;
    if (fresh === null && picked === current) return onClose();
    setBusy(true);
    setError("");
    try {
      const folder = fresh === null ? (folders.find((f) => f.id === picked) ?? null) : await createFolder(clean);
      await moveVideo(videoId, folder?.id ?? null);
      onMoved(folder?.id ?? null, folder?.name ?? "");
      onClose();
    } catch {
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
          setError("");
        }
      }}
    >
      <DialogContent>
        <form onSubmit={save}>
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
      </DialogContent>
    </Dialog>
  );
}

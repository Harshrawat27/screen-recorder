"use client";

import { useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, btn, checkbox, input } from "@/components/app/ui";
import { useVideoUploads } from "@/components/video-upload";
import type { LoomVideo } from "@/lib/loom";

// "Import from Loom" (paid plan, Worker version 9): paste public Loom links, see what they are and
// what they'll take of Cloudflare's free storage, then import. Each video is fetched by the
// customer's own Worker and converted in this browser, one at a time, with the upload card
// (components/video-upload.tsx) showing progress. lib/loom.ts reads the links.

const FREE_BYTES = 10 * 1e9;
const PRICE_PER_GB = 0.015;

const size = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`);
const length = (sec: number | null) => (sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : "");

/** What the import does to their Cloudflare storage, in one sentence. */
function costLine(adding: number, using: number | null, guess: boolean) {
  const gb = (bytes: number) => `${guess ? "about " : ""}${size(bytes)}`;
  if (using === null) return `These videos are about ${size(adding)}. Cloudflare's free plan includes 10 GB of storage.`;
  const after = using + adding;
  if (after <= FREE_BYTES) return `You're using ${size(using)} of Cloudflare's 10 GB free storage. After this, ${gb(after)}: still free.`;
  const extra = ((after - FREE_BYTES) / 1e9) * PRICE_PER_GB;
  const cost = extra < 0.01 ? "less than $0.01" : `about $${extra.toFixed(2)}`;
  return `You're using ${size(using)} of Cloudflare's 10 GB free storage. After this, ${gb(after)}: ${cost} a month for the storage above 10 GB, billed by Cloudflare.`;
}

type Found = {
  videos: LoomVideo[];
  storageBytes: number | null;
  total: number;
  imported: number;
  waiting: number;
  left: number;
};

/** What happened to the rest of a long list, in short sentences. */
function restLine({ imported, waiting, left }: Found, goOn: boolean) {
  return [
    imported > 0 && `${imported} already in your library, skipped.`,
    waiting > 0 && `${waiting} still importing.`,
    left > 0 && !goOn && `${left} left for later: paste the same list again.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function LoomImportDialog({ onClose }: { onClose: () => void }) {
  const uploads = useVideoUploads();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [goOn, setGoOn] = useState(true);
  const [folder, setFolder] = useState("Imported from Loom");

  async function check() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/import/loom", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, waiting: uploads?.loomWaiting() ?? [] }) });
      if (res.status === 402) return onClose();
      const body = (await res.json().catch(() => ({}))) as Partial<Found> & { error?: string };
      if (!res.ok || !body.videos) throw new Error(body.error ?? "Couldn’t read those links. Try again.");
      const { videos, storageBytes = null, total = videos.length, imported = 0, waiting = 0, left = 0 } = body;
      setFound({ videos, storageBytes, total, imported, waiting, left });
      setChosen(new Set(body.videos.filter((v) => !v.error).map((v) => v.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t read those links. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const ready = found?.videos.filter((v) => !v.error) ?? [];
  const picked = ready.filter((v) => chosen.has(v.id));
  const rest = found ? restLine(found, goOn) : "";
  // Everything they pasted is there already, or on its way.
  const nothing = found !== null && !found.videos.length;
  const later = goOn && picked.length ? (found?.left ?? 0) : 0;
  // The later ones aren't looked at yet: about as big as these.
  const adding = picked.reduce((sum, v) => sum + (v.bytes ?? 0), 0) * (1 + later / Math.max(1, picked.length));

  async function start() {
    if (!uploads || !picked.length) return;
    setBusy(true);
    await uploads.importLoom(
      picked.map((v) => ({ kind: "loom", id: v.id, title: v.title, description: v.description, createdAt: v.createdAt })),
      folder.trim() || null,
      later && found ? { text, seen: found.videos.map((v) => v.id), left: later } : undefined,
    );
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-[560px]!">
        <DialogHeader>
          <DialogTitle>{!found ? "Import from Loom" : nothing ? "Nothing new to import" : `${ready.length}${found.total > found.videos.length ? ` of ${found.total}` : ""} video${found.total === 1 ? "" : "s"}`}</DialogTitle>
          <DialogDescription>
            {found ? (ready.length ? costLine(adding, found.storageBytes, later > 0) : nothing ? rest : "None of these can be imported.") : "Paste public Loom links, one per line. Each video is copied into your own Cloudflare."}
          </DialogDescription>
        </DialogHeader>

        {!found ? (
          <div className="mt-5">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              placeholder={"https://www.loom.com/share/…\nhttps://www.loom.com/share/…"}
              aria-label="Loom links"
              className={input("h-auto! resize-y py-2.5")}
            />
            <p className="mt-2 text-small text-muted">Only import videos you made or have permission to use. Private ones can’t be imported.</p>
            <DialogFooter>
              <DialogClose className={btn("quiet")} disabled={busy}>
                Cancel
              </DialogClose>
              <button type="button" onClick={check} disabled={busy || !text.trim()} className={btn("primary")}>
                {busy ? "Checking…" : "Continue"}
              </button>
            </DialogFooter>
          </div>
        ) : (
          <div className="mt-5">
            {rest && !nothing && <p className="mb-3 text-small text-muted">{rest}</p>}
            <ul hidden={nothing} className="max-h-72 divide-y divide-line overflow-y-auto rounded-card border border-line">
              {found.videos.map((v) => (
                <li key={v.id} className="flex min-h-14 items-center gap-3 px-3.5 py-2.5">
                  <input
                    type="checkbox"
                    disabled={Boolean(v.error)}
                    checked={!v.error && chosen.has(v.id)}
                    onChange={(e) =>
                      setChosen((set) => {
                        const next = new Set(set);
                        if (e.target.checked) next.add(v.id);
                        else next.delete(v.id);
                        return next;
                      })
                    }
                    aria-label={`Import ${v.title}`}
                    className={checkbox}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-medium ${v.error ? "text-muted" : ""}`}>{v.title}</span>
                    <span className={`block text-small ${v.error ? "text-danger" : "truncate text-muted"}`}>
                      {v.error ?? [length(v.durationSec), v.createdAt ? new Date(v.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "", v.bytes ? size(v.bytes) : ""].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            {ready.length > 0 && found.left > 0 && (
              <label className="mt-4 flex items-start gap-3">
                <input type="checkbox" checked={goOn} onChange={(e) => setGoOn(e.target.checked)} className={`${checkbox} mt-0.5`} />
                <span>
                  <span className="block font-medium">Go on with the other {found.left}</span>
                  <span className="block text-small text-muted">100 at a time, as long as this tab is open.</span>
                </span>
              </label>
            )}

            {ready.length > 0 && (
              <div className="mt-4">
                <Field label="Folder" help="Leave it empty to put them in your library.">
                  <input value={folder} onChange={(e) => setFolder(e.target.value.slice(0, 80))} className={input()} />
                </Field>
              </div>
            )}

            <DialogFooter>
              <button type="button" onClick={() => setFound(null)} disabled={busy} className={btn("quiet")}>
                Back
              </button>
              {nothing ? (
                <DialogClose className={btn("primary")}>Done</DialogClose>
              ) : (
                <button type="button" onClick={start} disabled={busy || !picked.length} className={btn("primary")}>
                  {busy ? "Starting…" : `Import ${picked.length + later} video${picked.length + later === 1 ? "" : "s"}`}
                </button>
              )}
            </DialogFooter>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-small text-danger">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

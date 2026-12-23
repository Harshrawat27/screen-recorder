"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonClass } from "@/components/ui";
import { openUpgrade } from "@/components/upgrade";
import { useVideoUploads } from "@/components/video-upload";
import type { LoomVideo } from "@/lib/loom";

// "Import from Loom" (paid plan, Worker version 9): paste public Loom links, see what they are and
// what they'll take of Cloudflare's free storage, then import. Each video is fetched by the
// customer's own Worker and converted in this browser, one at a time, with the upload card
// (components/video-upload.tsx) showing progress. lib/loom.ts reads the links.

const FREE_BYTES = 10 * 1e9;
const PRICE_PER_GB = 0.015;

const gb = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`);
const length = (sec: number | null) => (sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : "");

/** What the import does to their Cloudflare storage, in one sentence. */
function costLine(adding: number, using: number | null) {
  if (using === null) return `These videos are about ${gb(adding)}. Cloudflare's free plan includes 10 GB of storage.`;
  const after = using + adding;
  if (after <= FREE_BYTES) return `You're using ${gb(using)} of Cloudflare's 10 GB free storage. After this, ${gb(after)}: still free.`;
  const extra = ((after - FREE_BYTES) / 1e9) * PRICE_PER_GB;
  const cost = extra < 0.01 ? "less than $0.01" : `about $${extra.toFixed(2)}`;
  return `You're using ${gb(using)} of Cloudflare's 10 GB free storage. After this, ${gb(after)}: ${cost} a month for the storage above 10 GB, billed by Cloudflare.`;
}

export function LoomImportButton({ className }: { className?: string }) {
  const uploads = useVideoUploads();
  const [open, setOpen] = useState(false);
  if (!uploads) return null;
  return (
    <>
      <button type="button" onClick={() => (uploads.locked ? openUpgrade("upload") : setOpen(true))} className={className}>
        Import from Loom
      </button>
      {open && <LoomImportDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function LoomImportDialog({ onClose }: { onClose: () => void }) {
  const uploads = useVideoUploads();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<{ videos: LoomVideo[]; storageBytes: number | null } | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [folder, setFolder] = useState("Imported from Loom");

  async function check() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/import/loom", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      if (res.status === 402) return onClose();
      const body = (await res.json().catch(() => ({}))) as { videos?: LoomVideo[]; storageBytes?: number | null; error?: string };
      if (!res.ok || !body.videos) throw new Error(body.error ?? "Couldn’t read those links. Try again.");
      setFound({ videos: body.videos, storageBytes: body.storageBytes ?? null });
      setChosen(new Set(body.videos.filter((v) => !v.error).map((v) => v.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t read those links. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const ready = found?.videos.filter((v) => !v.error) ?? [];
  const picked = ready.filter((v) => chosen.has(v.id));
  const adding = picked.reduce((sum, v) => sum + (v.bytes ?? 0), 0);

  async function start() {
    if (!uploads || !picked.length) return;
    setBusy(true);
    await uploads.importLoom(
      picked.map((v) => ({ kind: "loom", id: v.id, title: v.title, description: v.description, createdAt: v.createdAt })),
      folder.trim() || null,
    );
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Import from Loom</DialogTitle>
          <DialogDescription>Paste public Loom links, one per line. Each video is copied into your own Cloudflare.</DialogDescription>
        </DialogHeader>

        {!found ? (
          <div className="mt-5">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              placeholder={"https://www.loom.com/share/…\nhttps://www.loom.com/share/…"}
              aria-label="Loom links"
              className="w-full resize-y rounded-xl border border-line bg-canvas p-3.5 text-[14px] text-text outline-none! transition-colors placeholder:text-faint focus:border-text"
            />
            <p className="mt-2 text-xs text-muted">Only import videos you made or have permission to use. Private Loom videos can’t be imported.</p>
            <button type="button" onClick={check} disabled={busy || !text.trim()} className={buttonClass("primary", "md", "mt-4")}>
              {busy ? "Checking…" : "Continue"}
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-card border border-line">
              {found.videos.map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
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
                    className="size-4 shrink-0 accent-[var(--text)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-medium ${v.error ? "text-muted" : ""}`}>{v.title}</span>
                    <span className={`block text-xs ${v.error ? "text-danger" : "truncate text-muted"}`}>
                      {v.error ?? [length(v.durationSec), v.createdAt ? new Date(v.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "", v.bytes ? gb(v.bytes) : ""].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            {ready.length > 0 && (
              <>
                <p className="mt-4 text-sm font-semibold">
                  {picked.length} video{picked.length === 1 ? "" : "s"}, about {gb(adding)}
                </p>
                <p className="mt-1 text-sm text-muted">{costLine(adding, found.storageBytes)}</p>
                <label className="mt-4 block">
                  <span className="mb-1 block text-xs text-muted">Folder</span>
                  <input
                    value={folder}
                    onChange={(e) => setFolder(e.target.value.slice(0, 80))}
                    placeholder="Leave empty for your library"
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm outline-none! focus:border-text"
                  />
                </label>
              </>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={start} disabled={busy || !picked.length} className={buttonClass("primary", "md")}>
                {busy ? "Starting…" : `Import ${picked.length || ""}`.trim()}
              </button>
              <button type="button" onClick={() => setFound(null)} disabled={busy} className={buttonClass("ghost", "md")}>
                Back
              </button>
            </div>
            <p className="mt-3 text-xs text-muted">Keep this tab open while they import. Each video is converted in your browser.</p>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

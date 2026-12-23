"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { openUpgrade } from "@/components/upgrade";

// The dashboard side of uploading a video file (paid plan): the Upload button, dropping a file
// anywhere on the dashboard, and the progress card. The converting and uploading itself is in
// lib/upload-video.ts.
//
// <VideoUploads> is mounted in the dashboard layout, so an upload keeps going while you move
// between dashboard pages.

import {
  ACCEPT,
  Cancelled,
  type LoomSource,
  type Phase,
  type Source,
  isVideo,
  sourceName,
  uploadFile,
} from "@/lib/upload-video";

type Job = {
  name: string;
  phase: Phase;
  progress: number;
  error?: string;
  link?: string;
  waiting: number;
  /** A Loom import: how many are in so far, and which didn't make it, with the reason. */
  loom?: { imported: number; failed: Failed[] };
};
type Queued = { source: Source; folderId: string | null };
type Failed = Queued & { error: string };

type Context = {
  pick: () => void;
  /** Queue public Loom videos (components/loom-import.tsx), optionally into a new folder. */
  importLoom: (videos: LoomSource[], folderName: string | null) => Promise<void>;
  locked: boolean;
};
const UploadContext = createContext<Context | null>(null);

/**
 * Around the dashboard. `locked`: the workspace owner is on the free plan (the button and drops
 * open the upgrade popup). `connected`: the workspace has Cloudflare connected.
 */
export function VideoUploads({
  locked,
  connected,
  children,
}: {
  locked: boolean;
  connected: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const queue = useRef<Queued[]>([]);
  const running = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const busy = Boolean(job && job.phase !== "done" && job.phase !== "error");

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    let last: string | null = null;
    let imported = 0;
    const failed: Failed[] = [];
    while (queue.current.length) {
      const { source: file, folderId } = queue.current.shift()!;
      const name = sourceName(file);
      const controller = new AbortController();
      abort.current = controller;
      const fromLoom = !(file instanceof File);
      const loom = () => (fromLoom ? { imported, failed: [...failed] } : undefined);
      setJob({
        name,
        phase: fromLoom ? "fetching" : "preparing",
        progress: 0,
        waiting: queue.current.length,
        loom: loom(),
      });
      try {
        last = await uploadFile(
          file,
          controller.signal,
          (phase, progress) =>
            setJob((j) =>
              j ? { ...j, phase, progress, waiting: queue.current.length } : j,
            ),
          folderId,
        );
        if (fromLoom) imported++;
        setJob({
          name,
          phase: "done",
          progress: 1,
          link: last,
          waiting: queue.current.length,
          loom: loom(),
        });
        router.refresh();
      } catch (err) {
        if (err instanceof Cancelled) {
          setJob(null);
          continue;
        }
        console.error("Upload failed", err);
        const error = (err as Error).message || "Upload failed.";
        // One Loom video failing (private now, too old) doesn't stop the rest of an import. The
        // card lists them all at the end.
        if (fromLoom) failed.push({ source: file, folderId, error });
        else queue.current = [];
        setJob({
          name,
          phase: "error",
          progress: 0,
          error,
          waiting: queue.current.length,
          loom: loom(),
        });
      }
    }
    abort.current = null;
    running.current = false;
  }, [router]);

  const start = useCallback(
    (files: File[]) => {
      if (locked) return openUpgrade("upload");
      const videos = files.filter(isVideo);
      if (!videos.length) {
        if (files.length)
          setJob({
            name: files[0].name,
            phase: "error",
            progress: 0,
            error: "That isn't a video file. Upload an MP4, MOV or WebM.",
            waiting: 0,
          });
        return;
      }
      if (!connected) {
        setJob({
          name: videos[0].name,
          phase: "error",
          progress: 0,
          error:
            "Connect Cloudflare first: that's where your videos are stored.",
          waiting: 0,
        });
        return;
      }
      queue.current.push(...videos.map((source) => ({ source, folderId: null })));
      void run();
    },
    [locked, connected, run],
  );

  const importLoom = useCallback(
    async (videos: LoomSource[], folderName: string | null) => {
      if (locked) return openUpgrade("upload");
      if (!videos.length) return;
      // A folder for them, if folders are on this plan and backend; otherwise the library.
      let folderId: string | null = null;
      if (folderName) {
        // Importing again adds to the folder that's already there, instead of making a second one.
        const same = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase();
        const listed = await fetch("/api/folders").catch(() => null);
        const { folders = [] } = (listed?.ok ? await listed.json().catch(() => ({})) : {}) as { folders?: { id: string; name: string }[] };
        folderId = folders.find((f) => same(f.name) === same(folderName))?.id ?? null;
        if (!folderId) {
          const res = await fetch("/api/folders", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: folderName }),
          }).catch(() => null);
          const body = res?.ok ? ((await res.json().catch(() => ({}))) as { folder?: { id?: string }; id?: string }) : null;
          folderId = body?.folder?.id ?? body?.id ?? null;
        }
      }
      queue.current.push(...videos.map((source) => ({ source, folderId })));
      void run();
    },
    [locked, run],
  );

  const retry = useCallback(
    (failed: Failed[]) => {
      queue.current.push(...failed.map(({ source, folderId }) => ({ source, folderId })));
      void run();
    },
    [run],
  );

  const pick = useCallback(() => {
    if (locked) return openUpgrade("upload");
    inputRef.current?.click();
  }, [locked]);

  // Drop a video anywhere on the dashboard.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      start(Array.from(e.dataTransfer?.files ?? []));
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [start]);

  // Leaving the site mid-upload would stop it: ask first.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const [copied, setCopied] = useState(false);
  const copy = (link: string) => {
    void navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const percent = `${Math.round((job?.progress ?? 0) * 100)}%`;
  // The end of a Loom import with more than one video, or with problems: a summary.
  const summary = !busy && job?.loom && (job.loom.failed.length > 0 || job.loom.imported > 1) ? job.loom : null;
  const heading = summary
    ? [summary.imported && `${summary.imported} imported`, summary.failed.length && `${summary.failed.length} didn’t import`].filter(Boolean).join(", ")
    : job?.phase === "fetching"
      ? "Getting it from Loom…"
      : job?.phase === "converting"
        ? `Converting ${percent}`
        : job?.phase === "preparing"
      ? "Preparing your video…"
      : job?.phase === "uploading"
        ? job.loom
          ? `Saving to your Cloudflare ${percent}`
          : `Uploading ${percent}`
        : job?.phase === "finishing"
          ? "Finishing…"
          : job?.phase === "done"
            ? job.loom
              ? "Imported"
              : "Uploaded"
            : "Upload failed";

  return (
    <UploadContext.Provider value={{ pick, importLoom, locked }}>
      {children}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          start(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[200] grid place-items-center bg-canvas/80 p-6 backdrop-blur-sm">
          <div className="rounded-panel border-2 border-dashed border-line-strong bg-surface px-10 py-12 text-center shadow-pop">
            <UploadIcon className="mx-auto size-8" />
            <p className="mt-3 text-lg font-semibold">
              {locked
                ? "Uploading videos comes with the paid plan"
                : "Drop to upload"}
            </p>
            <p className="mt-1 text-sm text-muted">
              MP4, MOV or WebM. It goes straight to your own Cloudflare.
            </p>
          </div>
        </div>
      )}
      {job && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-sm rounded-card border border-line bg-surface p-4 text-sm shadow-pop sm:left-auto sm:right-5 sm:bottom-5"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0">
              <span className="block font-semibold">{heading}</span>
              {!summary && (
                <span className={`block text-muted ${job.error ? "" : "truncate"}`}>
                  {job.error ?? job.name}
                </span>
              )}
              {job.waiting > 0 && (
                <span className="block text-muted">
                  {job.waiting} more waiting
                </span>
              )}
            </p>
            {busy ? (
              <button
                type="button"
                onClick={() => abort.current?.abort()}
                className="shrink-0 text-muted hover:text-text"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setJob(null)}
                className="shrink-0 text-muted hover:text-text"
              >
                Close
              </button>
            )}
          </div>
          {busy && (
            <div className="mt-3 h-1.5 rounded-full bg-sunken">
              <div
                className={`h-full rounded-full bg-text transition-[width] ${(job.phase === "preparing" || job.phase === "fetching") && job.progress === 0 ? "animate-pulse" : ""}`}
                style={{
                  width: `${Math.max(3, Math.round(job.progress * 100))}%`,
                }}
              />
            </div>
          )}
          {summary && summary.failed.length > 0 && (
            <>
              <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                {summary.failed.map((f, i) => (
                  <li key={i}>
                    <span className="block truncate font-medium">{sourceName(f.source)}</span>
                    <span className="block text-muted">{f.error}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => retry(summary.failed)}
                className="btn-primary mt-3 inline-flex h-9 items-center rounded-control bg-text px-3.5 text-sm font-semibold text-canvas"
              >
                Try again
              </button>
            </>
          )}
          {job.phase === "done" && job.link && !summary && (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => copy(job.link!)}
                className="btn-primary inline-flex h-9 items-center rounded-control bg-text px-3.5 text-sm font-semibold text-canvas"
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <a
                href={job.link}
                target="_blank"
                className="inline-flex h-9 items-center rounded-control border border-line px-3.5 text-sm font-semibold hover:bg-sunken"
              >
                Open
              </a>
            </div>
          )}
        </div>
      )}
    </UploadContext.Provider>
  );
}

function UploadIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden>
      <path
        d="M10 13V3.5M6 7l4-4 4 4M3.5 13v2a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const useVideoUploads = () => useContext(UploadContext);

/** "Upload" next to "New video" in the library header. Nothing outside the dashboard. */
export function UploadButton({ className }: { className?: string }) {
  const ctx = useContext(UploadContext);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.pick}
      className={className}
      title="Upload a video file (MP4, MOV, WebM)"
    >
      <UploadIcon />
      Upload
    </button>
  );
}

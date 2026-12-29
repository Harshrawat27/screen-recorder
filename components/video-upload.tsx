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
import { Icon } from "@/components/app/icon";
import type { LoomVideo } from "@/lib/loom";
import { Meter, btn, iconBtn } from "@/components/app/ui";
import { openUpgrade } from "@/components/upgrade";

// The dashboard side of uploading a video file (paid plan): the Add menu, dropping a file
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
  loom?: { imported: number; failed: Failed[]; /** Why it stopped before the end of a long list. */ stopped?: string };
};
type Queued = { source: Source; folderId: string | null; /** The organization it was added in. */ org: string };
type Failed = Queued & { error: string };
/** The rest of a long list of Loom links, taken 100 at a time as long as this tab is open. */
type More = {
  text: string;
  folderId: string | null;
  org: string;
  /** Seen already: imported, failed, or unticked. Without this the ones that fail would come back forever. */
  seen: Set<string>;
  left: number;
};
/** This many in a row that fail: something is wrong (offline, or Loom says no), so no next round. */
const TOO_MANY_FAILED = 5;
const TRY_AGAIN_AFTER = [5_000, 30_000, 120_000];

type Context = {
  pick: () => void;
  /** Queue public Loom videos (components/loom-import.tsx), optionally into a new folder. */
  importLoom: (videos: LoomSource[], folderName: string | null, more?: { text: string; seen: string[]; left: number }) => Promise<void>;
  /** The Loom videos still being imported into the open organization, or waiting for it. */
  loomWaiting: () => string[];
  locked: boolean;
};
const UploadContext = createContext<Context | null>(null);

/**
 * Around the dashboard. `locked`: the workspace owner is on the free plan (the button and drops
 * open the upgrade popup). `connected`: the workspace has Cloudflare connected. `org`: the open
 * organization; what's added goes there, also when they switch while it's still waiting.
 */
export function VideoUploads({
  org,
  locked,
  connected,
  children,
}: {
  org: string;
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
  const current = useRef<Queued | null>(null);
  const more = useRef<More | null>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = Boolean(job && job.phase !== "done" && job.phase !== "error");

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    let last: string | null = null;
    let imported = 0;
    const failed: Failed[] = [];
    let failedInARow = 0;
    const waiting = () => queue.current.length + (more.current?.left ?? 0);

    /** Puts the next 100 of a long list in the queue. False when there's nothing more to do. */
    const nextRound = async (): Promise<boolean> => {
      const list = more.current;
      if (!list) return false;
      const end = (stopped?: string) => {
        if (more.current === list) more.current = null;
        setJob({ name: "", phase: "done", progress: 1, link: last ?? undefined, waiting: 0, loom: { imported, failed: [...failed], stopped } });
        return false;
      };
      const again = "Paste the same list again to go on.";
      const controller = new AbortController();
      abort.current = controller;
      const { signal } = controller;
      if (failedInARow >= TOO_MANY_FAILED) return end(`Stopped: ${failedInARow} videos in a row didn’t import. ${again}`);
      setJob({ name: "Finding the next videos", phase: "fetching", progress: 0, waiting: list.left, loom: { imported, failed: [...failed] } });
      for (let attempt = 0; ; attempt++) {
        const res = await fetch("/api/import/loom", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: list.text, waiting: [...list.seen], org: list.org }),
          signal,
        }).catch(() => null);
        if (signal.aborted) return end();
        if (more.current !== list) return more.current || queue.current.length ? true : end();
        const body = (await res?.json().catch(() => null)) as { videos?: LoomVideo[]; left?: number; error?: string } | null;
        if (res?.ok && body?.videos) {
          // Someone may have pasted some of these again meanwhile.
          const fresh = body.videos.filter((v) => !list.seen.has(v.id));
          for (const { error, ...v } of fresh) {
            list.seen.add(v.id);
            const item: Queued = { source: { kind: "loom", id: v.id, title: v.title, description: v.description, createdAt: v.createdAt }, folderId: list.folderId, org: list.org };
            if (error) failed.push({ ...item, error });
            else queue.current.push(item);
          }
          list.left = body.left ?? 0;
          if (!list.left || !fresh.length) more.current = null;
          return queue.current.length > 0 || more.current !== null || end();
        }
        // Signed out, or no longer allowed: trying again won't help.
        if (res && res.status < 500 && res.status !== 429) return end(`${body?.error ?? "Stopped."} ${again}`);
        if (attempt >= TRY_AGAIN_AFTER.length) return end(`We couldn’t get the next videos. ${again}`);
        await new Promise<void>((done) => {
          const timer = setTimeout(done, TRY_AGAIN_AFTER[attempt]);
          signal.addEventListener("abort", () => (clearTimeout(timer), done()), { once: true });
        });
        if (signal.aborted) return end();
        if (more.current !== list) return more.current || queue.current.length ? true : end();
      }
    };

    while (queue.current.length || (await nextRound())) {
      if (!queue.current.length) continue;
      current.current = queue.current.shift()!;
      const { source: file, folderId, org } = current.current;
      const name = sourceName(file);
      const controller = new AbortController();
      abort.current = controller;
      const fromLoom = !(file instanceof File);
      const loom = () => (fromLoom ? { imported, failed: [...failed] } : undefined);
      setJob({
        name,
        phase: fromLoom ? "fetching" : "preparing",
        progress: 0,
        waiting: waiting(),
        loom: loom(),
      });
      try {
        last = await uploadFile(
          file,
          controller.signal,
          (phase, progress) =>
            setJob((j) =>
              j ? { ...j, phase, progress, waiting: waiting() } : j,
            ),
          folderId,
          org,
        );
        if (fromLoom) {
          imported++;
          failedInARow = 0;
        }
        setJob({
          name,
          phase: "done",
          progress: 1,
          link: last,
          waiting: waiting(),
          loom: loom(),
        });
        router.refresh();
      } catch (err) {
        if (err instanceof Cancelled) {
          const over = !queue.current.length && !more.current;
          setJob(over && fromLoom && (imported || failed.length) ? { name, phase: "done", progress: 1, link: last ?? undefined, waiting: 0, loom: { imported, failed: [...failed], stopped: "Stopped. Paste the same list again to go on." } } : null);
          continue;
        }
        console.error("Upload failed", err);
        const error = (err as Error).message || "Upload failed.";
        // One Loom video failing (private now, too old) doesn't stop the rest of an import. The
        // card lists them all at the end.
        if (fromLoom) {
          failed.push({ source: file, folderId, org, error });
          failedInARow++;
        } else queue.current = [];
        setJob({
          name,
          phase: "error",
          progress: 0,
          error,
          waiting: waiting(),
          loom: loom(),
        });
      }
    }
    abort.current = null;
    current.current = null;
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
      queue.current.push(...videos.map((source) => ({ source, folderId: null, org })));
      void run();
    },
    [org, locked, connected, run],
  );

  const importLoom = useCallback(
    async (videos: LoomSource[], folderName: string | null, rest?: { text: string; seen: string[]; left: number }) => {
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
      queue.current.push(...videos.map((source) => ({ source, folderId, org })));
      const before = more.current?.org === org ? more.current : null;
      for (const v of videos) before?.seen.add(v.id);
      // A second long list while one is going: they go on as one.
      if (rest?.left) {
        more.current = {
          text: before ? `${before.text}\n${rest.text}` : rest.text,
          folderId,
          org,
          seen: new Set([...(before?.seen ?? []), ...rest.seen]),
          left: rest.left,
        };
      }
      void run();
    },
    [org, locked, run],
  );

  const loomWaiting = useCallback(
    () => [current.current, ...queue.current].flatMap((q) => (q && q.org === org && !(q.source instanceof File) ? [q.source.id] : [])),
    [org],
  );

  const stopAll = useCallback(() => {
    more.current = null;
    queue.current = [];
    abort.current?.abort();
  }, []);

  const retry = useCallback(
    (failed: Failed[]) => {
      queue.current.push(...failed.map(({ source, folderId, org }) => ({ source, folderId, org })));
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

  // A long Loom import: keep the computer awake. Browsers only allow it while this tab is in front.
  const importing = busy && Boolean(job?.loom);
  useEffect(() => {
    if (!importing || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const got = await navigator.wakeLock.request("screen").catch(() => null);
      if (over) void got?.release().catch(() => {});
      else lock = got;
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release().catch(() => {});
    };
  }, [importing]);

  const [copied, setCopied] = useState(false);
  const copy = (link: string) => {
    void navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const percent = `${Math.round((job?.progress ?? 0) * 100)}%`;
  // The end of a Loom import with more than one video, or with problems: a summary.
  const summary = !busy && job?.loom && (job.loom.failed.length > 0 || job.loom.imported > 1 || job.loom.stopped) ? job.loom : null;
  const heading = summary
    ? [summary.imported && `${summary.imported} imported`, summary.failed.length && `${summary.failed.length} didn’t import`].filter(Boolean).join(", ") || "Import stopped"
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
    <UploadContext.Provider value={{ pick, importLoom, loomWaiting, locked }}>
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
        <div className="pointer-events-none fixed inset-0 z-[200] grid place-items-center bg-canvas/80 p-6">
          <div className="flex w-full max-w-[440px] flex-col items-center rounded-card border-[1.5px] border-dashed border-text bg-surface px-5 py-12 text-center">
            <Icon name="upload" size={22} className="text-muted" />
            <p className="mt-3 font-medium">{locked ? "Uploading videos comes with a paid plan" : "Drop to upload"}</p>
            <p className="text-small text-muted">MP4, MOV or WebM. It goes straight to your own Cloudflare.</p>
          </div>
        </div>
      )}
      {job && (
        <div role="status" className="fixed inset-x-3 bottom-20 z-30 mx-auto max-h-[calc(100dvh-6rem)] max-w-[360px] overflow-y-auto rounded-card bg-surface p-4 shadow-pop sm:left-auto sm:right-5 lg:bottom-5">
          <div className="flex items-start gap-3">
            <p className="min-w-0 flex-1">
              <span className="block font-semibold">{heading}</span>
              {!summary && <span className={`block text-small ${job.error ? "text-danger" : "truncate text-muted"}`}>{job.error ?? job.name}</span>}
              {job.waiting > 0 && <span className="block text-small text-muted">{job.waiting} more waiting</span>}
            </p>
            {busy ? (
              <button type="button" onClick={() => abort.current?.abort()} className={btn("quiet", "sm", "-mr-1.5 -mt-1")}>
                {job.loom && job.waiting > 0 ? "Skip" : "Cancel"}
              </button>
            ) : (
              <button type="button" onClick={() => setJob(null)} aria-label="Close" className={iconBtn("sm", "-mr-1.5 -mt-1")}>
                <Icon name="x" />
              </button>
            )}
          </div>
          {busy && (
            <>
              <Meter calm value={Math.max(3, job.progress * 100)} label={heading} className={`mt-3 ${(job.phase === "preparing" || job.phase === "fetching") && job.progress === 0 ? "animate-pulse" : ""}`} />
              <p className="mt-2 text-small text-muted">You can keep working. Leave this tab open.</p>
              {job.loom && job.waiting > 0 && (
                <button type="button" onClick={stopAll} className={btn("secondary", "sm", "mt-3")}>
                  Stop importing
                </button>
              )}
            </>
          )}
          {summary?.stopped && <p className="mt-1 text-small text-muted">{summary.stopped}</p>}
          {summary && summary.failed.length > 0 && (
            <>
              <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                {summary.failed.map((f, i) => (
                  <li key={i}>
                    <span className="block truncate font-medium">{sourceName(f.source)}</span>
                    <span className="block text-small text-muted">{f.error}</span>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => retry(summary.failed)} className={btn("primary", "sm", "mt-3")}>
                Try again
              </button>
            </>
          )}
          {job.phase === "done" && job.link && !summary && (
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => copy(job.link!)} className={btn("primary", "sm")}>
                <Icon name={copied ? "check" : "link"} size={14} />
                {copied ? "Copied" : "Copy link"}
              </button>
              <a href={job.link} target="_blank" className={btn("secondary", "sm")}>
                Open
              </a>
            </div>
          )}
        </div>
      )}
    </UploadContext.Provider>
  );
}

export const useVideoUploads = () => useContext(UploadContext);

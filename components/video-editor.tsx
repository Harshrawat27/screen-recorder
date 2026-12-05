"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openUpgrade } from "@/components/upgrade";
import { buttonClass } from "@/components/ui";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { EditGrant, EditMeta, EditStep, Mute, Range, Stems } from "@/lib/edit-video";
import type { Peaks } from "@/lib/waveform";

// The video editor (paid plan), on its own full-screen page (/editor/<space>/<id>): trim the
// start and end, cut parts out, mute parts of the sound, and pick the cover. Nothing changes until
// Save, which offers "Save as a new video" or "Replace the original" (with a second warning: the
// original can't be recovered). The saving itself is lib/edit-video.ts.

const MIN_GAP = 0.1; // the shortest piece that can stay, go or be muted, in seconds
const BUCKETS = 1200; // slices of the sound rows

/** Rows of the timeline. "mixed" is the video's own sound (recordings without separate tracks). */
const ROW_LABELS: Record<string, string> = { video: "Video", mixed: "Sound", voice: "Voice", sound: "Tab & system sound" };
const MUTE_LABELS: Record<string, string> = { all: "Mute sound", voice: "Mute voice", sound: "Mute tab sound" };

function clock(seconds: number, precise = true) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return precise ? `${m}:${rest.toFixed(1).padStart(4, "0")}` : `${m}:${String(Math.floor(rest)).padStart(2, "0")}`;
}

/** The parts that stay: between the trims, minus the cuts. */
function keptRanges(trim: Range, cuts: Range[]): Range[] {
  const out: Range[] = [];
  let at = trim.start;
  for (const cut of [...cuts].sort((a, b) => a.start - b.start)) {
    if (cut.end <= at || cut.start >= trim.end) continue;
    if (cut.start > at) out.push({ start: at, end: Math.min(cut.start, trim.end) });
    at = Math.max(at, cut.end);
  }
  if (at < trim.end) out.push({ start: at, end: trim.end });
  return out.filter((r) => r.end - r.start > 0.04);
}

/** Adds a range to a list, merging it with any it touches. */
function addRange<T extends Range>(list: T[], item: T, same: (a: T) => boolean = () => true): T[] {
  const others = list.filter((x) => !same(x));
  const all = [...list.filter(same), item].sort((a, b) => a.start - b.start);
  const out: T[] = [];
  for (const c of all) {
    const last = out.at(-1);
    if (last && c.start <= last.end + 0.01) last.end = Math.max(last.end, c.end);
    else out.push({ ...c });
  }
  return [...others, ...out];
}

/** One sound row: the loudest moment of each slice, drawn as bars from the middle. */
function Waveform({ peaks }: { peaks: Float32Array }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext("2d")!;
      g.clearRect(0, 0, w, h);
      g.fillStyle = getComputedStyle(canvas).color;
      // Quiet sound still shows: levels are scaled to the loudest moment, gently.
      let max = 0.02;
      for (const v of peaks) if (v > max) max = v;
      const bar = Math.max(1, Math.floor(dpr));
      for (let x = 0; x < w; x += bar + (dpr > 1 ? 1 : 0)) {
        const from = Math.floor((x / w) * peaks.length);
        const to = Math.max(from + 1, Math.floor(((x + bar) / w) * peaks.length));
        let v = 0;
        for (let i = from; i < to && i < peaks.length; i++) v = Math.max(v, peaks[i]);
        const height = Math.max(1, Math.sqrt(v / max) * h * 0.9);
        g.fillRect(x, (h - height) / 2, bar, height);
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [peaks]);
  return <canvas ref={ref} className="absolute inset-0 size-full text-text/45" aria-hidden />;
}

type Edit = { trim: Range; cuts: Range[]; mutes: Mute[]; cover: number | null };
type Selection = Range & { row: string };
type Phase =
  | { kind: "editing" }
  | { kind: "choose" }
  | { kind: "confirm-replace" }
  | { kind: "saving"; mode: "new" | "replace"; step: EditStep; progress: number }
  | { kind: "done"; mode: "new" | "replace"; url: string }
  | { kind: "error"; message: string };

const STEP_TEXT: Record<EditStep, string> = {
  reading: "Reading your video…",
  encoding: "Cutting and encoding…",
  uploading: "Uploading to your Cloudflare…",
  finishing: "Finishing…",
};

const icons = {
  cut: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <circle cx="6" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="6" cy="17" r="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.2 8.4 19 17M8.2 15.6 19 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  ),
  mute: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="m15.5 9.5 5 5m0-5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  ),
  expand: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  shrink: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

export function VideoEditor({
  id,
  space,
  locked,
  title,
  duration: savedDuration,
  meta,
  src,
  poster,
  fileBase,
  shareUrl,
  stems = null,
}: {
  id: string;
  space: string;
  locked: boolean;
  title: string;
  duration: number;
  meta: EditMeta;
  src: string;
  poster: string;
  fileBase: string;
  shareUrl: string;
  /** New recordings: the voice and the tab/system sound, each on its own. */
  stems?: Stems | null;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(savedDuration);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [edit, setEdit] = useState<Edit>({ trim: { start: 0, end: savedDuration }, cuts: [], mutes: [], cover: null });
  const [history, setHistory] = useState<Edit[]>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const [fullscreen, setFullscreen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const soundRows = useMemo(() => (stems ? stems.tracks : ["mixed"]), [stems]);
  // Sound rows: placeholders until the levels are read.
  const [sound, setSound] = useState<Peaks[]>(() => soundRows.map((name) => ({ name, peaks: new Float32Array(0), done: false })));

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      const { loadPeaks } = await import("@/lib/waveform");
      await loadPeaks({
        url: stems ? `${fileBase}/${stems.file}` : src,
        all: Boolean(stems),
        names: soundRows,
        duration: savedDuration,
        buckets: BUCKETS,
        signal: controller.signal,
        onUpdate: (rows) => !controller.signal.aborted && setSound(rows),
      });
    })().catch((err) => {
      console.warn("Could not read the sound levels", err);
      setSound((rows) => rows.map((r) => ({ ...r, done: true })));
    });
    return () => controller.abort();
  }, [stems, fileBase, src, savedDuration, soundRows]);

  const keep = useMemo(() => keptRanges(edit.trim, edit.cuts), [edit]);
  const newLength = keep.reduce((sum, r) => sum + r.end - r.start, 0);
  const videoChanged = !(keep.length === 1 && keep[0].start <= 0.05 && keep[0].end >= duration - 0.05);
  const mutes = useMemo(() => edit.mutes.filter((m) => keep.some((r) => m.end > r.start && m.start < r.end)), [edit.mutes, keep]);
  const changed = videoChanged || mutes.length > 0 || edit.cover !== null;
  const saving = phase.kind === "saving";
  const trackMutes = mutes.some((m) => m.track !== "all");

  const change = useCallback((next: (e: Edit) => Edit) => {
    setEdit((current) => {
      setHistory((h) => [...h.slice(-50), current]);
      return next(current);
    });
  }, []);
  const undo = useCallback(() => {
    setHistory((h) => {
      const last = h.at(-1);
      if (last) setEdit(last);
      return h.slice(0, -1);
    });
  }, []);

  // ---- The preview: hls.js where needed, Safari plays HLS itself -------------------------------
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let hls: import("hls.js").default | null = null;
    let cancelled = false;
    (async () => {
      if (video.canPlayType("application/vnd.apple.mpegurl") && !/Chrome|Firefox/.test(navigator.userAgent)) {
        video.src = src;
        return;
      }
      const Hls = (await import("hls.js")).default;
      if (cancelled) return;
      hls = new Hls({ backBufferLength: 120 });
      hls.loadSource(src);
      hls.attachMedia(video);
    })();
    return () => {
      cancelled = true;
      hls?.destroy();
    };
  }, [src]);

  // While playing, removed parts are skipped and fully muted parts are silent, so the preview is
  // what the saved video will be. (Muting only the voice or the tab sound shows once saved.)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let frame = 0;
    const tick = () => {
      const t = video.currentTime;
      if (!video.paused) {
        const inside = keep.find((r) => t >= r.start - 0.02 && t < r.end);
        if (!inside) {
          const next = keep.find((r) => r.start > t);
          if (next) video.currentTime = next.start;
          else {
            video.pause();
            video.currentTime = keep.at(-1)?.end ?? t;
          }
        }
      }
      const silent = mutes.some((m) => m.track === "all" && t >= m.start && t < m.end);
      if (video.muted !== silent) video.muted = silent;
      setTime(video.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [keep, mutes]);

  const seek = useCallback(
    (t: number) => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = Math.max(0, Math.min(duration, t));
      setTime(video.currentTime);
    },
    [duration],
  );

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      // From the end (or a removed part), play from the first part that stays.
      const t = video.currentTime;
      if (!keep.some((r) => t >= r.start && t < r.end - 0.05)) video.currentTime = (keep.find((r) => r.start > t) ?? keep[0])?.start ?? 0;
      void video.play();
    } else video.pause();
  }, [keep]);

  /** The part of the selection inside the trims, or null if too short. */
  const selected = useCallback(() => {
    if (!selection) return null;
    const range = { start: Math.max(edit.trim.start, selection.start), end: Math.min(edit.trim.end, selection.end) };
    return range.end - range.start < MIN_GAP ? null : range;
  }, [selection, edit.trim]);

  const cutSelection = useCallback(() => {
    const cut = selected();
    if (!cut) return;
    if (keptRanges(edit.trim, addRange(edit.cuts, cut)).length === 0) return;
    change((e) => ({ ...e, cuts: addRange(e.cuts, cut) }));
    setSelection(null);
  }, [selected, edit, change]);

  // Muting: the whole sound from the video row (or a recording without separate tracks), one
  // track from its own row.
  const muteTrack = selection && selection.row !== "video" && selection.row !== "mixed" ? selection.row : "all";
  const muteSelection = useCallback(() => {
    const range = selected();
    if (!range) return;
    const mute = { ...range, track: muteTrack };
    change((e) => ({ ...e, mutes: addRange(e.mutes, mute, (m) => m.track === mute.track) }));
    setSelection(null);
  }, [selected, muteTrack, change]);

  const setCover = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = Math.round((480 * video.videoHeight) / video.videoWidth);
    try {
      canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
      setCoverImage(canvas.toDataURL("image/jpeg", 0.8));
    } catch {
      setCoverImage(null);
    }
    const t = video.currentTime;
    change((e) => ({ ...e, cover: t }));
  }, [change]);

  // Full screen: the whole editor, not just the video.
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  // Keyboard: Space plays, arrows step, Delete cuts, M mutes, Cmd/Ctrl+Z undoes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase.kind !== "editing") return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, [contenteditable], [role=dialog]")) return;
      const video = videoRef.current;
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const step = e.shiftKey ? 5 : e.altKey ? 1 / 30 : 1;
        seek((video?.currentTime ?? 0) + (e.key === "ArrowLeft" ? -step : step));
      } else if ((e.key === "Delete" || e.key === "Backspace") && selection) {
        e.preventDefault();
        cutSelection();
      } else if (e.key.toLowerCase() === "m" && selection && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        muteSelection();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (e.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase.kind, toggle, seek, selection, cutSelection, muteSelection, undo]);

  // Leaving with unsaved changes, or while saving, asks first.
  useEffect(() => {
    if (!saving && !(changed && phase.kind !== "done")) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving, changed, phase.kind]);

  // ---- The timeline ---------------------------------------------------------------------------
  const at = (clientX: number) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(duration, ((clientX - rect.left) / rect.width) * duration));
  };
  const pct = (t: number) => `${(t / duration) * 100}%`;

  function onTrackDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-row]")?.dataset.row ?? "video";
    const start = at(e.clientX);
    const startX = e.clientX;
    let dragging = false;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.abs(ev.clientX - startX) < 4) return;
      dragging = true;
      const t = at(ev.clientX);
      setSelection({ start: Math.min(start, t), end: Math.max(start, t), row });
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      if (!dragging) {
        setSelection(null);
        seek(at(ev.clientX));
      }
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  function onHandleDown(e: React.PointerEvent, side: "start" | "end") {
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const before = edit;
    let moved = false;
    const move = (ev: PointerEvent) => {
      moved = true;
      const t = at(ev.clientX);
      setEdit((cur) => {
        const trim =
          side === "start"
            ? { start: Math.min(t, cur.trim.end - MIN_GAP * 5), end: cur.trim.end }
            : { start: cur.trim.start, end: Math.max(t, cur.trim.start + MIN_GAP * 5) };
        return { ...cur, trim };
      });
      seek(t);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      if (moved) setHistory((h) => [...h.slice(-50), before]);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  function onPlayheadDown(e: React.PointerEvent) {
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => seek(at(ev.clientX));
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  const ticks = useMemo(() => {
    const step = [1, 2, 5, 10, 15, 30, 60, 120, 300].find((s) => duration / s <= 12) ?? 600;
    const out: number[] = [];
    for (let t = 0; t <= duration + 0.001; t += step) out.push(t);
    return out;
  }, [duration]);

  // ---- Saving ---------------------------------------------------------------------------------
  async function save(mode: "new" | "replace") {
    const controller = new AbortController();
    abortRef.current = controller;
    videoRef.current?.pause();
    setPhase({ kind: "saving", mode, step: "reading", progress: 0 });
    try {
      const res = await fetch(`/api/videos/${id}/edit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode, space }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<EditGrant> & { error?: string; plan?: boolean };
      if (data.plan) return setPhase({ kind: "editing" }); // the upgrade popup opens by itself
      if (!res.ok || !data.id || !data.uploadUrl || !data.uploadKey || !data.shareUrl) throw new Error(data.error ?? "Couldn't start saving. Try again.");
      const { saveEdit } = await import("@/lib/edit-video");
      let shown = 0;
      const url = await saveEdit({
        mode,
        grant: data as EditGrant,
        src,
        fileBase,
        meta,
        keep,
        mutes,
        duration,
        thumbAt: edit.cover,
        stems,
        signal: controller.signal,
        report: (step, progress) => {
          shown = Math.max(shown, progress);
          setPhase({ kind: "saving", mode, step, progress: shown });
        },
      });
      setPhase({ kind: "done", mode, url });
    } catch (err) {
      if (controller.signal.aborted || (err as Error).message === "cancelled") return setPhase({ kind: "editing" });
      console.error("Saving the edit failed", err);
      setPhase({ kind: "error", message: (err as Error).message || "Couldn't save your edit. Try again." });
    } finally {
      abortRef.current = null;
    }
  }

  const removed: Range[] = [
    ...(edit.trim.start > 0.01 ? [{ start: 0, end: edit.trim.start }] : []),
    ...edit.cuts.filter((c) => c.end > edit.trim.start && c.start < edit.trim.end),
    ...(edit.trim.end < duration - 0.01 ? [{ start: edit.trim.end, end: duration }] : []),
  ];
  const canAct = Boolean(selected()) && !saving;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-text">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-3 sm:px-5">
        <Link href="/dashboard" className="shrink-0 text-sm text-muted hover:text-text">
          ← Library
        </Link>
        <span className="h-5 w-px bg-line" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
        </div>
        <button type="button" onClick={undo} disabled={!history.length || saving} className={buttonClass("ghost", "sm", "disabled:opacity-40")}>
          Undo
        </button>
        <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} title={fullscreen ? "Exit full screen" : "Full screen"} className={buttonClass("ghost", "sm", "w-9 px-0 [&_svg]:size-[18px]")}>
          {fullscreen ? icons.shrink : icons.expand}
        </button>
        <button
          type="button"
          disabled={!changed || saving}
          onClick={() => (locked ? openUpgrade("editor") : setPhase({ kind: "choose" }))}
          className={buttonClass("primary", "sm", "disabled:opacity-40")}
        >
          Save
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          {/* The video, as big as the window allows */}
          <div className="relative min-h-[180px] flex-1 bg-[#0b0b0c]">
            <video
              ref={videoRef}
              poster={poster}
              crossOrigin="anonymous"
              playsInline
              onClick={toggle}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0 && Math.abs(d - duration) > 0.2) {
                  setDuration(d);
                  setEdit((cur) => (cur.trim.end >= duration - 0.05 ? { ...cur, trim: { ...cur.trim, end: d } } : cur));
                }
              }}
              className="absolute inset-0 m-auto size-full cursor-pointer object-contain p-3 sm:p-5"
            />
          </div>

          {/* Controls */}
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line px-3 py-2.5 sm:px-5">
            <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={buttonClass("secondary", "sm", "w-10 px-0")}>
              {playing ? (
                <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
                  <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
                </svg>
              )}
            </button>
            <span className="font-mono text-sm tabular-nums">
              {clock(time)} <span className="text-muted">/ {clock(duration)}</span>
            </span>
            <span className="flex-1" />
            <button type="button" onClick={cutSelection} disabled={!canAct} className={buttonClass("secondary", "sm", "disabled:opacity-40")}>
              {icons.cut}
              Cut
            </button>
            <button type="button" onClick={muteSelection} disabled={!canAct} className={buttonClass("secondary", "sm", "disabled:opacity-40")}>
              {icons.mute}
              {MUTE_LABELS[muteTrack] ?? "Mute"}
            </button>
            <button type="button" onClick={setCover} disabled={saving} className={buttonClass("secondary", "sm", "disabled:opacity-40")}>
              Use frame as cover
            </button>
          </div>

          {/* Timeline */}
          <div className="shrink-0 select-none px-3 pb-4 sm:px-5">
            <div className="relative h-5 text-[11px] text-muted">
              {ticks.map((t) => (
                <span key={t} className="absolute -translate-x-1/2 tabular-nums" style={{ left: pct(t) }}>
                  {clock(t, false)}
                </span>
              ))}
            </div>
            <div ref={trackRef} onPointerDown={onTrackDown} className="relative cursor-crosshair touch-none rounded-xl border border-line bg-sunken" data-testid="timeline">
              {/* Rows: the picture, then each sound */}
              <div className="relative h-12" data-row="video">
                {keep.map((r) => (
                  <div key={r.start} className="absolute inset-y-1.5 rounded-md bg-text/15" style={{ left: pct(r.start), width: pct(r.end - r.start) }} />
                ))}
                <span className="pointer-events-none absolute left-5 top-1/2 z-10 -translate-y-1/2 rounded bg-sunken/80 px-1 text-[11px] font-semibold text-muted">Video</span>
              </div>
              {sound.map((row) => (
                <div key={row.name} className="relative h-11 border-t border-line" data-row={row.name} data-testid={`sound-${row.name}`}>
                  {row.peaks.length > 0 && <Waveform peaks={row.peaks} />}
                  {/* Muted parts of this row */}
                  {mutes
                    .filter((m) => m.track === "all" || m.track === row.name)
                    .map((m) => (
                      <div key={`${m.track}${m.start}`} className="absolute inset-y-0 border-x border-line-strong bg-sunken" style={{ left: pct(m.start), width: pct(m.end - m.start) }} title="Muted">
                        <span className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
                        <button
                          type="button"
                          title="Unmute"
                          aria-label="Unmute this part"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => change((e) => ({ ...e, mutes: e.mutes.filter((x) => !(x.track === m.track && x.start === m.start)) }))}
                          className="absolute left-1/2 top-1/2 z-20 grid size-6 -translate-1/2 place-items-center rounded-full border border-line bg-surface text-muted shadow-sm hover:text-text"
                        >
                          {icons.mute}
                        </button>
                      </div>
                    ))}
                  <span className="pointer-events-none absolute left-5 top-1 z-10 rounded bg-sunken/80 px-1 text-[11px] font-semibold text-muted">
                    {ROW_LABELS[row.name] ?? "Sound"}
                    {!row.done && <span className="font-normal"> · reading…</span>}
                  </span>
                </div>
              ))}
              {/* What goes */}
              {removed.map((r) => (
                <div
                  key={`x${r.start}`}
                  className="pointer-events-none absolute inset-y-0 z-10 bg-[repeating-linear-gradient(135deg,rgba(220,38,38,.18)_0_6px,transparent_6px_12px)]"
                  style={{ left: pct(r.start), width: pct(r.end - r.start) }}
                />
              ))}
              {/* Cuts in the middle can be put back */}
              {edit.cuts.map((c) => (
                <button
                  key={`r${c.start}`}
                  type="button"
                  title="Put this part back"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => change((e) => ({ ...e, cuts: e.cuts.filter((x) => x !== c) }))}
                  className="absolute top-1 z-20 grid size-5 -translate-x-1/2 place-items-center rounded-full bg-[#dc2626] text-[11px] leading-none text-white shadow"
                  style={{ left: pct((c.start + c.end) / 2) }}
                >
                  ↺
                </button>
              ))}
              {selection && (
                <div className="pointer-events-none absolute inset-y-0 z-10 border-x-2 border-brand bg-brand/20" style={{ left: pct(selection.start), width: pct(selection.end - selection.start) }} />
              )}
              {edit.cover !== null && (
                <div className="absolute top-[38px] z-10 size-2.5 -translate-x-1/2 rotate-45 bg-brand" style={{ left: pct(edit.cover) }} title="Cover frame" />
              )}
              {/* Trim handles */}
              {(["start", "end"] as const).map((side) => (
                <div
                  key={side}
                  role="slider"
                  aria-label={side === "start" ? "Start of the video" : "End of the video"}
                  aria-valuenow={Math.round(edit.trim[side] * 10) / 10}
                  data-testid={`trim-${side}`}
                  onPointerDown={(e) => onHandleDown(e, side)}
                  className={`absolute inset-y-0 z-20 grid w-3.5 cursor-ew-resize place-items-center bg-[#f59e0b] ${side === "start" ? "rounded-l-xl" : "-translate-x-full rounded-r-xl"}`}
                  style={{ left: pct(edit.trim[side]) }}
                >
                  <span className="h-6 w-0.5 rounded bg-black/40" />
                </div>
              ))}
              {/* Playhead */}
              <div className="pointer-events-none absolute -inset-y-2 z-30 w-0.5 -translate-x-1/2 bg-text" style={{ left: pct(time) }}>
                <span onPointerDown={onPlayheadDown} className="pointer-events-auto absolute -top-1.5 left-1/2 size-3.5 -translate-x-1/2 cursor-grab rounded-full border-2 border-surface bg-text" />
              </div>
            </div>
          </div>
        </div>

        {/* Side panel */}
        <aside className="hidden w-72 shrink-0 space-y-4 overflow-y-auto border-l border-line p-4 lg:block">
          <div>
            <p className="text-sm font-semibold">Length</p>
            <p className="mt-1 font-mono text-2xl tabular-nums">{clock(newLength, false)}</p>
            <p className="text-sm text-muted">{videoChanged ? `was ${clock(duration, false)}, ${clock(duration - newLength, false)} removed` : "Nothing removed yet"}</p>
          </div>
          <div>
            <p className="text-sm font-semibold">Cover</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- a frame from the video, or its saved cover */}
            <img src={coverImage ?? poster} alt="" className="mt-2 aspect-video w-full rounded-lg bg-sunken object-cover" />
            <p className="mt-2 text-sm text-muted">{edit.cover !== null ? `From ${clock(edit.cover)}.` : "Pause on a frame and press “Use frame as cover”."}</p>
          </div>
          <div className="text-sm text-muted">
            <p className="font-semibold text-text">How to edit</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>Drag the yellow handles to trim the start and end.</li>
              <li>Drag across the timeline to select a part, then Cut (Delete) or Mute (M).</li>
              <li>{stems ? "Select on the Voice or Tab & system sound row to mute only that sound." : "Muting keeps the picture and silences the sound."}</li>
              <li>↺ puts a cut back; the mute button on a row unmutes.</li>
            </ul>
          </div>
          {trackMutes && <p className="rounded-lg bg-sunken p-3 text-sm text-muted">The preview plays the original sound. Muted voice or tab sound is applied when you save.</p>}
          {locked && (
            <div className="rounded-lg border border-line p-3 text-sm">
              <p className="font-semibold">Saving edits is on the paid plan</p>
              <p className="mt-1 text-muted">Try the tools here; saving offers the upgrade.</p>
            </div>
          )}
        </aside>
      </div>

      {/* Save: as a new video, or replacing the original */}
      <Dialog open={phase.kind === "choose"} onOpenChange={(open) => !open && setPhase({ kind: "editing" })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save your edit</DialogTitle>
            <DialogDescription>New length {clock(newLength, false)}. Saving takes a moment; keep this tab open.</DialogDescription>
          </DialogHeader>
          <div className="mt-5 grid gap-3">
            <button type="button" onClick={() => save("new")} className="rounded-card border border-line bg-surface p-4 text-left transition-colors hover:border-text">
              <span className="block font-semibold">Save as a new video</span>
              <span className="mt-0.5 block text-sm text-muted">Your original stays as it is. The edited copy gets its own link.</span>
            </button>
            <button type="button" onClick={() => setPhase({ kind: "confirm-replace" })} className="rounded-card border border-line bg-surface p-4 text-left transition-colors hover:border-[#dc2626]">
              <span className="block font-semibold">Replace the original</span>
              <span className="mt-0.5 block text-sm text-muted">Same link, comments and views. The original video is deleted.</span>
            </button>
          </div>
          <DialogFooter>
            <DialogClose className={buttonClass("ghost", "md")}>Cancel</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={phase.kind === "confirm-replace"} onOpenChange={(open) => !open && setPhase({ kind: "choose" })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace the original video?</DialogTitle>
            <DialogDescription>
              The original video will be deleted for good. <b className="font-semibold text-text">You won&rsquo;t be able to get it back</b>, not from Showthrough and not from your Cloudflare. Anyone with the link will see the edited version; the link, comments and views stay.
            </DialogDescription>
          </DialogHeader>
          <p className="mt-4 text-sm text-muted">Want to keep the original? Go back and choose &ldquo;Save as a new video&rdquo;.</p>
          <DialogFooter>
            <button type="button" onClick={() => setPhase({ kind: "choose" })} className={buttonClass("ghost", "md")}>
              Back
            </button>
            <button type="button" onClick={() => save("replace")} className={buttonClass("danger", "md")}>
              Replace and delete original
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Progress, result and errors */}
      <Dialog open={phase.kind === "saving" || phase.kind === "done" || phase.kind === "error"} onOpenChange={(open) => !open && phase.kind !== "saving" && setPhase({ kind: "editing" })}>
        <DialogContent>
          {phase.kind === "saving" && (
            <>
              <DialogHeader>
                <DialogTitle>{STEP_TEXT[phase.step]}</DialogTitle>
                <DialogDescription>Keep this tab open until it&rsquo;s done. It takes about as long as the video plays, often less.</DialogDescription>
              </DialogHeader>
              <div className="mt-5 h-2 rounded-full bg-sunken">
                <div className="h-full rounded-full bg-text transition-[width]" style={{ width: `${Math.round(phase.progress * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm tabular-nums text-muted">{Math.round(phase.progress * 100)}%</p>
              <DialogFooter>
                <button type="button" onClick={() => abortRef.current?.abort()} className={buttonClass("ghost", "md")}>
                  Cancel
                </button>
              </DialogFooter>
            </>
          )}
          {phase.kind === "done" && (
            <>
              <DialogHeader>
                <DialogTitle>{phase.mode === "new" ? "Saved as a new video" : "Video replaced"}</DialogTitle>
                <DialogDescription>
                  {phase.mode === "new" ? "The edited copy is in your library. Your original is unchanged." : "Everyone with the link now sees the edited version."}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <button type="button" onClick={() => navigator.clipboard?.writeText(phase.url)} className={buttonClass("ghost", "md")}>
                  Copy link
                </button>
                <Link href="/dashboard" className={buttonClass("secondary", "md")}>
                  Library
                </Link>
                <a href={phase.mode === "new" ? phase.url : shareUrl} className={buttonClass("primary", "md")}>
                  Open video
                </a>
              </DialogFooter>
            </>
          )}
          {phase.kind === "error" && (
            <>
              <DialogHeader>
                <DialogTitle>Couldn&rsquo;t save your edit</DialogTitle>
                <DialogDescription>{phase.message} Your original video is unchanged.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <button type="button" onClick={() => setPhase({ kind: "editing" })} className={buttonClass("primary", "md")}>
                  Back to editing
                </button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

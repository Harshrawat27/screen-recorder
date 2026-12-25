"use client";

import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { openUpgrade } from "@/components/upgrade";
import { buttonClass } from "@/components/ui";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { EditGrant, EditMeta, EditStep, Range, Stems } from "@/lib/edit-video";
import { type Overlay, type OverlayType, type Rect, OVERLAY_COLORS, activeAt, boundsOf, drawOverlay, hits, moved, pixels } from "@/lib/video-overlays";
import { type Peaks, loadPeaks } from "@/lib/waveform";

// The video editor (paid plan), on its own full-screen page (/editor/<space>/<id>).
//
// - Cut and Mute add a 3-second part at the playhead; drag its sides to make it longer or shorter,
//   or its middle to move it. Dragging anywhere else on the timeline moves the playhead.
// - Hide (blur) and annotations (arrow, box, highlight, text) are drawn on the video and show for
//   a part of the timeline, which also has bars to change.
// - Nothing changes until Save, which offers "Save as a new video" or "Replace the original"
//   (with a second warning: the original can't be recovered). The saving is lib/edit-video.ts.

const NEW_PART = 3; // seconds a new cut, mute or overlay covers
const MIN_PART = 0.2; // the shortest part, in seconds
const BUCKETS = 1200; // slices of the sound rows
const QUIET = new Float32Array(BUCKETS); // a sound row before its levels are there

const ROW_LABELS: Record<string, string> = { mixed: "Sound", voice: "Voice", sound: "Tab & system sound" };
const MUTE_LABELS: Record<string, string> = { all: "Mute all sound", voice: "Mute voice", sound: "Mute tab sound" };
const OVERLAY_LABELS: Record<OverlayType, string> = { blur: "Hide", arrow: "Arrow", box: "Box", highlight: "Highlight", text: "Text" };

export type Part = { id: number; start: number; end: number };
type MutePart = Part & { track: string };
type Edit = { trim: Range; cuts: Part[]; mutes: MutePart[]; overlays: Overlay[]; cover: number | null };
type Picked = { kind: "cut" | "mute" | "overlay"; id: number } | null;
type Phase =
  | { kind: "editing" }
  | { kind: "choose" }
  | { kind: "confirm-replace" }
  | { kind: "saving"; mode: "new" | "replace"; step: EditStep; progress: number }
  | { kind: "done"; mode: "new" | "replace"; url: string }
  | { kind: "error"; message: string };

const STEP_TEXT: Record<EditStep, string> = {
  reading: "Reading your video…",
  encoding: "Editing and encoding…",
  uploading: "Uploading to your Cloudflare…",
  finishing: "Finishing…",
};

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

/** A new part at the playhead, NEW_PART long, kept inside [from, to] (near the end it ends there). */
function partAt(time: number, from: number, to: number): Range | null {
  if (to - from < MIN_PART) return null;
  let start = Math.max(from, Math.min(time, to));
  let end = start + NEW_PART;
  if (end > to) {
    end = to;
    start = Math.max(from, end - NEW_PART);
  }
  return end - start >= MIN_PART ? { start, end } : null;
}

/** Puts overlapping parts on separate lanes, so every bar can be reached. */
function lanes<T extends Part>(items: T[]): T[][] {
  const out: T[][] = [];
  for (const item of [...items].sort((a, b) => a.start - b.start)) {
    const lane = out.find((l) => l.at(-1)!.end <= item.start + 0.001);
    if (lane) lane.push(item);
    else out.push([item]);
  }
  return out;
}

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
  blur: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <path d="M4 4h4v4H4zM12 4h4v4h-4zM8 8h4v4H8zM16 8h4v4h-4zM4 12h4v4H4zM12 12h4v4h-4zM8 16h4v4H8zM16 16h4v4h-4z" fill="currentColor" />
    </svg>
  ),
  arrow: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <path d="M5 19 19 5M9 5h10v10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  box: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  highlight: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <path d="m9 11-6 6v3h3l6-6M14 4l6 6-8 8-6-6z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </svg>
  ),
  text: (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <path d="M5 6V4h14v2M12 4v16M9 20h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  expand: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" className="size-[18px] shrink-0" aria-hidden>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  shrink: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" className="size-[18px] shrink-0" aria-hidden>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

/**
 * One sound row: the loudest moment of each slice, drawn as bars from the middle. When the levels
 * get better (they're read while you edit) the bars grow to their new height instead of jumping.
 */
export function Waveform({ peaks, from: viewFrom = 0, to: viewTo = 1 }: { peaks: Float32Array; from?: number; to?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // What's on the canvas now: the bars' heights (0 to 1), and what they were drawn from.
  const drawn = useRef<{ bars: Float32Array; peaks: Float32Array } | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let frame = 0;
    const measure = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const step = Math.max(1, Math.floor(dpr)) + (dpr > 1 ? 1 : 0);
      let max = 0.02;
      for (const v of peaks) if (v > max) max = v;
      // Only the part of the video the timeline shows (zoomed in: a slice of it).
      const first = viewFrom * peaks.length;
      const span = (viewTo - viewFrom) * peaks.length;
      return Float32Array.from({ length: Math.ceil(w / step) }, (_, k) => {
        const from = Math.floor(first + ((k * step) / w) * span);
        const to = Math.max(from + 1, Math.floor(first + ((k * step + Math.max(1, Math.floor(dpr))) / w) * span));
        let v = 0;
        for (let i = from; i < to && i < peaks.length; i++) v = Math.max(v, peaks[i]);
        return Math.sqrt(v / max);
      });
    };
    const paint = (bars: Float32Array) => {
      drawn.current = { bars, peaks };
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext("2d")!;
      g.fillStyle = getComputedStyle(canvas).color;
      const bar = Math.max(1, Math.floor(dpr));
      const step = bar + (dpr > 1 ? 1 : 0);
      bars.forEach((v, k) => {
        const height = Math.max(1, v * h * 0.9);
        g.fillRect(k * step, (h - height) / 2, bar, height);
      });
    };
    const target = measure();
    const old = drawn.current;
    if (old && old.peaks !== peaks && old.bars.length === target.length && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const start = performance.now();
      const grow = (now: number) => {
        const k = Math.min(1, Math.max(0, (now - start) / 350));
        const e = 1 - (1 - k) ** 3;
        paint(target.map((v, i) => old.bars[i] + (v - old.bars[i]) * e));
        if (k < 1) frame = requestAnimationFrame(grow);
      };
      frame = requestAnimationFrame(grow);
    } else paint(target);
    let width = canvas.clientWidth;
    let height = canvas.clientHeight;
    const observer = new ResizeObserver(() => {
      if (canvas.clientWidth === width && canvas.clientHeight === height) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      cancelAnimationFrame(frame);
      paint(measure());
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [peaks, viewFrom, viewTo]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 size-full text-text/45" aria-hidden />;
}

/**
 * A part on the timeline (a cut, a mute, an overlay's time): drag its sides to make it longer or
 * shorter, its middle to move it. Changes are live; `onDone` is called once a drag ends.
 */
export function PartBar({
  part,
  duration,
  at,
  pct,
  len,
  picked,
  className,
  tint,
  children,
  label,
  onPick,
  onChange,
  onDone,
}: {
  part: Part;
  duration: number;
  at: (clientX: number) => number;
  /** Where a moment sits on the (possibly zoomed) timeline, as a CSS left. */
  pct: (t: number) => string;
  /** A length of time as a CSS width on the same timeline. */
  len: (t: number) => string;
  picked: boolean;
  className: string;
  /** A background colour (an annotation's own colour). */
  tint?: string;
  children?: React.ReactNode;
  label: string;
  onPick: () => void;
  onChange: (range: Range) => void;
  onDone: () => void;
}) {
  function drag(e: React.PointerEvent, mode: "start" | "end" | "move") {
    e.stopPropagation();
    if (e.button !== 0) return;
    onPick();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const grab = at(e.clientX);
    const { start, end } = part;
    let moved = false;
    const move = (ev: PointerEvent) => {
      moved = true;
      const t = at(ev.clientX);
      if (mode === "start") onChange({ start: Math.max(0, Math.min(t, end - MIN_PART)), end });
      else if (mode === "end") onChange({ start, end: Math.min(duration, Math.max(t, start + MIN_PART)) });
      else {
        const shift = Math.max(-start, Math.min(duration - end, t - grab));
        onChange({ start: start + shift, end: end + shift });
      }
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      if (moved) onDone();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }
  return (
    <div
      role="button"
      tabIndex={-1}
      aria-label={label}
      title={`${label}: ${clock(part.start)} – ${clock(part.end)}`}
      onPointerDown={(e) => drag(e, "move")}
      className={`absolute inset-y-1 z-20 flex cursor-grab items-center overflow-hidden rounded-md border text-[11px] font-semibold active:cursor-grabbing ${className} ${picked ? "ring-2 ring-text ring-offset-1 ring-offset-sunken" : ""}`}
      style={{
        left: pct(part.start),
        width: len(part.end - part.start),
        ...(tint ? { background: tint, color: ["#ffffff", "#f59e0b"].includes(tint.toLowerCase()) ? "#111" : "#fff" } : {}),
      }}
    >
      <span onPointerDown={(e) => drag(e, "start")} className="absolute inset-y-0 left-0 z-10 w-2 cursor-ew-resize bg-black/15" />
      <span className="pointer-events-none mx-auto flex min-w-0 items-center gap-1 truncate px-2.5">{children}</span>
      <span onPointerDown={(e) => drag(e, "end")} className="absolute inset-y-0 right-0 z-10 w-2 cursor-ew-resize bg-black/15" />
    </div>
  );
}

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
  const stageRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const followRef = useRef<((t: number) => void) | null>(null);
  const nextId = useRef(1);
  const [duration, setDuration] = useState(savedDuration);
  const [view, setView] = useState<Range>({ start: 0, end: savedDuration });
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [edit, setEdit] = useState<Edit>({ trim: { start: 0, end: savedDuration }, cuts: [], mutes: [], overlays: [], cover: null });
  const [history, setHistory] = useState<Edit[]>([]);
  const [picked, setPicked] = useState<Picked>(null);
  const [tool, setTool] = useState<OverlayType | null>(null);
  const [color, setColor] = useState(OVERLAY_COLORS[0]);
  const [notice, setNotice] = useState<string | null>(null);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [posterBroken, setPosterBroken] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  const [fullscreen, setFullscreen] = useState(false);
  // Where the picture sits on the stage, in CSS pixels.
  const [frame, setFrame] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const soundRows = useMemo(() => (stems ? stems.tracks : ["mixed"]), [stems]);
  const [sound, setSound] = useState<Peaks[]>(() => soundRows.map((name) => ({ name, peaks: QUIET })));

  // ---- Sound levels for the rows --------------------------------------------------------------
  // Editing never waits for these: the rows start as a flat line, and take their shape once the
  // video itself is there.
  useEffect(() => {
    const controller = new AbortController();
    const video = videoRef.current;
    const pictureThere = new Promise<void>((resolve) => {
      if (!video || video.readyState >= 2) return resolve();
      video.addEventListener("loadeddata", () => resolve(), { once: true, signal: controller.signal });
      setTimeout(resolve, 4000);
    });
    loadPeaks({
      source: { url: stems ? `${fileBase}/${stems.file}` : src },
      all: Boolean(stems),
      duration: savedDuration,
      // Enough slices to stay sharp when the timeline is zoomed in (100 a second, up to 200,000).
      buckets: Math.round(Math.min(200_000, Math.max(BUCKETS, savedDuration * 100))),
      signal: controller.signal,
      after: pictureThere,
      onUpdate: (rows) => setSound(rows.map((peaks, i) => ({ name: soundRows[i] ?? `Sound ${i + 1}`, peaks }))),
    }).catch((err) => console.warn("Could not read the sound levels", err));
    return () => controller.abort();
  }, [stems, fileBase, src, savedDuration, soundRows]);

  const keep = useMemo(() => keptRanges(edit.trim, edit.cuts), [edit.trim, edit.cuts]);
  const newLength = keep.reduce((sum, r) => sum + r.end - r.start, 0);
  const videoChanged = !(keep.length === 1 && keep[0].start <= 0.05 && keep[0].end >= duration - 0.05);
  const changed = videoChanged || edit.mutes.length > 0 || edit.overlays.length > 0 || edit.cover !== null;
  const saving = phase.kind === "saving";
  const trackMutes = edit.mutes.some((m) => m.track !== "all");
  const pickedOverlay = picked?.kind === "overlay" ? (edit.overlays.find((o) => o.id === picked.id) ?? null) : null;

  /** A change that Undo can take back. */
  const change = useCallback((next: (e: Edit) => Edit) => {
    setEdit((current) => {
      setHistory((h) => [...h.slice(-80), current]);
      return next(current);
    });
  }, []);
  /** Live changes while dragging: one Undo step for the whole drag (see `commit`). */
  const dragStart = useRef<Edit | null>(null);
  const live = useCallback((next: (e: Edit) => Edit) => {
    setEdit((current) => {
      dragStart.current ??= current;
      return next(current);
    });
  }, []);
  const commit = useCallback(() => {
    const before = dragStart.current;
    dragStart.current = null;
    if (before) setHistory((h) => [...h.slice(-80), before]);
  }, []);
  const undo = useCallback(() => {
    setHistory((h) => {
      const last = h.at(-1);
      if (last) setEdit(last);
      return h.slice(0, -1);
    });
    setPicked(null);
  }, []);

  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((n) => (n === text ? null : n)), 3000);
  };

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

  // The picture's place on the stage: as big as fits, keeping its shape.
  const layout = useCallback(() => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!stage || !video) return;
    const pad = window.innerWidth < 640 ? 12 : 20;
    const cw = stage.clientWidth - pad * 2;
    const ch = stage.clientHeight - pad * 2;
    const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
    const w = Math.max(1, Math.min(cw, ch * ratio));
    const h = w / ratio;
    setFrame({ x: (stage.clientWidth - w) / 2, y: (stage.clientHeight - h) / 2, w, h });
  }, []);
  useLayoutEffect(() => {
    layout();
    const observer = new ResizeObserver(layout);
    if (stageRef.current) observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [layout]);

  // Removed parts are skipped while playing, and fully muted parts are silent, so the preview is
  // what the saved video will be. (Muting only the voice or the tab sound shows once saved.)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let raf = 0;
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
      if (!video.paused) followRef.current?.(video.currentTime);
      const silent = edit.mutes.some((m) => m.track === "all" && t >= m.start && t < m.end);
      if (video.muted !== silent) video.muted = silent;
      setTime(video.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [keep, edit.mutes]);

  // Annotations drawn over the picture (blurs are CSS, below).
  const measure = useCallback(
    (text: string, size: number) => {
      if (!frame || typeof document === "undefined") return size * 0.6 * text.length;
      measurer ??= document.createElement("canvas").getContext("2d");
      if (!measurer) return size * 0.6 * text.length;
      measurer.font = `700 ${size * frame.h}px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif`;
      return measurer.measureText(text).width / frame.w;
    },
    [frame],
  );
  const shown = useMemo(() => {
    const on = activeAt(edit.overlays, time);
    // The one being changed shows even outside its time, so it can be seen and moved.
    if (pickedOverlay && !on.includes(pickedOverlay)) on.push(pickedOverlay);
    return on;
  }, [edit.overlays, time, pickedOverlay]);
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !frame) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(frame.w * dpr);
    canvas.height = Math.round(frame.h * dpr);
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const o of shown) {
      ctx.globalAlpha = t0(o, time) ? 1 : 0.45;
      drawOverlay(ctx, o, canvas.width, canvas.height);
    }
  }, [shown, frame, time]);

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
      const t = video.currentTime;
      if (!keep.some((r) => t >= r.start && t < r.end - 0.05)) video.currentTime = (keep.find((r) => r.start > t) ?? keep[0])?.start ?? 0;
      void video.play();
    } else video.pause();
  }, [keep]);

  // ---- Adding parts ---------------------------------------------------------------------------
  const addCut = useCallback(() => {
    const e = edit;
    const range = partAt(time, e.trim.start, e.trim.end);
    if (!range) return flash("There's no room for a cut here.");
    if (keptRanges(e.trim, [...e.cuts, range]).length === 0) return flash("Keep at least part of the video.");
    const part = { id: nextId.current++, ...range };
    change((x) => ({ ...x, cuts: [...x.cuts, part] }));
    setPicked({ kind: "cut", id: part.id });
  }, [time, change, edit]);

  const addMute = useCallback(
    (track: string) => {
      const range = partAt(time, 0, duration);
      if (!range) return;
      const part = { id: nextId.current++, ...range, track };
      change((x) => ({ ...x, mutes: [...x.mutes, part] }));
      setPicked({ kind: "mute", id: part.id });
    },
    [time, duration, change],
  );

  const removePicked = useCallback(() => {
    if (!picked) return;
    const key = picked.kind === "cut" ? "cuts" : picked.kind === "mute" ? "mutes" : "overlays";
    change((x) => ({ ...x, [key]: (x[key] as Part[]).filter((p) => p.id !== picked.id) }));
    setPicked(null);
  }, [picked, change]);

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

  // ---- Drawing on the picture -----------------------------------------------------------------
  const toFrame = (e: { clientX: number; clientY: number }) => {
    const stage = stageRef.current!.getBoundingClientRect();
    return { x: (e.clientX - stage.left - frame!.x) / frame!.w, y: (e.clientY - stage.top - frame!.y) / frame!.h };
  };

  function onPictureDown(e: React.PointerEvent) {
    if (e.button !== 0 || !frame || saving) return;
    const el = e.currentTarget as HTMLElement;
    const p = toFrame(e);

    if (tool) {
      // Drawing a new overlay; it shows from the playhead for NEW_PART seconds.
      el.setPointerCapture(e.pointerId);
      videoRef.current?.pause();
      const range = partAt(time, 0, duration) ?? { start: 0, end: duration };
      const base = { id: nextId.current++, ...range };
      let overlay: Overlay =
        tool === "arrow"
          ? { ...base, type: "arrow", x1: p.x, y1: p.y, x2: p.x, y2: p.y, color }
          : tool === "text"
            ? { ...base, type: "text", x: p.x, y: p.y, text: "Text", color, size: 0.06 }
            : tool === "blur"
              ? { ...base, type: "blur", rect: { x: p.x, y: p.y, w: 0, h: 0 } }
              : tool === "highlight"
                ? { ...base, type: "highlight", rect: { x: p.x, y: p.y, w: 0, h: 0 } }
                : { ...base, type: "box", rect: { x: p.x, y: p.y, w: 0, h: 0 }, color };
      live((x) => ({ ...x, overlays: [...x.overlays, overlay] }));
      setPicked({ kind: "overlay", id: overlay.id });
      const move = (ev: PointerEvent) => {
        const q = toFrame(ev);
        if (overlay.type === "arrow") overlay = { ...overlay, x2: q.x, y2: q.y };
        else if (overlay.type !== "text") overlay = { ...overlay, rect: { ...overlay.rect, w: q.x - p.x, h: q.y - p.y } };
        const next = overlay;
        live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === next.id ? next : o)) }));
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        // A click without a drag: a sensible default size.
        const fix = (o: Overlay): Overlay => {
          if (o.type === "arrow" && Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 0.02) return { ...o, x1: o.x1 - 0.12, y1: o.y1 + 0.1 };
          if ((o.type === "blur" || o.type === "box" || o.type === "highlight") && (Math.abs(o.rect.w) < 0.02 || Math.abs(o.rect.h) < 0.02))
            return { ...o, rect: { x: o.rect.x - 0.1, y: o.rect.y - 0.05, w: 0.2, h: 0.1 } };
          if (o.type === "blur" || o.type === "box" || o.type === "highlight") {
            const b = boundsOf(o);
            return { ...o, rect: b };
          }
          return o;
        };
        const id = overlay.id;
        live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === id ? fix(o) : o)) }));
        commit();
        setTool(null);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      return;
    }

    // Picking an overlay that shows now (the top one first), and moving it.
    const slack = 10 / frame.h;
    const hit = [...shown].reverse().find((o) => hits(o, p.x, p.y, slack, measure));
    if (!hit) {
      setPicked(null);
      toggle();
      return;
    }
    setPicked({ kind: "overlay", id: hit.id });
    el.setPointerCapture(e.pointerId);
    const original = hit;
    const move = (ev: PointerEvent) => {
      const q = toFrame(ev);
      const next = moved(original, q.x - p.x, q.y - p.y);
      live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === next.id ? next : o)) }));
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      commit();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  /** Dragging a handle of the picked overlay: a corner of a rectangle, or an end of an arrow. */
  function onHandleDown(e: React.PointerEvent, handle: string) {
    e.stopPropagation();
    if (!pickedOverlay || !frame) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const original = pickedOverlay;
    const move = (ev: PointerEvent) => {
      const q = toFrame(ev);
      let next: Overlay = original;
      if (original.type === "arrow") next = handle === "a" ? { ...original, x1: q.x, y1: q.y } : { ...original, x2: q.x, y2: q.y };
      else if (original.type === "text") {
        const b = boundsOf(original, measure);
        next = { ...original, size: Math.max(0.02, Math.min(0.3, (original.size * (q.y - original.y)) / Math.max(0.01, b.h))) };
      } else {
        const r = boundsOf(original);
        const left = handle.includes("l") ? q.x : r.x;
        const right = handle.includes("r") ? q.x : r.x + r.w;
        const top = handle.includes("t") ? q.y : r.y;
        const bottom = handle.includes("b") ? q.y : r.y + r.h;
        const rect: Rect = { x: Math.min(left, right), y: Math.min(top, bottom), w: Math.abs(right - left), h: Math.abs(bottom - top) };
        next = { ...original, rect };
      }
      live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === next.id ? next : o)) }));
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      commit();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  const updateOverlay = (patch: Partial<Overlay>) => {
    if (!pickedOverlay) return;
    change((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === pickedOverlay.id ? ({ ...o, ...patch } as Overlay) : o)) }));
  };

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

  // Keyboard: Space plays, arrows step, Delete removes what's picked, Cmd/Ctrl+Z undoes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase.kind !== "editing") return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable], [role=dialog], [role=menu]")) return;
      const video = videoRef.current;
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const step = e.shiftKey ? 5 : e.altKey ? 1 / 30 : 1;
        seek((video?.currentTime ?? 0) + (e.key === "ArrowLeft" ? -step : step));
      } else if ((e.key === "Delete" || e.key === "Backspace") && picked) {
        e.preventDefault();
        removePicked();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (e.key === "Escape") {
        setPicked(null);
        setTool(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase.kind, toggle, seek, picked, removePicked, undo]);

  // Leaving with unsaved changes, or while saving, asks first.
  useEffect(() => {
    if (!saving && !(changed && phase.kind !== "done")) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving, changed, phase.kind]);

  // ---- The timeline ---------------------------------------------------------------------------
  // Zoom: the timeline shows `view` (a window of the video, in seconds); the bar under it scrolls
  // and stretches that window, like Premiere's.
  const span = view.end - view.start;
  const at = useCallback(
    (clientX: number) => {
      const rect = trackRef.current!.getBoundingClientRect();
      return Math.max(0, Math.min(duration, view.start + ((clientX - rect.left) / rect.width) * (view.end - view.start)));
    },
    [duration, view],
  );
  const pct = (t: number) => `${((t - view.start) / span) * 100}%`;
  const len = (t: number) => `${(t / span) * 100}%`;
  const minSpan = Math.min(duration, Math.max(1, duration / 400));
  /** Shows [start, start + length], kept inside the video. */
  const setWindow = useCallback(
    (start: number, length: number) => {
      const l = Math.max(Math.min(duration, Math.max(1, duration / 400)), Math.min(duration, length));
      const s0 = Math.max(0, Math.min(duration - l, start));
      setView({ start: s0, end: s0 + l });
    },
    [duration],
  );
  /** Zooms by `factor` (below 1 zooms in) around the moment `around`. */
  const zoom = useCallback(
    (factor: number, around: number) => {
      const length = (view.end - view.start) * factor;
      const share = (around - view.start) / (view.end - view.start);
      setWindow(around - share * length, length);
    },
    [view, setWindow],
  );
  // Ctrl/Cmd + wheel (or a trackpad pinch) zooms where the pointer is; a sideways wheel or
  // Shift + wheel scrolls.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoom(Math.exp(e.deltaY * 0.01), at(e.clientX));
      } else if (span < duration && (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey)) {
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        setWindow(view.start + (delta / el.clientWidth) * span, span);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoom, at, span, duration, view.start, setWindow]);
  // While playing, the timeline follows the playhead (called from the playback loop).
  useEffect(() => {
    followRef.current = (t: number) => {
      if (span >= duration) return;
      if (t > view.end - span * 0.02 || t < view.start) setWindow(t - span * 0.1, span);
    };
  }, [span, duration, view, setWindow]);

  /** The bar under the timeline: drag it to scroll, drag its ends to zoom, click beside it to jump. */
  function onScrollerDown(e: React.PointerEvent, mode: "start" | "end" | "move" | "track") {
    e.stopPropagation();
    if (e.button !== 0) return;
    const el = e.currentTarget as HTMLElement;
    const bar = scrollerRef.current!.getBoundingClientRect();
    const toTime = (x: number) => ((x - bar.left) / bar.width) * duration;
    const begin = view;
    const grab = toTime(e.clientX);
    if (mode === "track") {
      setWindow(grab - span / 2, span);
      return;
    }
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const t = Math.max(0, Math.min(duration, toTime(ev.clientX)));
      if (mode === "move") setWindow(begin.start + (t - grab), begin.end - begin.start);
      else if (mode === "start") setView({ start: Math.max(0, Math.min(t, begin.end - minSpan)), end: begin.end });
      else setView({ start: begin.start, end: Math.min(duration, Math.max(t, begin.start + minSpan)) });
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  /** Pressing and moving on the timeline moves the playhead (scrubbing). */
  function onTrackDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    setPicked(null);
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    seek(at(e.clientX));
    const move = (ev: PointerEvent) => seek(at(ev.clientX));
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  function onTrimDown(e: React.PointerEvent, side: "start" | "end") {
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const t = at(ev.clientX);
      live((cur) => ({
        ...cur,
        trim: side === "start" ? { start: Math.min(t, cur.trim.end - MIN_PART * 2), end: cur.trim.end } : { start: cur.trim.start, end: Math.max(t, cur.trim.start + MIN_PART * 2) },
      }));
      seek(t);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      commit();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  /** Live change of a part's time; a cut that would remove everything is refused. */
  const movePart = (kind: "cuts" | "mutes" | "overlays", id: number, range: Range) =>
    live((x) => {
      const list = (x[kind] as Part[]).map((p) => (p.id === id ? { ...p, ...range } : p));
      if (kind === "cuts" && keptRanges(x.trim, list).length === 0) return x;
      return { ...x, [kind]: list };
    });

  const ticks = useMemo(() => {
    const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((s) => span / s <= 12) ?? 1200;
    const out: number[] = [];
    for (let t = Math.ceil(view.start / step) * step; t <= view.end + 0.001; t += step) out.push(Math.round(t * 1000) / 1000);
    return out;
  }, [span, view.start, view.end]);
  const overlayLanes = useMemo(() => lanes(edit.overlays), [edit.overlays]);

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
      let shownProgress = 0;
      const url = await saveEdit({
        mode,
        grant: data as EditGrant,
        src,
        fileBase,
        meta,
        keep,
        mutes: edit.mutes,
        overlays: edit.overlays.map((o) => (o.type === "text" ? { ...o, text: o.text.trim() || " " } : o)),
        duration,
        thumbAt: edit.cover,
        stems,
        signal: controller.signal,
        report: (step, progress) => {
          shownProgress = Math.max(shownProgress, progress);
          setPhase({ kind: "saving", mode, step, progress: shownProgress });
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
    ...(edit.trim.end < duration - 0.01 ? [{ start: edit.trim.end, end: duration }] : []),
    ...edit.cuts,
  ];
  const pickedPart = picked && picked.kind !== "overlay" ? ((picked.kind === "cut" ? edit.cuts : edit.mutes) as Part[]).find((p) => p.id === picked.id) : null;

  // Handles of the picked overlay, in CSS pixels on the stage.
  const handles: { key: string; x: number; y: number; cursor: string }[] = [];
  let outline: { x: number; y: number; w: number; h: number } | null = null;
  if (pickedOverlay && frame) {
    const px = (fx: number, fy: number) => ({ x: frame.x + fx * frame.w, y: frame.y + fy * frame.h });
    if (pickedOverlay.type === "arrow") {
      handles.push({ key: "a", ...px(pickedOverlay.x1, pickedOverlay.y1), cursor: "move" }, { key: "b", ...px(pickedOverlay.x2, pickedOverlay.y2), cursor: "move" });
    } else {
      const b = boundsOf(pickedOverlay, measure);
      const tl = px(b.x, b.y);
      outline = { x: tl.x, y: tl.y, w: b.w * frame.w, h: b.h * frame.h };
      if (pickedOverlay.type === "text") handles.push({ key: "size", ...px(b.x + b.w, b.y + b.h), cursor: "nwse-resize" });
      else
        handles.push(
          { key: "tl", ...px(b.x, b.y), cursor: "nwse-resize" },
          { key: "tr", ...px(b.x + b.w, b.y), cursor: "nesw-resize" },
          { key: "bl", ...px(b.x, b.y + b.h), cursor: "nesw-resize" },
          { key: "br", ...px(b.x + b.w, b.y + b.h), cursor: "nwse-resize" },
        );
    }
  }

  const toolButtons = (shape: "row" | "grid") =>
    (["blur", "arrow", "box", "highlight", "text"] as const).map((t) => (
      <button
        key={t}
        type="button"
        onClick={() => setTool((cur) => (cur === t ? null : t))}
        aria-pressed={tool === t}
        title={t === "text" ? "Click on the video" : "Drag on the video"}
        className={`${shape === "grid" ? "flex h-14 flex-col justify-center gap-1 text-xs" : "inline-flex h-8 gap-1.5 px-2.5 text-sm"} items-center rounded-lg font-semibold transition-colors ${
          tool === t ? "bg-text text-canvas" : shape === "grid" ? "border border-line text-text hover:bg-sunken" : "text-muted hover:bg-sunken hover:text-text"
        }`}
      >
        {icons[t]}
        {OVERLAY_LABELS[t]}
      </button>
    ));
  const colourButtons = OVERLAY_COLORS.map((c) => (
    <button
      key={c}
      type="button"
      aria-label={`Colour ${c}`}
      onClick={() => {
        setColor(c);
        if (pickedOverlay && pickedOverlay.type !== "blur" && pickedOverlay.type !== "highlight") updateOverlay({ color: c } as Partial<Overlay>);
      }}
      className={`size-5 rounded-full border-2 border-surface ${color === c ? "ring-2 ring-text" : "ring-1 ring-line"}`}
      style={{ background: c }}
    />
  ));

  const blurs = frame ? shown.filter((o): o is Extract<Overlay, { type: "blur" }> => o.type === "blur") : [];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas text-text">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-3">
        <Link href="/dashboard" className="grid size-9 shrink-0 place-items-center rounded-control text-muted hover:bg-sunken hover:text-text" aria-label="Back to library">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <span className="shrink-0 rounded-full bg-sunken px-2.5 py-1 text-xs font-semibold text-text ring-1 ring-line">Edit</span>
        <p className="min-w-0 flex-1 truncate px-2 text-[15px] font-semibold">{title}</p>
        <ThemeToggle />
        <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} title={fullscreen ? "Exit full screen" : "Full screen"} className={buttonClass("ghost", "sm", "w-9 px-0")}>
          {fullscreen ? icons.shrink : icons.expand}
        </button>
        <button type="button" disabled={!changed || saving} onClick={() => (locked ? openUpgrade("editor") : setPhase({ kind: "choose" }))} className={buttonClass("primary", "sm", "disabled:opacity-40")}>
          Save
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        {(
        <aside className="hidden w-[288px] shrink-0 flex-col overflow-y-auto border-r border-line lg:flex">
          <h2 className="px-5 pb-1 pt-5 text-[17px] font-semibold" style={{ fontFamily: "inherit", letterSpacing: "-0.01em" }}>
            Edit
          </h2>

          <section className="space-y-3.5 px-5 pb-5 pt-2">
            <h3 className="text-[13px] font-semibold text-muted" style={{ fontFamily: "inherit", letterSpacing: "normal" }}>Add</h3>
            <div className="grid grid-cols-3 gap-1.5">{toolButtons("grid")}</div>
            <div className="flex flex-wrap gap-2">{colourButtons}</div>
          </section>

          {(pickedOverlay || pickedPart) && (
            <section className="space-y-3 border-t border-line px-5 py-5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">
                  {pickedOverlay
                    ? OVERLAY_LABELS[pickedOverlay.type]
                    : picked?.kind === "cut"
                      ? "Cut"
                      : (MUTE_LABELS[(pickedPart as MutePart).track] ?? "Mute")}
                </p>
                <p className="font-mono text-xs tabular-nums text-muted">
                  {clock((pickedOverlay ?? pickedPart)!.start)} – {clock((pickedOverlay ?? pickedPart)!.end)}
                </p>
              </div>
              {pickedOverlay?.type === "text" && (
                <>
                  <textarea
                    value={pickedOverlay.text}
                    autoFocus
                    rows={2}
                    onChange={(e) => {
                      const text = e.target.value;
                      live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === pickedOverlay.id ? ({ ...o, text } as Overlay) : o)) }));
                    }}
                    onBlur={commit}
                    aria-label="Text"
                    className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-text"
                  />
                  <input
                    type="range"
                    min={0.02}
                    max={0.2}
                    step={0.005}
                    value={pickedOverlay.size}
                    aria-label="Text size"
                    onChange={(e) => {
                      const size = Number(e.target.value);
                      live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === pickedOverlay.id ? ({ ...o, size } as Overlay) : o)) }));
                    }}
                    onPointerUp={commit}
                    className="w-full accent-[var(--text)]"
                  />
                </>
              )}
              <button type="button" onClick={removePicked} className={buttonClass("secondary", "sm", "w-full text-[#dc2626]")}>
                {pickedOverlay ? "Delete" : picked?.kind === "cut" ? "Put back" : "Unmute"}
              </button>
            </section>
          )}

          <section className="mt-auto space-y-4 border-t border-line px-5 py-5">
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold text-muted">Length</p>
              <p className="font-mono text-sm tabular-nums">
                {videoChanged && <span className="mr-1.5 text-muted line-through">{clock(duration, false)}</span>}
                {clock(newLength, false)}
              </p>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold text-muted">Cover</p>
              <div className="aspect-video w-full overflow-hidden rounded-lg bg-sunken">
                {(coverImage || !posterBroken) && (
                  // eslint-disable-next-line @next/next/no-img-element -- a frame from the video, or its saved cover
                  <img src={coverImage ?? poster} alt="" className="size-full object-cover"
                    onError={() => setPosterBroken(true)}
                    ref={(el) => {
                      // A failed load can happen before the page is interactive.
                      if (el && !coverImage && el.complete && !el.naturalWidth) setPosterBroken(true);
                    }}
                  />
                )}
              </div>
              <button type="button" onClick={setCover} disabled={saving} className={buttonClass("secondary", "sm", "mt-2 w-full disabled:opacity-40")}>
                Use this frame
              </button>
            </div>
            {trackMutes && <p className="text-xs text-muted">Muted voice or tab sound plays once saved.</p>}
            {locked && (
              <button type="button" onClick={() => openUpgrade("editor")} className={buttonClass("secondary", "sm", "w-full")}>
                Saving is on the paid plan
              </button>
            )}
          </section>
        </aside>
      )}
        <div className="flex min-w-0 flex-1 flex-col bg-sunken/60">
          {/* Tools above the video on small screens; in the side panel on large ones */}
          <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-line bg-surface px-3 py-2 lg:hidden">
            {toolButtons("row")}
            <span className="mx-2 h-5 w-px bg-line" />
            {colourButtons}
          </div>

          <div className="flex min-h-0 flex-1 flex-col items-center p-4 sm:p-6">
          {/* The picture, as big as the space allows */}
          <div ref={stageRef} className="relative min-h-[180px] w-full flex-1 overflow-hidden">
            <video
              ref={videoRef}
              poster={poster}
              crossOrigin="anonymous"
              playsInline
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedMetadata={(e) => {
                layout();
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0 && Math.abs(d - duration) > 0.2) {
                  setDuration(d);
                  setView({ start: 0, end: d });
                  setEdit((cur) => (cur.trim.end >= duration - 0.05 ? { ...cur, trim: { ...cur.trim, end: d } } : cur));
                }
              }}
              className="absolute rounded-[10px] bg-black object-contain shadow-[0_1px_2px_rgba(0,0,0,.06),0_12px_32px_-12px_rgba(0,0,0,.25)]"
              style={frame ? { left: frame.x, top: frame.y, width: frame.w, height: frame.h } : { inset: 0, width: "100%", height: "100%" }}
            />
            {blurs.map((o) => {
              const r = pixels(o.rect, frame!.w, frame!.h);
              return (
                <div
                  key={o.id}
                  className="pointer-events-none absolute backdrop-blur-xl"
                  style={{ left: frame!.x + r.x, top: frame!.y + r.y, width: r.w, height: r.h, opacity: t0(o, time) ? 1 : 0.6, background: "rgba(127,127,127,.15)" }}
                />
              );
            })}
            {frame && (
              <canvas ref={previewRef} className="pointer-events-none absolute" style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }} aria-hidden />
            )}
            {frame && (
              <div
                onPointerDown={onPictureDown}
                data-testid="picture"
                className={`absolute touch-none ${tool ? "cursor-crosshair" : "cursor-pointer"}`}
                style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }}
              />
            )}
            {outline && <div className="pointer-events-none absolute rounded-sm border border-dashed border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,.5)]" style={{ left: outline.x - 3, top: outline.y - 3, width: outline.w + 6, height: outline.h + 6 }} />}
            {handles.map((h) => (
              <span
                key={h.key}
                onPointerDown={(e) => onHandleDown(e, h.key)}
                className="absolute z-10 size-3 -translate-1/2 rounded-full border-2 border-white bg-text shadow"
                style={{ left: h.x, top: h.y, cursor: h.cursor }}
              />
            ))}
            {tool && !notice && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
                {tool === "text" ? "Click to add text" : "Drag to draw"}
              </div>
            )}
            {notice && <div className="absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-text px-4 py-1.5 text-sm font-semibold text-canvas shadow">{notice}</div>}
          </div>

          {/* Play */}
          <div className="mt-3 flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface py-1 pl-1 pr-2 shadow-sm">
            <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="grid size-10 place-items-center rounded-full bg-text text-canvas hover:bg-text/85">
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
            <span className="ml-2 mr-2 font-mono text-[13px] tabular-nums">
              {clock(time)} <span className="text-muted">/ {clock(duration)}</span>
            </span>
          </div>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <section className="shrink-0 border-t border-line bg-surface" aria-label="Timeline">
          <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-2">
            <button type="button" onClick={addCut} disabled={saving} className={buttonClass("secondary", "sm", "disabled:opacity-40")}>
              {icons.cut}
              Cut
            </button>
            {stems ? (
              <DropdownMenu>
                <DropdownMenuTrigger disabled={saving} className={buttonClass("secondary", "sm", "disabled:opacity-40")}>
                  {icons.mute}
                  Mute
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {["all", ...stems.tracks].map((track) => (
                    <DropdownMenuItem key={track} onClick={() => addMute(track)}>
                      {MUTE_LABELS[track] ?? `Mute ${track}`}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button type="button" onClick={() => addMute("all")} disabled={saving} className={buttonClass("secondary", "sm", "disabled:opacity-40")}>
                {icons.mute}
                Mute
              </button>
            )}
            <button type="button" onClick={setCover} disabled={saving} className={buttonClass("secondary", "sm", "disabled:opacity-40 lg:hidden")}>
              Use frame as cover
            </button>
            <span className="mx-1.5 h-5 w-px bg-line" />
            <button type="button" onClick={undo} disabled={!history.length || saving} aria-label="Undo" title="Undo" className="grid size-9 place-items-center rounded-control text-muted hover:bg-sunken hover:text-text disabled:opacity-30">
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M9 14L4 9l5-5" />
                <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
              </svg>
            </button>
          </div>

          <div className="select-none px-3 pb-3 pt-1">
            <div className="relative h-5 overflow-x-clip text-[11px] text-muted">
              {ticks.map((t) => (
                <span key={t} className="absolute -translate-x-1/2 tabular-nums" style={{ left: pct(t) }}>
                  {span < 20 && t % 1 ? clock(t) : clock(t, false)}
                </span>
              ))}
            </div>
            <div ref={trackRef} onPointerDown={onTrackDown} className="relative cursor-pointer touch-none overflow-x-clip rounded-[10px] bg-canvas ring-1 ring-inset ring-line" data-testid="timeline">
              {/* Video row, with the cuts */}
              <div className="relative h-11" data-row="video">
                {keep.map((r) => (
                  <div key={r.start} className="pointer-events-none absolute inset-y-1.5 rounded-md bg-[#3b82f6]/15 ring-1 ring-inset ring-[#3b82f6]/25" style={{ left: pct(r.start), width: len(r.end - r.start) }} />
                ))}
                <span className="pointer-events-none absolute left-5 top-1/2 z-10 -translate-y-1/2 rounded bg-sunken/80 px-1 text-[11px] font-semibold text-muted">Video</span>
                {edit.cuts.map((c) => (
                  <PartBar
                    key={c.id}
                    part={c}
                    duration={duration}
                    pct={pct}
                    len={len}
                    at={at}
                    picked={picked?.kind === "cut" && picked.id === c.id}
                    label="Cut"
                    className="border-[#dc2626] bg-[#dc2626]/80 text-white"
                    onPick={() => setPicked({ kind: "cut", id: c.id })}
                    onChange={(range) => movePart("cuts", c.id, range)}
                    onDone={commit}
                  >
                    {icons.cut}
                    Cut
                  </PartBar>
                ))}
              </div>
              {/* Hide and annotations */}
              <div className="relative border-t border-line" style={{ height: Math.max(1, overlayLanes.length) * 32 + 4 }} data-row="overlays">
                {!overlayLanes.length && <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[11px] text-muted">Hide and notes show here</span>}
                {overlayLanes.map((lane, i) =>
                  lane.map((o) => (
                    <div key={o.id} className="absolute inset-x-0" style={{ top: 2 + i * 32, height: 32 }}>
                      <PartBar
                        part={o}
                        duration={duration}
                        pct={pct}
                        len={len}
                        at={at}
                        picked={picked?.kind === "overlay" && picked.id === o.id}
                        label={OVERLAY_LABELS[o.type]}
                        className={o.type === "blur" ? "border-line-strong bg-surface text-text" : o.type === "highlight" ? "border-[#eab308] bg-[#fde047] text-black" : "border-black/10 text-white"}
                        tint={o.type === "box" || o.type === "arrow" || o.type === "text" ? o.color : undefined}
                        onPick={() => {
                          setPicked({ kind: "overlay", id: o.id });
                          if (time < o.start || time >= o.end) seek(o.start);
                        }}
                        onChange={(range) => movePart("overlays", o.id, range)}
                        onDone={commit}
                      >
                        {icons[o.type]}
                        {o.type === "text" ? o.text.split("\n")[0] : OVERLAY_LABELS[o.type]}
                      </PartBar>
                    </div>
                  )),
                )}
              </div>
              {/* Sound rows, with mutes */}
              {sound.map((row) => (
                <div key={row.name} className="relative h-11 border-t border-line" data-row={row.name} data-testid={`sound-${row.name}`}>
                  <Waveform peaks={row.peaks} from={view.start / duration} to={view.end / duration} />
                  <span className="pointer-events-none absolute left-5 top-1 z-10 rounded bg-sunken/80 px-1 text-[11px] font-semibold text-muted">
                    {ROW_LABELS[row.name] ?? "Sound"}
                  </span>
                  {edit.mutes
                    .filter((m) => m.track === "all" || m.track === row.name)
                    .map((m) => (
                      <PartBar
                        key={m.id}
                        part={m}
                        duration={duration}
                        pct={pct}
                        len={len}
                        at={at}
                        picked={picked?.kind === "mute" && picked.id === m.id}
                        label={MUTE_LABELS[m.track] ?? "Mute"}
                        className="border-line-strong bg-surface/95 text-muted"
                        onPick={() => setPicked({ kind: "mute", id: m.id })}
                        onChange={(range) => movePart("mutes", m.id, range)}
                        onDone={commit}
                      >
                        {icons.mute}
                        Muted
                      </PartBar>
                    ))}
                </div>
              ))}
              {/* What goes (trimmed ends and cuts), across every row */}
              {removed.map((r, i) => (
                <div
                  key={`x${i}`}
                  className="pointer-events-none absolute inset-y-0 z-10 bg-[repeating-linear-gradient(135deg,rgba(220,38,38,.16)_0_6px,transparent_6px_12px)]"
                  style={{ left: pct(r.start), width: len(r.end - r.start) }}
                />
              ))}
              {edit.cover !== null && (
                <div className="pointer-events-none absolute top-[34px] z-20 size-2.5 -translate-x-1/2 rotate-45 bg-brand" style={{ left: pct(edit.cover) }} title="Cover frame" />
              )}
              {/* Trim handles */}
              {(["start", "end"] as const).map((side) => (
                <div
                  key={side}
                  role="slider"
                  aria-label={side === "start" ? "Start of the video" : "End of the video"}
                  aria-valuenow={Math.round(edit.trim[side] * 10) / 10}
                  data-testid={`trim-${side}`}
                  onPointerDown={(e) => onTrimDown(e, side)}
                  className={`absolute inset-y-0 z-30 grid w-3 cursor-ew-resize place-items-center bg-[#f5b301] ${side === "start" ? "rounded-l-[10px]" : "-translate-x-full rounded-r-[10px]"}`}
                  style={{ left: pct(edit.trim[side]) }}
                >
                  <span className="h-6 w-0.5 rounded bg-black/40" />
                </div>
              ))}
              {/* Playhead */}
              <div className="pointer-events-none absolute -inset-y-2 z-40 w-0.5 -translate-x-1/2 bg-text" style={{ left: pct(time) }}>
                <span className="absolute -top-1.5 left-1/2 size-3.5 -translate-x-1/2 rounded-full border-2 border-surface bg-text" />
              </div>
            </div>
            {/* Zoom: the scroll bar (drag it, or stretch its ends) and buttons */}
            <div className="mt-2.5 flex items-center gap-2">
              <button type="button" onClick={() => zoom(1.5, time)} disabled={span >= duration} aria-label="Zoom out" title="Zoom out" className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-sunken hover:text-text disabled:opacity-30">
                <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
                  <path d="M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
              <div ref={scrollerRef} onPointerDown={(e) => onScrollerDown(e, "track")} onDoubleClick={() => setView({ start: 0, end: duration })} className="relative h-3.5 flex-1 cursor-pointer rounded-full bg-sunken" data-testid="scroller">
                <div
                  onPointerDown={(e) => onScrollerDown(e, "move")}
                  className="absolute inset-y-0 cursor-grab rounded-full bg-line-strong active:cursor-grabbing"
                  style={{ left: `${(view.start / duration) * 100}%`, width: `${(span / duration) * 100}%`, minWidth: 28 }}
                  title="Drag to scroll. Drag the ends to zoom. Double-click to see all."
                >
                  <span onPointerDown={(e) => onScrollerDown(e, "start")} className="absolute inset-y-0 left-0 w-3 cursor-ew-resize rounded-l-full bg-text/40" data-testid="scroller-start" />
                  <span onPointerDown={(e) => onScrollerDown(e, "end")} className="absolute inset-y-0 right-0 w-3 cursor-ew-resize rounded-r-full bg-text/40" data-testid="scroller-end" />
                </div>
              </div>
              <button type="button" onClick={() => zoom(1 / 1.5, time)} disabled={span <= minSpan + 0.001} aria-label="Zoom in" title="Zoom in (Ctrl or ⌘ + scroll)" className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-sunken hover:text-text disabled:opacity-30">
                <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
                  <path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
      </section>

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

let measurer: CanvasRenderingContext2D | null = null;

/** Whether an overlay shows at `t` (the picked one is also drawn outside its time, faded). */
function t0(o: Part, t: number) {
  return t >= o.start && t < o.end;
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { openUpgrade } from "@/components/upgrade";
import {
  EditorBar,
  Group,
  Panel,
  PartRow,
  Parts,
  PlayheadDot,
  Rail,
  Segmented,
  Slider,
  Swatches,
  Transport,
  UndoRedo,
  hint,
  playheadLine,
  scroller,
  timelineBar,
  track,
  trackName,
  tracks,
  trimHandle,
} from "@/components/app/editor";
import { Icon, type IconName } from "@/components/app/icon";
import { Meter, btn, iconBtn, input, radio } from "@/components/app/ui";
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

const ROW_LABELS: Record<string, string> = { mixed: "Sound", voice: "Voice", sound: "Tab sound" };
const MUTE_LABELS: Record<string, string> = { all: "Mute everything", voice: "Mute voice", sound: "Mute tab sound" };
const MUTED_LABELS: Record<string, string> = { all: "Everything", voice: "Voice", sound: "Tab sound" };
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
  reading: "Reading your video",
  encoding: "Making your video",
  uploading: "Uploading to your Cloudflare",
  finishing: "Almost done",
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

/** The tools down the left side. */
type Tool = "cut" | "hide" | "notes" | "sound" | "cover";
const TOOLS: { key: Tool; label: string; icon: IconName }[] = [
  { key: "cut", label: "Cut", icon: "scissors" },
  { key: "hide", label: "Hide", icon: "droplet" },
  { key: "notes", label: "Notes", icon: "pen-line" },
  { key: "sound", label: "Sound", icon: "volume-2" },
  { key: "cover", label: "Cover", icon: "image" },
];
const overlayIcons: Record<OverlayType, IconName> = { blur: "droplet", arrow: "move-up-right", box: "square", highlight: "highlighter", text: "type" };
/** Notes that show at the same time sit under each other, this far apart. */
const LANE = 40;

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
/** The ends of a part: drag them to make it longer or shorter. */
const grip = "absolute inset-y-0 z-10 grid w-2 cursor-ew-resize place-items-center before:h-3.5 before:w-0.5 before:rounded-full before:bg-current before:opacity-35";

export function PartBar({
  part,
  duration,
  at,
  pct,
  len,
  picked,
  look = "part",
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
  /** "gone": what's here isn't in the finished video (a cut, a mute). */
  look?: "part" | "gone";
  /** A note's own color, as a small square before its name. */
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
      className={`absolute inset-y-0 z-20 flex cursor-grab items-center overflow-hidden rounded-control border text-xs font-medium active:cursor-grabbing ${
        picked ? "z-25 border-text bg-text text-canvas" : look === "gone" ? "border-dashed border-control bg-ground/70 text-muted" : "border-line-strong bg-sunken text-text"
      }`}
      style={{ left: pct(part.start), width: len(part.end - part.start) }}
    >
      <span onPointerDown={(e) => drag(e, "start")} className={`${grip} left-0`} />
      <span className="pointer-events-none flex min-w-0 items-center gap-1.5 truncate px-3">
        {tint && <i className="size-2.5 shrink-0 rounded-[3px] ring-1 ring-inset ring-current/25" style={{ background: tint }} />}
        {children}
      </span>
      <span onPointerDown={(e) => drag(e, "end")} className={`${grip} right-0`} />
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
  const [panel, setPanel] = useState<Tool>("cut");
  const [saveAs, setSaveAs] = useState<"new" | "replace">("new");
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
    pick({ kind: "overlay", id: hit.id });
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
  const lanesHeight = Math.max(1, overlayLanes.length) * LANE - (LANE - 36);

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

  const noteKinds = ["arrow", "box", "highlight", "text"] as const;
  const toolHint: Record<OverlayType, string> = {
    blur: "Drag on the video, over what nobody should see.",
    arrow: "Drag on the video to draw an arrow.",
    box: "Drag on the video to draw a box.",
    highlight: "Drag on the video to highlight something.",
    text: "Press the video where the text should go.",
  };
  // Opening Hide or Notes gets you ready to draw; anything else puts the pen away.
  const choose = (next: Tool) => {
    setPanel(next);
    setTool(next === "hide" ? "blur" : next === "notes" ? "arrow" : null);
  };
  /** Picked on the timeline or the picture: its settings open. */
  const pick = (next: Picked) => {
    setPicked(next);
    if (!next) return;
    if (next.kind === "cut") setPanel("cut");
    else if (next.kind === "mute") setPanel("sound");
    else setPanel(edit.overlays.find((o) => o.id === next.id)?.type === "blur" ? "hide" : "notes");
  };
  const remove = (kind: "cuts" | "mutes" | "overlays", partId: number) => {
    change((x) => ({ ...x, [kind]: (x[kind] as Part[]).filter((p) => p.id !== partId) }));
    setPicked(null);
  };
  const pickColor = (c: string) => {
    setColor(c);
    if (pickedOverlay && pickedOverlay.type !== "blur" && pickedOverlay.type !== "highlight") updateOverlay({ color: c } as Partial<Overlay>);
  };
  const swatches = <Swatches label="Color" colors={OVERLAY_COLORS} value={color} onChange={pickColor} custom={false} />;
  const times = (p: Part) => `${clock(p.start)} to ${clock(p.end)}`;
  const byTime = <T extends Part>(list: T[]) => [...list].sort((a, b) => a.start - b.start);
  /** The hidden places, or the notes, in the order they show. */
  const overlayList = (hidden: boolean) => {
    const list = byTime(edit.overlays).filter((o) => (o.type === "blur") === hidden);
    if (!list.length) return null;
    return (
      <Group title="On the video">
        <Parts>
          {list.map((o) => (
            <PartRow
              key={o.id}
              at={times(o)}
              icon={overlayIcons[o.type]}
              picked={pickedOverlay?.id === o.id}
              onPick={() => {
                pick({ kind: "overlay", id: o.id });
                seek(o.start);
              }}
              onDelete={() => remove("overlays", o.id)}
            >
              {o.type === "text" ? o.text.split("\n")[0] || "Text" : o.type === "blur" ? "Hidden" : OVERLAY_LABELS[o.type]}
            </PartRow>
          ))}
        </Parts>
      </Group>
    );
  };
  const lockedNote = locked && (
    <p className={`${hint} mt-auto border-t border-line pt-4`}>
      Saving an edit is on the paid plans.{" "}
      <button type="button" onClick={() => openUpgrade("editor")} className="cursor-pointer font-medium text-text underline decoration-line-strong underline-offset-4 hover:decoration-current">
        See them
      </button>
    </p>
  );
  const panelClass = "hidden lg:flex";
  const zoomedIn = span < duration - 0.001;

  const blurs = frame ? shown.filter((o): o is Extract<Overlay, { type: "blur" }> => o.type === "blur") : [];

  return (
    <div data-ui="app" data-lights="off" className="flex h-dvh flex-col overflow-hidden bg-ground text-text">
      <EditorBar back="/dashboard" note="Your original stays until you save" title={<h1 className="min-w-0 truncate px-1 text-sm font-semibold">{title}</h1>}>
        <UndoRedo undo={undo} canUndo={Boolean(history.length) && !saving} />
        <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Leave full screen" : "Full screen"} title={fullscreen ? "Leave full screen" : "Full screen"} className={iconBtn("md", "max-sm:hidden!")}>
          <Icon name={fullscreen ? "minimize" : "maximize"} size={18} />
        </button>
        <button type="button" disabled={!changed || saving} onClick={() => (locked ? openUpgrade("editor") : setPhase({ kind: "choose" }))} className={btn("primary", "md", "ml-2")}>
          Save
        </button>
      </EditorBar>

      <div className="flex min-h-0 flex-1">
        <Rail items={TOOLS} value={panel} onChange={choose} className={panelClass} />

        {panel === "cut" && (
          <Panel title="Cut" className={panelClass}>
            {edit.cuts.length > 0 && (
              <Parts>
                {byTime(edit.cuts).map((c) => (
                  <PartRow
                    key={c.id}
                    at={`${(c.end - c.start).toFixed(1)}s`}
                    icon="scissors"
                    picked={picked?.kind === "cut" && picked.id === c.id}
                    onPick={() => pick({ kind: "cut", id: c.id })}
                    onDelete={() => remove("cuts", c.id)}
                    deleteLabel="Put it back"
                  >
                    <span className="tabular">{times(c)}</span>
                  </PartRow>
                ))}
              </Parts>
            )}
            <button type="button" onClick={addCut} disabled={saving} className={btn("new")}>
              <Icon name="plus" className="-ml-0.5" />
              <span className="tabular">Add a cut at {clock(time)}</span>
            </button>
            <p className={hint}>Drag a cut’s ends on the timeline to change it. The white handles trim the start and the end.</p>
            <dl className="flex items-center justify-between border-t border-line pt-4">
              <dt className="text-muted">Finished length</dt>
              <dd className="tabular font-medium">
                {videoChanged && <s className="mr-2 font-normal text-muted">{clock(duration, false)}</s>}
                {clock(newLength, false)}
              </dd>
            </dl>
            {lockedNote}
          </Panel>
        )}

        {panel === "hide" && (
          <Panel title="Hide" className={panelClass}>
            <p className={hint}>{toolHint.blur}</p>
            {overlayList(true)}
            {tool !== "blur" && (
              <button type="button" onClick={() => setTool("blur")} className={btn("new")}>
                <Icon name="plus" className="-ml-0.5" />
                Hide something else
              </button>
            )}
            {lockedNote}
          </Panel>
        )}

        {panel === "notes" && (
          <Panel title="Notes" className={panelClass}>
            <Group>
              <Segmented
                label="Kind of note"
                value={tool ?? ("" as OverlayType)}
                options={noteKinds.map((t) => ({ value: t, label: <Icon name={overlayIcons[t]} />, title: OVERLAY_LABELS[t] }))}
                onChange={(t) => setTool((cur) => (cur === t ? null : t))}
              />
              <p className={hint}>{tool ? toolHint[tool] : "Pick one to add it."}</p>
            </Group>
            <Group title="Color">{swatches}</Group>
            {pickedOverlay?.type === "text" && (
              <Group title="Words">
                <textarea
                  value={pickedOverlay.text}
                  autoFocus
                  rows={2}
                  onChange={(e) => {
                    const text = e.target.value;
                    live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === pickedOverlay.id ? ({ ...o, text } as Overlay) : o)) }));
                  }}
                  onBlur={commit}
                  aria-label="Words"
                  className={input("h-auto! py-2")}
                />
                <Slider
                  label="Size"
                  min={0.02}
                  max={0.2}
                  step={0.005}
                  value={pickedOverlay.size}
                  format={(v) => `${Math.round(v * 1000) / 10}%`}
                  onChange={(size) => live((x) => ({ ...x, overlays: x.overlays.map((o) => (o.id === pickedOverlay.id ? ({ ...o, size } as Overlay) : o)) }))}
                  onDone={commit}
                />
              </Group>
            )}
            {overlayList(false)}
            {lockedNote}
          </Panel>
        )}

        {panel === "sound" && (
          <Panel title="Sound" className={panelClass}>
            {edit.mutes.length > 0 && (
              <Parts>
                {byTime(edit.mutes).map((m) => (
                  <PartRow
                    key={m.id}
                    at={times(m)}
                    icon="volume-x"
                    picked={picked?.kind === "mute" && picked.id === m.id}
                    onPick={() => pick({ kind: "mute", id: m.id })}
                    onDelete={() => remove("mutes", m.id)}
                    deleteLabel="Unmute"
                  >
                    {MUTED_LABELS[m.track] ?? "Muted"}
                  </PartRow>
                ))}
              </Parts>
            )}
            <div className="flex flex-col gap-2">
              {(stems ? ["all", ...stems.tracks] : ["all"]).map((name) => (
                <button key={name} type="button" onClick={() => addMute(name)} disabled={saving} className={btn("new")}>
                  <Icon name="plus" className="-ml-0.5" />
                  <span className="tabular">
                    {MUTE_LABELS[name] ?? `Mute ${name}`} at {clock(time)}
                  </span>
                </button>
              ))}
            </div>
            {trackMutes && <p className={hint}>You hear a muted voice or tab only after saving.</p>}
            {lockedNote}
          </Panel>
        )}

        {panel === "cover" && (
          <Panel title="Cover" className={panelClass}>
            <Group>
              <div className="aspect-video w-full overflow-hidden rounded-control bg-stage">
                {(coverImage || !posterBroken) && (
                  // eslint-disable-next-line @next/next/no-img-element -- a frame from the video, or its saved cover
                  <img
                    src={coverImage ?? poster}
                    alt="The cover now"
                    className="size-full object-cover"
                    onError={() => setPosterBroken(true)}
                    ref={(el) => {
                      // A failed load can happen before the page is interactive.
                      if (el && !coverImage && el.complete && !el.naturalWidth) setPosterBroken(true);
                    }}
                  />
                )}
              </div>
              <button type="button" onClick={setCover} disabled={saving} className={btn("secondary")}>
                <Icon name="image" />
                <span className="tabular">Use the picture at {clock(time)}</span>
              </button>
              <p className={hint}>What people see before they press play, and in link previews.</p>
            </Group>
            {lockedNote}
          </Panel>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Small windows have no room for the panel: its tools sit above the video. */}
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-canvas px-4 py-2 lg:hidden">
            <div className="flex flex-wrap gap-1">
              {(["blur", ...noteKinds] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTool((cur) => (cur === t ? null : t))} aria-pressed={tool === t} className={btn("quiet", "sm", "px-2! text-muted aria-pressed:bg-sunken aria-pressed:text-text")}>
                  <Icon name={overlayIcons[t]} />
                  {OVERLAY_LABELS[t]}
                </button>
              ))}
            </div>
            {swatches}
          </div>

          <div className="flex min-h-0 flex-1 flex-col p-4 sm:p-8">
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
              className="absolute rounded-[4px] bg-stage object-contain"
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
            {outline && <div className="pointer-events-none absolute rounded-[4px] border-[1.5px] border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]" style={{ left: outline.x - 3, top: outline.y - 3, width: outline.w + 6, height: outline.h + 6 }} />}
            {handles.map((h) => (
              <span
                key={h.key}
                onPointerDown={(e) => onHandleDown(e, h.key)}
                className="absolute z-10 size-3 -translate-1/2 rounded-full border-2 border-white bg-[#171717]"
                style={{ left: h.x, top: h.y, cursor: h.cursor }}
              />
            ))}
            {tool && !notice && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-control bg-[rgb(14_14_14/0.82)] px-3 py-1.5 text-small font-medium text-white lg:hidden">
                {tool === "text" ? "Click to add text" : "Drag to draw"}
              </div>
            )}
            {notice && <div role="status" className="absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-control bg-brand px-3 py-1.5 text-small font-medium text-on-brand">{notice}</div>}
          </div>

          </div>
        </div>
      </div>

      {/* Timeline */}
      <section className="shrink-0 border-t border-line bg-canvas" aria-label="Timeline">
        <div className={timelineBar}>
          <div className="flex min-w-0 items-center gap-1">
            <button type="button" onClick={addCut} disabled={saving} title="Cut a part out" className={barButton}>
              <Icon name="scissors" />
              <span className="hidden xl:inline">Cut</span>
              <span className="sr-only xl:hidden">Cut</span>
            </button>
            {stems ? (
              <DropdownMenu>
                <DropdownMenuTrigger disabled={saving} title="Mute a part" className={barButton}>
                  <Icon name="volume-x" />
                  <span className="hidden xl:inline">Mute</span>
                  <span className="sr-only xl:hidden">Mute</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top" className="w-48">
                  {["all", ...stems.tracks].map((name) => (
                    <DropdownMenuItem key={name} onClick={() => addMute(name)}>
                      {MUTE_LABELS[name] ?? `Mute ${name}`}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button type="button" onClick={() => addMute("all")} disabled={saving} title="Mute a part" className={barButton}>
                <Icon name="volume-x" />
                <span className="hidden xl:inline">Mute</span>
                <span className="sr-only xl:hidden">Mute</span>
              </button>
            )}
            <button type="button" onClick={setCover} disabled={saving} title="Use this picture as the cover" className={barButton}>
              <Icon name="image" />
              <span className="hidden xl:inline">Cover</span>
              <span className="sr-only xl:hidden">Cover</span>
            </button>
            <button type="button" onClick={removePicked} disabled={!picked || saving} aria-label="Delete" title="Delete what’s picked" className={iconBtn()}>
              <Icon name="trash-2" />
            </button>
          </div>
          <Transport
            playing={playing}
            onToggle={toggle}
            onStart={() => seek(edit.trim.start)}
            onBack={() => seek(time - 5)}
            onForward={() => seek(time + 5)}
            onEnd={() => seek(edit.trim.end - 0.05)}
          />
          <div className="flex min-w-0 items-center justify-end gap-2">
            <span className="tabular whitespace-nowrap text-small text-muted">
              <b className="font-semibold text-text">{clock(time)}</b> of {clock(duration)}
              {videoChanged && <span className="hidden lg:inline">, {clock(newLength)} when finished</span>}
            </span>
            <span className="hidden sm:flex">
              <button type="button" onClick={() => zoom(1.5, time)} disabled={!zoomedIn} aria-label="Zoom out" title="Zoom out" className={iconBtn()}>
                <Icon name="zoom-out" />
              </button>
              <button type="button" onClick={() => zoom(1 / 1.5, time)} disabled={span <= minSpan + 0.001} aria-label="Zoom in" title="Zoom in (Ctrl or ⌘ and scroll)" className={iconBtn()}>
                <Icon name="zoom-in" />
              </button>
            </span>
          </div>
        </div>

        <div className="flex select-none px-4 pb-2 sm:px-5">
          {/* Track names */}
          <div className="w-[60px] shrink-0 sm:w-[88px]">
            <div className="h-[22px]" />
            <div className={trackName}>Video</div>
            <div className={trackName} style={{ height: lanesHeight }}>
              Notes
            </div>
            {sound.map((row) => (
              <div key={row.name} className={trackName}>
                {ROW_LABELS[row.name] ?? "Sound"}
              </div>
            ))}
          </div>
          <div ref={trackRef} onPointerDown={onTrackDown} className={tracks} data-testid="timeline">
            <div className="relative h-[22px] overflow-x-clip text-xs text-faint">
              {ticks.map((t) => (
                <span key={t} className="tabular absolute bottom-0 flex -translate-x-px flex-col" style={{ left: pct(t) }}>
                  <span className="pl-1">{span < 20 && t % 1 ? clock(t) : clock(t, false)}</span>
                  <span className="h-1 w-px bg-line-strong" />
                </span>
              ))}
            </div>
            {/* The video, with the cuts and what's trimmed off */}
            <div className={track} data-row="video">
              {keep.map((r) => (
                <div key={r.start} className="pointer-events-none absolute inset-y-0 rounded-control border border-line-strong bg-sunken" style={{ left: pct(r.start), width: len(r.end - r.start) }} />
              ))}
              {edit.cuts.map((c) => (
                <PartBar
                  key={c.id}
                  part={c}
                  duration={duration}
                  pct={pct}
                  len={len}
                  at={at}
                  picked={picked?.kind === "cut" && picked.id === c.id}
                  look="gone"
                  label="Cut"
                  onPick={() => pick({ kind: "cut", id: c.id })}
                  onChange={(range) => movePart("cuts", c.id, range)}
                  onDone={commit}
                >
                  <Icon name="scissors" size={14} />
                  Cut
                </PartBar>
              ))}
              {edit.cover !== null && (
                <span className="pointer-events-none absolute bottom-0.5 z-20 -translate-x-1/2 rounded-[4px] bg-brand p-0.5 text-on-brand" style={{ left: pct(edit.cover) }} title="The cover">
                  <Icon name="image" size={12} />
                </span>
              )}
              {(["start", "end"] as const).map((side) => (
                <div
                  key={side}
                  role="slider"
                  tabIndex={-1}
                  aria-label={side === "start" ? "Start of the video" : "End of the video"}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration * 10) / 10}
                  aria-valuenow={Math.round(edit.trim[side] * 10) / 10}
                  data-testid={`trim-${side}`}
                  onPointerDown={(e) => onTrimDown(e, side)}
                  className={`${trimHandle} ${side === "end" ? "-translate-x-full" : ""}`}
                  style={{ left: pct(edit.trim[side]) }}
                />
              ))}
            </div>
            {/* What's hidden, and the notes */}
            <div className={track} style={{ height: lanesHeight }} data-row="overlays">
              {overlayLanes.map((lane, i) =>
                lane.map((o) => (
                  <div key={o.id} className="absolute inset-x-0 h-9" style={{ top: i * LANE }}>
                    <PartBar
                      part={o}
                      duration={duration}
                      pct={pct}
                      len={len}
                      at={at}
                      picked={picked?.kind === "overlay" && picked.id === o.id}
                      label={OVERLAY_LABELS[o.type]}
                      tint={o.type === "box" || o.type === "arrow" || o.type === "text" ? o.color : undefined}
                      onPick={() => {
                        pick({ kind: "overlay", id: o.id });
                        if (time < o.start || time >= o.end) seek(o.start);
                      }}
                      onChange={(range) => movePart("overlays", o.id, range)}
                      onDone={commit}
                    >
                      <Icon name={overlayIcons[o.type]} size={14} />
                      {o.type === "text" ? o.text.split("\n")[0] : o.type === "blur" ? "Hidden" : OVERLAY_LABELS[o.type]}
                    </PartBar>
                  </div>
                )),
              )}
            </div>
            {/* Sound rows, with mutes */}
            {sound.map((row) => (
              <div key={row.name} className={`${track} [&>canvas]:text-control`} data-row={row.name} data-testid={`sound-${row.name}`}>
                <Waveform peaks={row.peaks} from={view.start / duration} to={view.end / duration} />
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
                      look="gone"
                      label={MUTE_LABELS[m.track] ?? "Mute"}
                      onPick={() => pick({ kind: "mute", id: m.id })}
                      onChange={(range) => movePart("mutes", m.id, range)}
                      onDone={commit}
                    >
                      <Icon name="volume-x" size={14} />
                      Muted
                    </PartBar>
                  ))}
              </div>
            ))}
            {/* What goes (trimmed ends and cuts), across the rows under the video */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 top-[70px] z-10 overflow-clip">
              {removed.map((r, i) => (
                <div key={i} className="absolute inset-y-0 bg-canvas/70" style={{ left: pct(r.start), width: len(r.end - r.start) }} />
              ))}
            </div>
            {time >= view.start - 0.01 && time <= view.end + 0.01 && (
              <div className={`${playheadLine} bottom-0 top-3 -ml-px`} style={{ left: pct(time) }}>
                <PlayheadDot />
              </div>
            )}
          </div>
        </div>
        {/* Which part the timeline shows: drag it to scroll, or its ends to zoom */}
        <div className="flex px-4 pb-3 sm:px-5">
          <div className="w-[60px] shrink-0 sm:w-[88px]" />
          <div
            ref={scrollerRef}
            onPointerDown={(e) => onScrollerDown(e, "track")}
            onDoubleClick={() => setView({ start: 0, end: duration })}
            className={`${scroller.bar} ${zoomedIn ? "" : "opacity-0 hover:opacity-100"}`}
            data-testid="scroller"
          >
            <div
              onPointerDown={(e) => onScrollerDown(e, "move")}
              className={scroller.view}
              style={{ left: `${(view.start / duration) * 100}%`, width: `${(span / duration) * 100}%`, minWidth: 28 }}
              title="Drag to scroll. Drag the ends to zoom. Double-click to see all."
            >
              <span onPointerDown={(e) => onScrollerDown(e, "start")} className={`${scroller.end} left-0`} data-testid="scroller-start" />
              <span onPointerDown={(e) => onScrollerDown(e, "end")} className={`${scroller.end} right-0`} data-testid="scroller-end" />
            </div>
          </div>
        </div>
      </section>

      {/* Save: as a new video, or replacing the original */}
      <Dialog open={phase.kind === "choose"} onOpenChange={(open) => !open && setPhase({ kind: "editing" })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save your edit</DialogTitle>
            <DialogDescription className="tabular">{clock(newLength, false)} when finished</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="How to save it" className="mt-5 flex flex-col gap-2">
            {(
              [
                ["new", "Save as a new video", "Your original stays. The copy gets its own link."],
                ["replace", "Replace the original", "Same link, comments and views. The original is deleted."],
              ] as const
            ).map(([value, name, note]) => (
              <label key={value} className={`flex cursor-pointer gap-3 rounded-card border p-3.5 ${saveAs === value ? "border-text ring-1 ring-text" : "border-line-strong hover:bg-sunken"}`}>
                <input type="radio" name="save-as" checked={saveAs === value} onChange={() => setSaveAs(value)} className={`${radio} mt-px`} />
                <span>
                  <span className="block font-medium">{name}</span>
                  <span className="block text-small text-muted">{note}</span>
                </span>
              </label>
            ))}
          </div>
          <DialogFooter>
            <DialogClose className={btn("quiet")}>Cancel</DialogClose>
            <button type="button" onClick={() => (saveAs === "new" ? void save("new") : setPhase({ kind: "confirm-replace" }))} className={btn("primary")}>
              {saveAs === "new" ? "Save" : "Continue"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={phase.kind === "confirm-replace"} onOpenChange={(open) => !open && setPhase({ kind: "choose" })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace the original video?</DialogTitle>
            <DialogDescription>
              The original is deleted for good. <b className="font-medium text-text">You can&rsquo;t get it back</b>, not from Showthrough and not from your Cloudflare. The link, comments and views stay.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button" onClick={() => setPhase({ kind: "choose" })} className={btn("quiet")}>
              Back
            </button>
            <button type="button" onClick={() => save("replace")} className={btn("danger")}>
              Replace and delete it
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Progress, result and errors */}
      <Dialog open={phase.kind === "saving" || phase.kind === "done" || phase.kind === "error"} onOpenChange={(open) => !open && phase.kind !== "saving" && setPhase({ kind: "editing" })}>
        <DialogContent showCloseButton={phase.kind !== "saving"}>
          {phase.kind === "saving" && (
            <>
              <DialogHeader>
                <DialogTitle>{STEP_TEXT[phase.step]}</DialogTitle>
                <DialogDescription>Leave this tab open. It takes about as long as the video plays, often less.</DialogDescription>
              </DialogHeader>
              <div className="mt-5 flex items-center gap-3">
                <Meter value={phase.progress * 100} label="Saving" calm className="flex-1" />
                <span className="tabular w-10 text-right text-small text-muted">{Math.round(phase.progress * 100)}%</span>
              </div>
              <DialogFooter>
                <button type="button" onClick={() => abortRef.current?.abort()} className={btn("quiet")}>
                  Cancel
                </button>
              </DialogFooter>
            </>
          )}
          {phase.kind === "done" && (
            <>
              <DialogHeader>
                <DialogTitle>{phase.mode === "new" ? "Saved to your library" : "Video replaced"}</DialogTitle>
                <DialogDescription>{phase.mode === "new" ? "The copy has its own link. Your original is unchanged." : "Everyone with the link now sees the edited version."}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Link href="/dashboard" className={btn("quiet")}>
                  Library
                </Link>
                <button type="button" onClick={() => navigator.clipboard?.writeText(phase.url)} className={btn("secondary")}>
                  <Icon name="link" />
                  Copy link
                </button>
                <a href={phase.mode === "new" ? phase.url : shareUrl} className={btn("primary")}>
                  Open video
                </a>
              </DialogFooter>
            </>
          )}
          {phase.kind === "error" && (
            <>
              <DialogHeader>
                <DialogTitle>Your edit wasn&rsquo;t saved</DialogTitle>
                <DialogDescription>{phase.message} Your original video is unchanged.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <button type="button" onClick={() => setPhase({ kind: "editing" })} className={btn("primary")}>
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

const barButton = btn("quiet", "sm", "h-9! rounded-control! px-2! text-muted hover:text-text");

let measurer: CanvasRenderingContext2D | null = null;

/** Whether an overlay shows at `t` (the picked one is also drawn outside its time, faded). */
function t0(o: Part, t: number) {
  return t >= o.start && t < o.end;
}

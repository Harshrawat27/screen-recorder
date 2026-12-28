"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { Face } from "@/components/app/ui";
import { type CaptionLine, lineAt } from "@/lib/caption-lines";

// The controls over a shared video, on share pages and in embeds. The dot on the track is our
// light: it marks now, the same as in the editors. The small faces above it are comments; pressing
// one goes to that moment. Under the pointer the track grows, and says which chapter and time it's at.
//
// Keys, once the player has focus: space or K plays, arrows move 5 seconds, J and L 10, M is
// sound, F full screen, C captions.

export type Chapter = { at: number; title: string };
export type Mark = { id: string; at: number; name: string; image: string | null };

const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.75];
const HIDE_MS = 2500;

export function clock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
}

// Changes to the video itself, kept out of the component: React's checks take props as read only.
const jump = (video: HTMLVideoElement, sec: number) => {
  const end = Number.isFinite(video.duration) ? video.duration : Infinity;
  video.currentTime = Math.min(end, Math.max(0, sec));
};
const mute = (video: HTMLVideoElement, off: boolean) => {
  video.muted = off;
};
const loudness = (video: HTMLVideoElement, volume: number) => {
  video.volume = volume;
  video.muted = volume === 0;
};
const rate = (video: HTMLVideoElement, speed: number) => {
  video.playbackRate = speed;
};

/** Has the browser draw the captions itself (an iPhone's own full screen), or not. */
const browserCaptions = (video: HTMLVideoElement, on: boolean) => {
  for (const t of Array.from(video.textTracks)) if (t.kind === "captions") t.mode = on ? "showing" : "hidden";
};
// Captions are on until someone turns them off, and stay the way they left them.
const CAPTIONS_KEY = "showthrough:captions";
const wantsCaptions = () => {
  try {
    return window.localStorage.getItem(CAPTIONS_KEY) !== "off";
  } catch {
    return true;
  }
};
const rememberCaptions = (on: boolean) => {
  try {
    window.localStorage.setItem(CAPTIONS_KEY, on ? "on" : "off");
  } catch {}
};
const fullScreen = (frame: React.RefObject<HTMLElement | null>, video: HTMLVideoElement) => {
  const box = frame.current;
  if (document.fullscreenElement) return void document.exitFullscreen();
  if (box?.requestFullscreen) return void box.requestFullscreen().catch(() => {});
  // iPhone: only the video itself can go full screen.
  (video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
};

const button = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-control text-white transition-colors duration-75 hover:bg-white/16";

export function PlayerControls({
  video,
  frame,
  length,
  marks = [],
  captions = null,
  chapters = [],
  live = false,
  square = false,
}: {
  video: HTMLVideoElement;
  /** What goes full screen: the video with these controls. */
  frame: React.RefObject<HTMLDivElement | null>;
  /** The length, known before the video loads. */
  length: number | null;
  marks?: Mark[];
  /** What's said, line by line. Null: this video has no captions. */
  captions?: CaptionLine[] | null;
  chapters?: Chapter[];
  /** Still being recorded: the end keeps moving. */
  live?: boolean;
  /** Edge to edge (embeds). */
  square?: boolean;
}) {
  const [playing, setPlaying] = useState(!video.paused);
  const [started, setStarted] = useState(!video.paused || video.currentTime > 0);
  const [waiting, setWaiting] = useState(false);
  const [time, setTime] = useState(video.currentTime);
  const [total, setTotal] = useState(length ?? 0);
  const [muted, setMuted] = useState(video.muted);
  const [volume, setVolume] = useState(video.volume);
  const [speed, setSpeed] = useState(1);
  const [cc, setCc] = useState(wantsCaptions);
  const [line, setLine] = useState("");
  /** Where the pointer is along the track, 0 to 1. */
  const [over, setOver] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const [awake, setAwake] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const sleep = useRef(0);

  /** Shows the controls, and hides them again after a moment while it plays. */
  const wake = useCallback(() => {
    setAwake(true);
    window.clearTimeout(sleep.current);
    sleep.current = window.setTimeout(() => setAwake(false), HIDE_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(sleep.current), []);

  // The track follows the video on every frame without drawing the rest again.
  const paint = useCallback(() => {
    const end = Number.isFinite(video.duration) ? video.duration : video.seekable.length ? video.seekable.end(video.seekable.length - 1) : (length ?? 0);
    const { buffered } = video;
    let loaded = 0;
    for (let i = 0; i < buffered.length; i++) if (buffered.start(i) <= video.currentTime + 0.5) loaded = Math.max(loaded, buffered.end(i));
    track.current?.style.setProperty("--at", String(end ? Math.min(100, (video.currentTime / end) * 100) : 0));
    track.current?.style.setProperty("--loaded", String(end ? Math.min(100, (loaded / end) * 100) : 0));
    setLine(captions ? lineAt(captions, video.currentTime) : "");
    if (end) setTotal((t) => (Math.abs(t - end) > 0.25 ? end : t));
  }, [video, length, captions]);

  useEffect(() => {
    let loop = 0;
    const tick = () => {
      paint();
      loop = requestAnimationFrame(tick);
    };
    const on: Record<string, () => void> = {
      play: () => {
        setPlaying(true);
        setStarted(true);
        wake();
        cancelAnimationFrame(loop);
        tick();
      },
      pause: () => {
        setPlaying(false);
        cancelAnimationFrame(loop);
      },
      timeupdate: () => {
        setTime(video.currentTime);
        paint();
      },
      seeking: () => {
        setTime(video.currentTime);
        paint();
      },
      progress: paint,
      durationchange: paint,
      waiting: () => setWaiting(true),
      playing: () => setWaiting(false),
      canplay: () => setWaiting(false),
      volumechange: () => {
        setMuted(video.muted);
        setVolume(video.volume);
      },
      ratechange: () => setSpeed(video.playbackRate),
    };
    for (const [name, run] of Object.entries(on)) video.addEventListener(name, run);
    loop = requestAnimationFrame(video.paused ? paint : tick);
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      cancelAnimationFrame(loop);
      for (const [name, run] of Object.entries(on)) video.removeEventListener(name, run);
      document.removeEventListener("fullscreenchange", onFull);
    };
  }, [video, paint, wake]);

  const toggle = useCallback(() => (video.paused ? void video.play().catch(() => {}) : video.pause()), [video]);
  const seek = useCallback(
    (sec: number) => {
      jump(video, sec);
      wake();
    },
    [video, wake],
  );
  const toggleFull = useCallback(() => fullScreen(frame, video), [frame, video]);
  const toggleCaptions = useCallback(() => {
    rememberCaptions(!cc);
    setCc(!cc);
  }, [cc]);

  useEffect(() => {
    const box = frame.current;
    if (!box) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      // Space on a button presses the button.
      if (key === " " && (e.target as HTMLElement).closest("button")) return;
      const run: Record<string, () => void> = {
        " ": toggle,
        k: toggle,
        arrowleft: () => seek(video.currentTime - 5),
        arrowright: () => seek(video.currentTime + 5),
        j: () => seek(video.currentTime - 10),
        l: () => seek(video.currentTime + 10),
        home: () => seek(0),
        m: () => mute(video, !video.muted),
        f: toggleFull,
        c: () => captions && toggleCaptions(),
      };
      if (!run[key]) return;
      e.preventDefault();
      run[key]();
      wake();
    };
    const onMove = (e: PointerEvent) => e.pointerType === "mouse" && wake();
    const onLeave = () => setAwake(false);
    box.addEventListener("keydown", onKey);
    box.addEventListener("focusin", wake);
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerleave", onLeave);
    return () => {
      box.removeEventListener("keydown", onKey);
      box.removeEventListener("focusin", wake);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerleave", onLeave);
    };
  }, [frame, video, toggle, seek, toggleFull, toggleCaptions, captions, wake]);

  // An iPhone's own full screen shows only the video, without what's drawn here.
  useEffect(() => {
    const enter = () => browserCaptions(video, cc);
    const leave = () => browserCaptions(video, false);
    video.addEventListener("webkitbeginfullscreen", enter);
    video.addEventListener("webkitendfullscreen", leave);
    return () => {
      video.removeEventListener("webkitbeginfullscreen", enter);
      video.removeEventListener("webkitendfullscreen", leave);
    };
  }, [video, cc]);

  // The track has a small gap where a chapter begins, and the one being played is named.
  const parted = total > 0 && chapters.length > 1;
  const part = parted ? chapters.findLast((c) => c.at <= time + 0.2)?.title : undefined;
  const parts = parted
    ? chapters.map((c, i) => ({ from: i ? c.at : 0, to: Math.min(total, chapters[i + 1]?.at ?? total), title: c.title })).filter((p) => p.to > p.from)
    : [{ from: 0, to: total || 1, title: "" }];
  const overAt = over === null || !total ? null : over * total;
  const overPart = overAt === null ? undefined : (parts.find((p) => overAt < p.to) ?? parts.at(-1));
  // Its label stays over the pointer, but never sticks out past the ends of the track.
  useLayoutEffect(() => {
    const box = tip.current;
    const width = track.current?.clientWidth ?? 0;
    if (box && over !== null) box.style.left = `${Math.max(0, Math.min(width - box.offsetWidth, over * width - box.offsetWidth / 2))}px`;
  });
  const shown = awake || !playing;
  // Comments close together share the first one's face.
  const faces: Mark[] = [];
  for (const m of [...marks].sort((a, b) => a.at - b.at)) {
    if (total && m.at <= total && (!faces.length || (m.at - faces.at(-1)!.at) / total > 0.03)) faces.push(m);
  }

  return (
    <div ref={root} className={`@container absolute inset-0 text-white ${shown ? "" : "cursor-none"}`}>
      {/* Pressing the picture plays or pauses. On a touch screen a tap brings the controls back first. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        className={`absolute inset-0 size-full ${shown ? "cursor-pointer" : "cursor-none"}`}
        onPointerUp={(e) => {
          if (e.pointerType === "mouse") {
            if (e.button === 0) toggle();
          } else if (playing && !awake) wake();
          else toggle();
        }}
        onDoubleClick={toggleFull}
      />
      {!started && (
        <button
          type="button"
          onClick={toggle}
          aria-label="Play"
          className="absolute left-1/2 top-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-[rgb(14_14_14/0.82)] text-white transition-colors hover:bg-black"
        >
          <Icon name="play" size={28} className="ml-[3px] fill-current" />
        </button>
      )}
      {waiting && playing && <Icon name="loader-circle" size={36} className="pointer-events-none absolute left-1/2 top-1/2 -ml-[18px] -mt-[18px] animate-spin" />}

      <div
        className={`absolute inset-x-0 bottom-0 bg-linear-to-t from-black/72 to-transparent px-4 pb-3 pt-14 transition-opacity duration-150 ${square ? "" : "rounded-b-[inherit]"} ${shown ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <div ref={track} className="relative h-1" style={{ "--over": (over ?? 0) * 100 } as React.CSSProperties}>
          {parts.map((p, i) => {
            const from = (p.from / (total || 1)) * 100;
            const size = ((p.to - p.from) / (total || 1)) * 100;
            const upTo = (name: string) => ({ width: `calc((var(${name}, 0) - ${from}) * ${100 / size} * 1%)` });
            return (
              <div
                key={p.from}
                className={`absolute transition-[top,bottom] duration-100 ${overPart === undefined ? "inset-y-0" : parted && p === overPart ? "-inset-y-0.5" : "-inset-y-px"}`}
                style={{ left: `calc(${from}% + ${i ? 1.5 : 0}px)`, right: `calc(${100 - from - size}% + ${i < parts.length - 1 ? 1.5 : 0}px)` }}
              >
                <div className={`absolute inset-0 overflow-hidden transition-colors duration-100 ${overPart ? "bg-white/42" : "bg-white/32"} ${i ? "" : "rounded-l-full"} ${i < parts.length - 1 ? "" : "rounded-r-full"}`}>
                  <div className="absolute inset-y-0 left-0 bg-white/30" style={upTo("--loaded")} />
                  {overPart && <div className="absolute inset-y-0 left-0 bg-white/40" style={upTo("--over")} />}
                  <div className="absolute inset-y-0 left-0 bg-white" style={upTo("--at")} />
                </div>
              </div>
            );
          })}
          <i aria-hidden className="absolute top-1/2 -ml-1.5 -mt-1.5 size-3 rounded-full bg-(--playhead,var(--signal)) shadow-[0_0_0_4px_var(--playhead-glow,rgb(243_87_51/0.35))]" style={{ left: "calc(var(--at, 0) * 1%)" }} />
          {/* The real control: the whole strip around the track, for a mouse, a finger or a screen reader. */}
          <input
            type="range"
            min={0}
            max={total || 1}
            step={0.1}
            value={Math.min(time, total || 1)}
            onChange={(e) => seek(Number(e.target.value))}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              setOver(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)));
            }}
            onPointerUp={(e) => e.pointerType !== "mouse" && setOver(null)}
            onPointerLeave={() => setOver(null)}
            onPointerCancel={() => setOver(null)}
            aria-label="Position in the video"
            aria-valuetext={`${clock(time)} of ${clock(total)}${part ? `, ${part}` : ""}`}
            // The handle is one pixel wide, so a press goes exactly where the pointer is.
            className="absolute -inset-y-2.5 inset-x-0 h-6 w-full cursor-pointer appearance-none opacity-0 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-px [&::-moz-range-thumb]:border-0 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-px [&::-webkit-slider-thumb]:appearance-none"
          />
          {overAt !== null && (
            <div
              ref={tip}
              aria-hidden
              className={`pointer-events-none absolute z-10 flex max-w-full gap-2 whitespace-nowrap rounded-[6px] bg-[rgb(14_14_14/0.92)] px-2 py-1 text-small ${faces.length ? "bottom-10" : "bottom-[18px]"}`}
            >
              {overPart?.title && <span className="min-w-0 truncate font-medium">{overPart.title}</span>}
              <span className={`tabular ${overPart?.title ? "opacity-72" : ""}`}>{clock(overAt)}</span>
            </div>
          )}
          {faces.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => seek(m.at)}
              aria-label={`Comment by ${m.name} at ${clock(m.at)}`}
              title={`${m.name}, ${clock(m.at)}`}
              className="absolute bottom-3 -ml-2.5 cursor-pointer rounded-full ring-2 ring-black/50"
              style={{ left: `${(m.at / total) * 100}%` }}
            >
              <Face name={m.name} image={m.image} size="xs" />
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1">
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={`${button} -ml-2`}>
            <Icon name={playing ? "pause" : "play"} size={18} className="fill-current" />
          </button>
          <span className="group/sound flex items-center">
            <button type="button" onClick={() => mute(video, !video.muted)} aria-label={muted ? "Turn sound on" : "Turn sound off"} className={button}>
              <Icon name={muted || volume === 0 ? "volume-x" : "volume-2"} size={18} />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => loudness(video, Number(e.target.value))}
              aria-label="Volume"
              className="h-1 w-0 cursor-pointer accent-white opacity-0 transition-[width,opacity] duration-150 group-hover/sound:mx-1.5 group-hover/sound:w-16 group-hover/sound:opacity-100 focus-visible:mx-1.5 focus-visible:w-16 focus-visible:opacity-100 [@media(hover:none)]:hidden"
            />
          </span>
          <span className="tabular ml-1.5 text-small">
            {clock(time)} <span className="opacity-72">{live ? "so far" : `of ${clock(total)}`}</span>
          </span>
          {part && <span className="ml-3 min-w-0 truncate text-small max-sm:hidden">{part}</span>}
          <span className="flex-1" />
          {!live && (
            <button
              type="button"
              onClick={() => rate(video, SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
              aria-label={`Speed, ${speed}`}
              className={`${button} tabular w-auto! px-2.5 text-small font-medium`}
            >
              {speed}×
            </button>
          )}
          {captions && (
            <button type="button" onClick={toggleCaptions} aria-pressed={cc} aria-label="Captions" className={`${button} ${cc ? "" : "opacity-60"}`}>
              <Icon name="captions" size={18} />
            </button>
          )}
          <button type="button" onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} className={`${button} -mr-2`}>
            <Icon name={full ? "minimize" : "maximize"} size={18} />
          </button>
        </div>
      </div>

      {/* What's being said, one line at a time. It moves up when the controls are there. */}
      {cc && started && line && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 flex justify-center px-3 transition-[bottom] duration-150"
          style={{ bottom: !shown ? "max(14px, 5%)" : `${(overAt === null ? 72 : 108) + (faces.length ? 26 : 0)}px` }}
        >
          <p className="max-w-full rounded-[6px] bg-black/76 px-[0.55em] py-[0.18em] text-center text-[clamp(14px,2.2cqw,36px)] font-medium leading-[1.35] text-balance">{line}</p>
        </div>
      )}
    </div>
  );
}

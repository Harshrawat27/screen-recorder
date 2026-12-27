"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { Face } from "@/components/app/ui";

// The controls over a shared video, on share pages and in embeds. The dot on the track is our
// light: it marks now, the same as in the editors. The small faces above it are comments; pressing
// one goes to that moment.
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

const showCaptions = (video: HTMLVideoElement, on: boolean) => {
  for (const t of Array.from(video.textTracks)) t.mode = on ? "showing" : "hidden";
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
  captions = false,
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
  captions?: boolean;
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
  const [cc, setCc] = useState(false);
  const [full, setFull] = useState(false);
  const [awake, setAwake] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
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
    track.current?.style.setProperty("--at", `${end ? Math.min(100, (video.currentTime / end) * 100) : 0}%`);
    track.current?.style.setProperty("--loaded", `${end ? Math.min(100, (loaded / end) * 100) : 0}%`);
    if (end) setTotal((t) => (Math.abs(t - end) > 0.25 ? end : t));
  }, [video, length]);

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
    showCaptions(video, !cc);
    setCc(!cc);
  }, [cc, video]);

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

  // Captions can be replaced while the video is open (the last words arrived): the new ones show too.
  useEffect(() => {
    const onTrack = () => showCaptions(video, cc);
    video.textTracks.addEventListener("addtrack", onTrack);
    return () => video.textTracks.removeEventListener("addtrack", onTrack);
  }, [video, cc]);

  // The track has a small gap where a chapter begins, and the one being played is named.
  const parted = total > 0 && chapters.length > 1;
  const part = parted ? chapters.findLast((c) => c.at <= time + 0.2)?.title : undefined;
  const gaps = chapters.map((c) => (c.at / total) * 100).filter((p) => p > 0 && p < 100);
  const mask = parted
    ? `linear-gradient(90deg, #000 0, ${gaps.map((p) => `#000 calc(${p}% - 1.5px), transparent calc(${p}% - 1.5px), transparent calc(${p}% + 1.5px), #000 calc(${p}% + 1.5px)`).join(", ")}, #000 100%)`
    : undefined;
  const shown = awake || !playing;
  // Comments close together share the first one's face.
  const faces: Mark[] = [];
  for (const m of [...marks].sort((a, b) => a.at - b.at)) {
    if (total && m.at <= total && (!faces.length || (m.at - faces.at(-1)!.at) / total > 0.03)) faces.push(m);
  }

  return (
    <div ref={root} className={`absolute inset-0 text-white ${shown ? "" : "cursor-none"}`}>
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
        <div ref={track} className="group/track relative h-1">
          <div className="absolute inset-0 overflow-hidden rounded-full bg-white/32" style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}>
            <div className="absolute inset-y-0 left-0 bg-white/30" style={{ width: "var(--loaded)" }} />
            <div className="absolute inset-y-0 left-0 bg-white" style={{ width: "var(--at)" }} />
          </div>
          <i aria-hidden className="absolute top-1/2 -ml-1.5 -mt-1.5 size-3 rounded-full bg-signal shadow-[0_0_0_4px_rgb(243_87_51/0.35)]" style={{ left: "var(--at)" }} />
          {/* The real control: the whole strip around the track, for a mouse, a finger or a screen reader. */}
          <input
            type="range"
            min={0}
            max={total || 1}
            step={0.1}
            value={Math.min(time, total || 1)}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Position in the video"
            aria-valuetext={`${clock(time)} of ${clock(total)}`}
            className="absolute -inset-y-2.5 inset-x-0 h-6 w-full cursor-pointer opacity-0"
          />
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
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { macAsset } from "@/lib/mac-assets";

// The moving parts of the Mac landing page (/mac): clips that step through what they show, the
// Studio / Instant switch in the hero, and the editor picture you can look around.
// Clips load and play only while they're on screen, and stay still for people who ask for less motion.


export type Cue = { at: number; chip: string; text: string };

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A looping clip that plays while it's on screen (its frame is always 16:9; the video fills it). Reports its time, and can be told to jump. */
function useClip() {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [time, setTime] = useState(0);
  const [ratio, setRatio] = useState<number | null>(null);
  const [near, setNear] = useState(false);
  const [still, setStill] = useState(false);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const quiet = reducedMotion();
    setStill(quiet);
    // Start loading a little before it scrolls in; play only while a good part is visible.
    const load = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px" });
    const play = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !quiet) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.35 },
    );
    load.observe(video);
    play.observe(video);
    return () => {
      load.disconnect();
      play.disconnect();
    };
  }, []);

  const seek = useCallback((t: number) => {
    const video = ref.current;
    if (!video) return;
    video.currentTime = t + 0.05;
    setTime(t + 0.05);
    if (!reducedMotion()) video.play().catch(() => {});
  }, []);

  const props = {
    ref,
    muted: true,
    loop: true,
    playsInline: true,
    controls: still,
    preload: "none" as const,
    disablePictureInPicture: true,
    onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) => setTime(e.currentTarget.currentTime),
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLVideoElement>) => {
      const v = e.currentTarget;
      if (v.videoWidth && v.videoHeight) setRatio(v.videoWidth / v.videoHeight);
      if (Number.isFinite(v.duration)) setDuration(v.duration);
    },
  };
  return { props, time, ratio, near, seek, duration };
}

/** The step showing at `time` (the last one that has started). */
function cueIndex(cues: Cue[], time: number) {
  let index = 0;
  cues.forEach((c, i) => {
    if (c.at <= time + 0.05) index = i;
  });
  return index;
}

function Frame({ ratio, children, className = "" }: { ratio: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[20px] border border-line bg-sunken shadow-[0_40px_80px_-44px_rgb(0_0_0/0.5)] ${className}`} style={{ aspectRatio: String(ratio) }}>
      {children}
    </div>
  );
}

/** A feature, centred: its title, the steps as playing tabs, the step being shown, then its clip. */
export function ClipSection({
  eyebrow,
  title,
  body,
  file,
  cues,
  tags,
  note,
  natural,
  children,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  file: string;
  cues: Cue[];
  tags?: string[];
  note?: string;
  /** Show the clip in its own shape, whole (a wide strip like the timeline), instead of filling a 16:9 frame. */
  natural?: boolean;
  /** Anything under the clip, such as a button. */
  children?: React.ReactNode;
}) {
  const clip = useClip();
  return (
    <div className="text-center">
      <p className="inline-flex rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium">{eyebrow}</p>
      <h2 className="mx-auto mt-5 max-w-3xl text-balance text-[34px] leading-[1.06] sm:text-[48px]" style={{ letterSpacing: "-0.025em" }}>
        {title}
      </h2>
      {body && <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted">{body}</p>}
      {cues.length > 1 && <ClipTabs cues={cues} time={clip.time} duration={clip.duration} onPick={clip.seek} className="mt-8 justify-center" />}
      <p aria-live="polite" className="mx-auto mt-4 min-h-[3.25rem] max-w-xl text-balance text-lg leading-relaxed text-text">
        {cues[cueIndex(cues, clip.time)]?.text}
      </p>
      <Frame ratio={natural ? (clip.ratio ?? 3) : 16 / 9} className="mx-auto mt-6 max-w-4xl">
        <video {...clip.props} src={clip.near ? macAsset(file) : undefined} aria-label={title} className={`block size-full ${natural ? "object-contain" : "object-cover"}`} />
      </Frame>
      {tags && (
        <ul className="mt-6 flex flex-wrap justify-center gap-2">
          {tags.map((t) => (
            <li key={t} className="rounded-full bg-sunken px-3 py-1.5 text-[13px] font-medium">
              {t}
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-6 text-sm text-faint">{note}</p>}
      {children}
    </div>
  );
}

/** The hero's clip: Studio or Instant, with the steps of whichever is playing underneath. */
export function ModeShowcase({ modes }: { modes: { name: string; line: string; file: string; ratio: number; cues: Cue[] }[] }) {
  const [index, setIndex] = useState(0);
  const mode = modes[index];
  return (
    <div>
      <div role="tablist" aria-label="Recording mode" className="mx-auto flex w-fit gap-1 rounded-full border border-line bg-surface p-1 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
        {modes.map((m, i) => (
          <button
            key={m.name}
            type="button"
            role="tab"
            aria-selected={i === index}
            onClick={() => setIndex(i)}
            className={`rounded-full px-4 py-2 text-[14px] font-semibold transition-colors duration-200 ${i === index ? "bg-text text-canvas" : "text-muted hover:text-text"}`}
          >
            {m.name}
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-[15px] text-muted">{mode.line}</p>
      {/* Remounted per mode, so each starts from its beginning. */}
      <ModeClip key={mode.name} mode={mode} />
    </div>
  );
}

/**
 * A tab in a row that plays by itself: the others are faded; the one playing fills from the left
 * with solid colour, its text turning the other way as the fill passes it, so you can see how much
 * of its part is left. `fill` (0 to 1) follows a clip; `runMs` runs for that long by itself and
 * calls `onDone` at the end.
 */
function PlayingTab({
  label,
  active,
  fill,
  runMs,
  paused,
  onDone,
  onClick,
  role,
}: {
  label: string;
  active: boolean;
  fill?: number;
  runMs?: number;
  paused?: boolean;
  onDone?: () => void;
  onClick: () => void;
  role?: "tab";
}) {
  const left = 100 - Math.min(1, Math.max(0, fill ?? 0)) * 100;
  return (
    <button
      type="button"
      role={role}
      aria-selected={role ? active : undefined}
      aria-current={!role && active ? "step" : undefined}
      onClick={onClick}
      className={`relative overflow-hidden rounded-full border px-4 py-1.5 text-[13px] font-semibold transition-[opacity,border-color,color] duration-300 ${
        active ? "border-text text-text" : "border-line text-muted opacity-55 hover:opacity-100"
      }`}
    >
      {label}
      {active && (
        // The same label on the solid colour, uncovered from the left as the part plays.
        <span
          aria-hidden
          onAnimationEnd={onDone}
          className={`absolute inset-0 grid place-items-center bg-text text-canvas ${runMs ? "tab-run" : "transition-[clip-path] duration-300 ease-linear"}`}
          style={
            runMs
              ? { animationDuration: `${runMs}ms`, animationPlayState: paused ? "paused" : "running" }
              : { clipPath: `inset(0 ${left}% 0 0)` }
          }
        >
          {label}
        </span>
      )}
    </button>
  );
}

/** A row of steps under a clip: they play with it, and clicking one jumps the clip there. */
function ClipTabs({ cues, time, duration, onPick, className = "" }: { cues: Cue[]; time: number; duration: number; onPick: (t: number) => void; className?: string }) {
  const active = cueIndex(cues, time);
  const start = cues[active]?.at ?? 0;
  const end = cues[active + 1]?.at ?? (duration || start + 6);
  return (
    <ol className={`flex flex-wrap gap-2 ${className}`}>
      {cues.map((cue, i) => (
        <li key={cue.chip}>
          <PlayingTab label={cue.chip} active={i === active} fill={(time - start) / Math.max(0.5, end - start)} onClick={() => onPick(cue.at)} />
        </li>
      ))}
    </ol>
  );
}

function ModeClip({ mode }: { mode: { name: string; file: string; ratio: number; cues: Cue[] } }) {
  const clip = useClip();
  const active = cueIndex(mode.cues, clip.time);
  return (
    <div className="mt-8">
      <Frame ratio={16 / 9} className="mx-auto max-w-4xl">
        <video {...clip.props} preload="metadata" src={macAsset(mode.file)} aria-label={`${mode.name} in the Showthrough Mac app`} className="block size-full object-cover" />
      </Frame>
      <ClipTabs cues={mode.cues} time={clip.time} duration={clip.duration} onPick={clip.seek} className="mx-auto mt-5 max-w-5xl justify-center" />
      <p aria-live="polite" className="mx-auto mt-4 min-h-[3.25rem] max-w-xl text-balance text-center text-lg text-text">
        {mode.cues[active]?.text}
      </p>
    </div>
  );
}

export type Spot = { chip: string; text: string; area: [number, number, number, number] | null };

const SPOT_MS = 4200;

/** The editor, as a picture with its parts pointed out one after another: a light box sits over the part being described. */
export function EditorTour({ src, width, height, spots }: { src: string; width: number; height: number; spots: Spot[] }) {
  const [index, setIndex] = useState(0);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  // The tabs only run while the picture is on screen.
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.4 });
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const area = spots[index].area;
  // The view moves in on the part being described (and back out for the whole editor).
  let scale = 1;
  let cx = 0.5;
  let cy = 0.5;
  if (area) {
    const [x, y, w, h] = [area[0] / width, area[1] / height, area[2] / width, area[3] / height];
    // A wide, short part (the timeline) still gets a little closer, by its height.
    scale = Math.min(2.4, Math.max(1, Math.min(0.86 / w, 0.86 / h)));
    if (scale < 1.3) scale = Math.min(1.3, Math.max(1, 0.86 / h));
    const half = 0.5 / scale;
    // Wider than the view: keep its left edge (where the timeline's row names are).
    cx = w > 2 * half ? Math.min(x + half, 1 - half) : Math.min(Math.max(x + w / 2, half), 1 - half);
    cy = Math.min(Math.max(y + h / 2, half), 1 - half);
  }
  // The last part pointed at keeps its place while the highlight fades out.
  const [last, setLast] = useState(area);
  if (area && area !== last) setLast(area);
  const at = area ?? last;

  return (
    <div ref={box}>
      <div role="tablist" aria-label="Parts of the editor" className="flex flex-wrap justify-center gap-2">
        {spots.map((s, i) => (
          <PlayingTab
            key={`${s.chip}-${i === index ? index : "idle"}`}
            role="tab"
            label={s.chip}
            active={i === index}
            runMs={SPOT_MS}
            paused={!seen}
            onDone={() => setIndex((n) => (n + 1) % spots.length)}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
      <p aria-live="polite" className="mx-auto mt-4 min-h-[3.25rem] max-w-xl text-balance text-center text-lg">
        {spots[index].text}
      </p>
      <Frame ratio={width / height} className="relative mx-auto mt-6 max-w-5xl">
        {/* The picture and its highlight move together. */}
        <div
          className="absolute inset-0 origin-top-left transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translate(${(0.5 - cx * scale) * 100}%, ${(0.5 - cy * scale) * 100}%) scale(${scale})` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a remote picture, moved with a transform */}
          <img
            src={src}
            alt="The Showthrough editor: tabs on the left, the preview in the middle, the timeline along the bottom"
            width={width}
            height={height}
            loading="lazy"
            className="block size-full"
          />
          {at && (
            // A soft light over the part, with everything else dimmed around it. No border.
            <span
              aria-hidden
              className="pointer-events-none absolute rounded-[8px] bg-white/10 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                left: `${(at[0] / width) * 100}%`,
                top: `${(at[1] / height) * 100}%`,
                width: `${(at[2] / width) * 100}%`,
                height: `${(at[3] / height) * 100}%`,
                boxShadow: "0 0 0 200vmax rgb(0 0 0 / 0.55)",
                opacity: area ? 1 : 0,
              }}
            />
          )}
        </div>
      </Frame>
    </div>
  );
}

/** A small card with a clip on top (the "clean by default" pair). */
export function ClipCard({ title, body, file }: { title: string; body: string; file: string }) {
  const clip = useClip();
  return (
    <div className="overflow-hidden rounded-[22px] border border-line bg-surface">
      <div className="bg-sunken" style={{ aspectRatio: "16 / 9" }}>
        <video {...clip.props} src={clip.near ? macAsset(file) : undefined} aria-label={title} className="block size-full object-cover" />
      </div>
      <div className="p-6">
        <p className="text-[19px] font-semibold">{title}</p>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
      </div>
    </div>
  );
}

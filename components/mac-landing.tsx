"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { macAsset } from "@/lib/mac-assets";

// The moving parts of the Mac landing page (/mac): clips that step through what they show, the
// Studio / Instant switch in the hero, and the editor picture you can look around.
// Clips load and play only while they're on screen, and stay still for people who ask for less motion.


export type Cue = { at: number; chip: string; text: string };

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A looping clip that plays while it's on screen. Reports its time, and can be told to jump. */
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

/** The steps of a clip, as a list: the one playing is lit, with a line filling until the next. Click one to jump to it. */
function CueList({ cues, time, duration, onPick }: { cues: Cue[]; time: number; duration: number; onPick: (t: number) => void }) {
  const active = cueIndex(cues, time);
  return (
    <ol className="space-y-1">
      {cues.map((cue, i) => {
        const end = cues[i + 1]?.at ?? (duration || cue.at + 6);
        const fill = i === active ? Math.min(1, Math.max(0, (time - cue.at) / Math.max(0.5, end - cue.at))) : i < active ? 1 : 0;
        return (
          <li key={cue.chip}>
            <button
              type="button"
              onClick={() => onPick(cue.at)}
              aria-current={i === active ? "step" : undefined}
              className={`group relative flex w-full gap-4 rounded-[12px] py-3 pl-5 pr-3 text-left transition-colors duration-300 ${i === active ? "bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.05),0_0_0_1px_rgb(0_0_0/0.04)]" : "hover:bg-sunken"}`}
            >
              <span aria-hidden className="absolute inset-y-3 left-2 w-[3px] overflow-hidden rounded-full bg-line">
                <span className="block w-full origin-top rounded-full bg-text" style={{ height: "100%", transform: `scaleY(${fill})` }} />
              </span>
              <span className={`w-[76px] shrink-0 pt-px text-[13px] font-semibold transition-colors duration-300 ${i === active ? "text-text" : "text-faint"}`}>{cue.chip}</span>
              <span className={`text-[15px] leading-snug transition-colors duration-300 ${i === active ? "text-text" : "text-muted"}`}>{cue.text}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** A feature: its words on one side, its clip on the other, the steps following the clip. */
export function ClipSection({
  eyebrow,
  title,
  body,
  file,
  ratio = 16 / 9,
  cues,
  tags,
  note,
  flip,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  file: string;
  ratio?: number;
  cues: Cue[];
  tags?: string[];
  note?: string;
  flip?: boolean;
}) {
  const clip = useClip();
  return (
    <div className={`grid items-center gap-10 lg:gap-14 ${flip ? "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"}`}>
      <div className={flip ? "lg:order-2" : ""}>
        <p className="inline-flex rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium">{eyebrow}</p>
        <h2 className="mt-5 text-balance text-[34px] leading-[1.06] sm:text-[44px]" style={{ letterSpacing: "-0.025em" }}>
          {title}
        </h2>
        {body && <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">{body}</p>}
        <div className="mt-7">
          {cues.length > 1 ? (
            <CueList cues={cues} time={clip.time} duration={clip.duration} onPick={clip.seek} />
          ) : (
            <p className="max-w-md text-[17px] leading-relaxed text-muted">{cues[0]?.text}</p>
          )}
        </div>
        {tags && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {tags.map((t) => (
              <li key={t} className="rounded-full bg-sunken px-3 py-1.5 text-[13px] font-medium">
                {t}
              </li>
            ))}
          </ul>
        )}
        {note && <p className="mt-6 text-sm text-faint">{note}</p>}
      </div>
      <Frame ratio={clip.ratio ?? ratio}>
        <video {...clip.props} src={clip.near ? macAsset(file) : undefined} aria-label={title} className="block size-full object-cover" />
      </Frame>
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
 * A tab in a row that plays by itself: the others are faded, the one playing is lit and fills
 * from the left, showing how much of its part is left. `fill` (0 to 1) follows a clip; `runMs`
 * runs for that long by itself and calls `onDone` at the end.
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
  return (
    <button
      type="button"
      role={role}
      aria-selected={role ? active : undefined}
      aria-current={!role && active ? "step" : undefined}
      onClick={onClick}
      className={`relative isolate overflow-hidden rounded-full border px-4 py-1.5 text-[13px] font-semibold transition-[color,opacity,border-color,background-color] duration-300 ${
        active ? "border-text bg-surface text-text" : "border-line bg-surface text-muted opacity-55 hover:opacity-100"
      }`}
    >
      {active && (
        <span
          aria-hidden
          onAnimationEnd={onDone}
          className={`absolute inset-0 -z-10 origin-left bg-text/15 ${runMs ? "tab-run" : "transition-transform duration-300 ease-linear"}`}
          style={runMs ? { animationDuration: `${runMs}ms`, animationPlayState: paused ? "paused" : "running" } : { transform: `scaleX(${Math.min(1, Math.max(0, fill ?? 0))})` }}
        />
      )}
      {label}
    </button>
  );
}

function ModeClip({ mode }: { mode: { name: string; file: string; ratio: number; cues: Cue[] } }) {
  const clip = useClip();
  const active = cueIndex(mode.cues, clip.time);
  const start = mode.cues[active]?.at ?? 0;
  const end = mode.cues[active + 1]?.at ?? (clip.duration || start + 6);
  return (
    <div className="mt-8">
      <Frame ratio={clip.ratio ?? mode.ratio} className="mx-auto max-w-4xl">
        <video {...clip.props} preload="metadata" src={macAsset(mode.file)} aria-label={`${mode.name} in the Showthrough Mac app`} className="block size-full object-cover" />
      </Frame>
      <ol className="mx-auto mt-5 flex max-w-5xl flex-wrap justify-center gap-2">
        {mode.cues.map((cue, i) => (
          <li key={cue.chip}>
            <PlayingTab label={cue.chip} active={i === active} fill={(clip.time - start) / Math.max(0.5, end - start)} onClick={() => clip.seek(cue.at)} />
          </li>
        ))}
      </ol>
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
  // The last part pointed at keeps its place while the box fades out (for "Editor", the whole picture).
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
        {/* eslint-disable-next-line @next/next/no-img-element -- a remote picture, shown whole */}
        <img
          src={src}
          alt="The Showthrough editor: tabs on the left, the preview in the middle, the timeline along the bottom"
          width={width}
          height={height}
          loading="lazy"
          className="block size-full"
        />
        {at && (
          <span
            aria-hidden
            className="pointer-events-none absolute rounded-[10px] border-2 border-white bg-white/20 shadow-[0_0_0_1px_rgb(0_0_0/0.25),0_10px_30px_-8px_rgb(0_0_0/0.5)] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              left: `${(at[0] / width) * 100}%`,
              top: `${(at[1] / height) * 100}%`,
              width: `${(at[2] / width) * 100}%`,
              height: `${(at[3] / height) * 100}%`,
              opacity: area ? 1 : 0,
            }}
          />
        )}
      </Frame>
    </div>
  );
}

/** A small card with a clip on top (the "clean by default" pair). */
export function ClipCard({ title, body, file, ratio }: { title: string; body: string; file: string; ratio: number }) {
  const clip = useClip();
  return (
    <div className="overflow-hidden rounded-[22px] border border-line bg-surface">
      <div className="bg-sunken" style={{ aspectRatio: String(clip.ratio ?? ratio) }}>
        <video {...clip.props} src={clip.near ? macAsset(file) : undefined} aria-label={title} className="block size-full object-cover" />
      </div>
      <div className="p-6">
        <p className="text-[19px] font-semibold">{title}</p>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/app/icon";
import { Switch } from "@/components/app/switch";
import { iconBtn } from "@/components/app/ui";
import "./editor.css";

// The parts both editors are built from: Studio (components/studio-editor.tsx) and the one for
// shared videos (components/video-editor.tsx). Editors are dark for everyone (data-lights="off"),
// so the video is the brightest thing on the screen. The playhead is the only orange in them.

/** The bar at the top: back, the video's name, then undo and the one thing you came to do. */
export function EditorBar({ back, note, title, children }: { back: string; note?: string; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-canvas px-4">
      <Link href={back} aria-label="Back to the library" title="Back to the library" className={iconBtn("md", "-ml-1")}>
        <Icon name="arrow-left" size={18} />
      </Link>
      {title}
      {note && <span className="ml-1 hidden shrink-0 text-small text-muted md:block">{note}</span>}
      <span className="flex-1" />
      {children}
    </header>
  );
}

export function UndoRedo({ undo, redo, canUndo, canRedo }: { undo: () => void; redo?: () => void; canUndo: boolean; canRedo?: boolean }) {
  return (
    <>
      <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (⌘Z)" className={iconBtn()}>
        <Icon name="undo-2" size={18} />
      </button>
      {redo && (
        <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (⇧⌘Z)" className={iconBtn()}>
          <Icon name="redo-2" size={18} />
        </button>
      )}
    </>
  );
}

/** The tools, down the left side. The one that's open shows its settings next to it. */
export function Rail<T extends string>({ items, value, onChange, className = "" }: { items: { key: T; label: string; icon: IconName }[]; value: T; onChange: (key: T) => void; className?: string }) {
  return (
    <nav aria-label="Tools" className={`flex w-[76px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-line bg-canvas p-2 [scrollbar-width:none] ${className}`}>
      {items.map((p) => (
        <button
          key={p.key}
          type="button"
          onClick={() => onChange(p.key)}
          aria-pressed={value === p.key}
          className="flex h-14 shrink-0 cursor-pointer flex-col items-center justify-center gap-[5px] rounded-control text-xs font-medium text-muted transition-colors duration-75 hover:text-text aria-pressed:bg-sunken aria-pressed:text-text"
        >
          <Icon name={p.icon} size={20} />
          {p.label}
        </button>
      ))}
    </nav>
  );
}

/** The open tool's settings. Its own on/off sits next to its name. */
export function Panel({ title, on, onSwitch, children, className = "", ...rest }: { title: string; on?: boolean; onSwitch?: (on: boolean) => void; children: React.ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <aside aria-label={title} className={`flex w-[312px] shrink-0 flex-col gap-[22px] overflow-y-auto overscroll-contain border-r border-line bg-canvas px-5 py-[18px] ${className}`} {...rest}>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h2 className="text-heading">{title}</h2>
        {onSwitch && <Switch on={on ?? false} onChange={onSwitch} label={`Show: ${title}`} />}
      </div>
      {children}
    </aside>
  );
}

/** A few settings that belong together, with a name when it isn't obvious. */
export function Group({ title, aside, children }: { title?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      {title && (
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium">{title}</h3>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export const hint = "text-pretty text-small text-muted";

/** A name on the left, its control on the right. */
function Control({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-7 items-center gap-3">
      <span className="w-[86px] shrink-0 truncate text-muted">{label}</span>
      {children}
    </div>
  );
}

/** The track by itself: volume, the timeline's zoom. */
export function Range({ label, value, min, max, step, onChange, onDone, className = "flex-1" }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; onDone?: () => void; className?: string }) {
  return (
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      onPointerUp={onDone}
      onKeyUp={onDone}
      className={`editor-range min-w-0 ${className}`}
      style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
    />
  );
}

export function Slider({ format, ...range }: React.ComponentProps<typeof Range> & { format?: (v: number) => string }) {
  return (
    <Control label={range.label}>
      <Range {...range} />
      <span className="tabular w-10 shrink-0 text-right text-muted">{format ? format(range.value) : range.value}</span>
    </Control>
  );
}

export function Toggle({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={`flex min-h-7 items-center justify-between gap-3 ${disabled ? "text-faint" : ""}`}>
      <span className="min-w-0">{label}</span>
      <Switch on={on} onChange={onChange} label={label} disabled={disabled} />
    </div>
  );
}

/** One of a few. `named` puts its name on the left, like the sliders; without it, it takes the full width. */
export function Segmented<T extends string>({ value, options, onChange, label, named = false }: { value: T; options: { value: T; label: React.ReactNode; title?: string }[]; onChange: (v: T) => void; label: string; named?: boolean }) {
  const control = (
    <div role="radiogroup" aria-label={label} className="flex min-w-0 flex-1 rounded-control bg-sunken p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className="flex h-7 min-w-0 flex-auto cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] px-1.5 text-small font-medium text-muted transition-colors duration-75 hover:text-text aria-checked:bg-canvas aria-checked:text-text"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
  return named ? <Control label={label}>{control}</Control> : <div className="flex">{control}</div>;
}

/** Square colors to pick from, and any other one. */
export function Swatches({ label, colors, value, onChange, custom = true }: { label: string; colors: readonly string[]; value: string | null; onChange: (color: string) => void; custom?: boolean }) {
  const picked = value?.toLowerCase() ?? "";
  const other = picked && !colors.some((c) => c.toLowerCase() === picked);
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={picked === c.toLowerCase()} aria-label={c} title={c} onClick={() => onChange(c)} className={swatch(picked === c.toLowerCase())} style={{ background: c }} />
      ))}
      {custom && <span className={`${swatch(Boolean(other))} relative overflow-hidden`} style={{ background: other ? picked : "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}>
        <input type="color" aria-label="Any other color" title="Any other color" value={picked || "#ffffff"} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </span>}
    </div>
  );
}
const ring = (on: boolean) => (on ? "shadow-[0_0_0_2px_var(--canvas),0_0_0_4px_var(--text)]" : "shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]");
const swatch = (on: boolean) => `size-8 shrink-0 cursor-pointer rounded-control ${ring(on)}`;
/** A picture to pick: a wallpaper, a gradient. */
export const tile = (on: boolean) => `relative block aspect-[4/3] cursor-pointer overflow-hidden rounded-control ${ring(on)}`;

/** Zooms, texts, notes: when, what, and a way to delete it. */
export function Parts({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-line overflow-hidden rounded-card border border-line">{children}</ul>;
}
export function PartRow({ at, icon, picked, onPick, onDelete, deleteLabel = "Delete", children }: { at: string; icon?: IconName; picked: boolean; onPick: () => void; onDelete: () => void; deleteLabel?: string; children: React.ReactNode }) {
  return (
    <li className={`flex h-11 items-center gap-1 pr-1.5 ${picked ? "bg-sunken" : ""}`}>
      <button type="button" onClick={onPick} aria-pressed={picked} className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 pl-3 text-left">
        {icon && <Icon name={icon} className="text-muted" />}
        <span className="min-w-0 flex-1 truncate">{children}</span>
        <span className="tabular shrink-0 text-small text-muted">{at}</span>
      </button>
      <button type="button" onClick={onDelete} aria-label={deleteLabel} title={deleteLabel} className={iconBtn("sm")}>
        <Icon name="trash-2" size={14} />
      </button>
    </li>
  );
}

// ---- The timeline -----------------------------------------------------------------------------

/** Back to the start, 5 seconds back, play, 5 seconds on, to the end. */
export function Transport({ playing, onToggle, onStart, onBack, onForward, onEnd }: { playing: boolean; onToggle: () => void; onStart: () => void; onBack: () => void; onForward: () => void; onEnd: () => void }) {
  const side = iconBtn("md", "max-sm:hidden!");
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={onStart} aria-label="To the start" title="To the start" className={side}>
        <Icon name="skip-back" size={18} />
      </button>
      <button type="button" onClick={onBack} aria-label="Back 5 seconds" title="Back 5 seconds" className={side}>
        <Icon name="rewind" size={18} />
      </button>
      <button type="button" onClick={onToggle} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (space)" : "Play (space)"} className="mx-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-brand text-on-brand transition-colors duration-75 hover:bg-brand-hover">
        <Icon name={playing ? "pause" : "play"} size={17} className={`fill-current ${playing ? "" : "ml-0.5"}`} />
      </button>
      <button type="button" onClick={onForward} aria-label="Forward 5 seconds" title="Forward 5 seconds" className={side}>
        <Icon name="fast-forward" size={18} />
      </button>
      <button type="button" onClick={onEnd} aria-label="To the end" title="To the end" className={side}>
        <Icon name="skip-forward" size={18} />
      </button>
    </div>
  );
}

/** The timeline's bar: what you can add on the left, play in the middle, time and zoom on the right. */
export const timelineBar = "grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2";
/** One row of the timeline, and its name. */
export const track = "relative mt-1.5 h-9 overflow-clip rounded-control bg-ground";
/** All the rows, with the ruler. Each row clips itself, so the playhead's dot can stick out at either end. */
export const tracks = "relative min-w-0 flex-1 cursor-pointer touch-none select-none";
export const trackName = "mt-1.5 flex h-9 items-center text-small text-muted";
/** The two ends of what's kept. */
export const trimHandle = "absolute inset-y-0 z-30 grid w-2.5 cursor-ew-resize place-items-center rounded-[4px] bg-text before:h-3.5 before:w-0.5 before:rounded-full before:bg-canvas";
/** The scroll bar under a timeline that's zoomed in. Its ends stretch it. */
export const scroller = {
  bar: "relative h-2 flex-1 cursor-pointer rounded-full bg-ground",
  view: "absolute inset-y-0 cursor-grab rounded-full bg-line-strong active:cursor-grabbing",
  end: "absolute inset-y-0 w-2.5 cursor-ew-resize rounded-full bg-control",
};

/** The orange line: now. */
export const playheadLine = "pointer-events-none absolute z-40 w-0.5 bg-signal";
export const PlayheadDot = () => <span className="absolute -left-[5px] -top-1 size-3 rounded-full bg-signal shadow-[0_0_0_4px_color-mix(in_srgb,var(--signal)_30%,transparent)]" />;

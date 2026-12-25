"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PartBar, Waveform } from "@/components/video-editor";
import "./studio-editor.css";
import { TEXT_FONTS, fontOf, loadTextFonts, textBox } from "@/lib/studio/text";
import { type Size, type Step, OUTPUT, decodeSounds, exportMp4, exportToCloud, sizesFor } from "@/lib/studio/export";
import {
  type Corner,
  type Edits,
  type StudioRecording,
  type Zoom,
  ASPECTS,
  CAMERA_LAYOUTS,
  CAMERA_TRANSITIONS,
  type CameraChange,
  type CameraLayout,
  type CameraTransition,
  type BlurArea,
  type SpeedPart,
  SPEEDS,
  type TextAnim,
  type TextLayer,
  type CursorFixes,
  type Input,
  type Paths,
  TEXT_ANIMS,
  applySpots,
  aspectRatio,
  baseLayout,
  isSplit,
  autoZooms,
  buildPaths,
  defaultEdits,
  keptLength,
  keptRanges,
  loadFromCloud,
  loadFromExtension,
  deleteFromExtension,
  STUDIO_EXT_KEY,
  pathAt,
  readInput,
  shiftInput,
} from "@/lib/studio/project";
import { CursorFinder } from "@/lib/studio/cursor-finder";
import type { Heard } from "@/lib/studio/sound-job";
import { SoundPlayer } from "@/lib/studio/sound-player";
import { BACKGROUNDS, drawFrame, screenMapping, screenPlaceAt } from "@/lib/studio/render";
import { WALLPAPERS, backgroundBlob, listUploads, loadBackground, removeUpload, saveUpload, wallpaperUrl } from "@/lib/studio/backgrounds";
import type { Grant } from "@/lib/upload-video";

// The Studio editor: recordings made in the extension's Studio mode (screen, camera and sound
// apart, plus the mouse, clicks and typing). Auto zoom, the smooth cursor, the camera's place
// and the background are set here; the finished video is made in the browser and either
// downloaded as an MP4 or saved to the person's own Cloudflare.

export type StudioSource = { kind: "local"; id: string; extensionId: string | null } | { kind: "cloud"; base: string; space: string; id: string };

const BUCKETS = 1600; // slices of the sound row, at least
const NEW_PART = 3;
const SHOW_MS = 80; // how often the editor follows the playhead while playing
const STEP_TEXT: Record<Step, string> = {
  preparing: "Getting ready…",
  rendering: "Making your video…",
  uploading: "Uploading…",
  sources: "Keeping the originals for later edits…",
  finishing: "Finishing…",
};

function clock(seconds: number) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const share = ((value - min) / (max - min)) * 100;
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-[13px] text-muted">{label}</span>
        <span className="tabular text-[13px] font-semibold">{format ? format(value) : value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-range mt-2 w-full"
        style={{ "--fill": `${share}%` } as React.CSSProperties}
      />
    </label>
  );
}

function Toggle({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center justify-between py-0.5 text-[14px] disabled:opacity-40">
      <span>{label}</span>
      <span className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors ${on ? "bg-text" : "bg-line-strong"}`}>
        <span className={`absolute top-[3px] size-4 rounded-full bg-canvas shadow-sm transition-[left] ${on ? "left-[19px]" : "left-[3px]"}`} />
      </span>
    </button>
  );
}

/** A row of choices, one picked. */
/** A small number box: type a value, or use the arrow keys (hold Shift for steps of 10). */
function NumberField({ label, value, onChange, min, max, suffix }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; suffix?: string }) {
  const [text, setText] = useState(String(Math.round(value)));
  const [editing, setEditing] = useState(false);
  const shown = editing ? text : String(Math.round(value));
  const commit = (raw: string) => {
    const n = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(n)) return;
    onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
  };
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[12px] text-muted">{label}</span>
      <span className="flex h-9 items-center rounded-[10px] border border-line px-2.5 focus-within:border-line-strong">
        <input
          type="text"
          inputMode="numeric"
          value={shown}
          onFocus={() => {
            setText(String(Math.round(value)));
            setEditing(true);
          }}
          onBlur={() => setEditing(false)}
          onChange={(e) => {
            setText(e.target.value);
            commit(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            const next = Math.round(value) + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1);
            setText(String(next));
            commit(String(next));
          }}
          className="tabular w-full min-w-0 bg-transparent text-[13px] outline-none"
        />
        {suffix && <span className="text-[12px] text-faint">{suffix}</span>}
      </span>
    </label>
  );
}

/** `snug`: many options in one row; each is as wide as its label instead of all being equal. */
function Segmented<T extends string>({ value, options, onChange, label, snug }: { value: T; options: { value: T; label: React.ReactNode; title?: string }[]; onChange: (v: T) => void; label: string; snug?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-[11px] bg-sunken p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`flex h-8 items-center justify-center gap-1.5 rounded-[8px] font-semibold transition-colors ${snug ? "flex-auto px-0.5 text-[12px]" : "flex-1 text-[13px]"} ${
            value === o.value ? "bg-surface text-text shadow-[0_1px_2px_rgba(0,0,0,.08),0_0_0_1px_rgba(0,0,0,.04)]" : "text-muted hover:text-text"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Plain colours offered in the Frame panel; any other one can be picked too.
const COLORS = ["#ffffff", "#f4f4f5", "#d4d4d8", "#18181b", "#0f172a", "#f35733", "#f59e0b", "#16a34a", "#2563eb", "#8b5cf6"];

type BgTab = "gradient" | "color" | "wallpaper";

/** The background choices: gradient, colour or wallpaper, and the person's own pictures. */
function BackgroundPicker({ value, onChange }: { value: Edits["background"]; onChange: (next: Partial<Edits["background"]>) => void }) {
  const kind = value.kind ?? "gradient";
  const [tab, setTab] = useState<BgTab>(kind === "color" ? "color" : kind === "image" ? "wallpaper" : "gradient");
  const [uploads, setUploads] = useState<{ ref: string; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Pictures uploaded earlier in this browser.
  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    listUploads().then(async (refs) => {
      const out: { ref: string; url: string }[] = [];
      for (const ref of refs) {
        const blob = await backgroundBlob(ref);
        if (blob) {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          out.push({ ref, url });
        }
      }
      if (!cancelled) setUploads(out);
    });
    return () => {
      cancelled = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const tile = (on: boolean) =>
    `relative aspect-[4/3] overflow-hidden rounded-[10px] transition-transform hover:scale-[1.04] ${on ? "ring-2 ring-text ring-offset-2 ring-offset-canvas" : "ring-1 ring-black/5"}`;

  async function upload(file: File | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    try {
      const ref = await saveUpload(file);
      const blob = await backgroundBlob(ref);
      if (blob) setUploads((list) => [...list, { ref, url: URL.createObjectURL(blob) }]);
      setTab("wallpaper");
      onChange({ kind: "image", image: ref });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3.5">
      <Segmented<BgTab>
        label="Background type"
        value={tab}
        onChange={setTab}
        options={[
          { value: "gradient", label: "Gradient" },
          { value: "color", label: "Color" },
          { value: "wallpaper", label: "Wallpaper" },
        ]}
      />

      {tab === "gradient" && (
        <div className="grid grid-cols-4 gap-2">
          {BACKGROUNDS.map((b, i) => (
            <button
              key={b.name}
              type="button"
              aria-label={b.name}
              title={b.name}
              onClick={() => onChange({ kind: "gradient", preset: i })}
              className={tile(kind === "gradient" && value.preset === i)}
              style={{ background: `linear-gradient(${b.angle}deg, ${b.stops.join(", ")})` }}
            />
          ))}
        </div>
      )}

      {tab === "color" && (
        <>
          <div className="grid grid-cols-5 gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                title={c}
                onClick={() => onChange({ kind: "color", color: c })}
                className={`aspect-square rounded-full transition-transform hover:scale-[1.06] ${
                  kind === "color" && value.color?.toLowerCase() === c ? "ring-2 ring-text ring-offset-2 ring-offset-canvas" : "ring-1 ring-black/10"
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
          <label className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface p-1.5 pr-3 text-[13px]">
            <span className="relative size-8 shrink-0 overflow-hidden rounded-[8px] ring-1 ring-black/10" style={{ background: value.color || "#18181b" }}>
              <input
                type="color"
                aria-label="Pick any color"
                value={value.color || "#18181b"}
                onChange={(e) => onChange({ kind: "color", color: e.target.value })}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </span>
            <span className="font-medium">Custom</span>
            <input
              type="text"
              spellCheck={false}
              aria-label="Color code"
              defaultValue={value.color || "#18181b"}
              key={value.color}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (/^#?[0-9a-f]{6}$/i.test(v)) onChange({ kind: "color", color: (v.startsWith("#") ? v : `#${v}`).toLowerCase() });
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className="ml-auto w-[84px] rounded-[6px] bg-sunken px-2 py-1 font-mono text-[12px] uppercase outline-none focus:ring-1 focus:ring-line-strong"
            />
          </label>
        </>
      )}

      {tab === "wallpaper" && (
        <div className="grid grid-cols-3 gap-2">
          {WALLPAPERS.map((w) => {
            const ref = `wallpaper:${w.id}`;
            return (
              <button
                key={w.id}
                type="button"
                aria-label={w.name}
                title={w.name}
                onClick={() => onChange({ kind: "image", image: ref })}
                className={tile(kind === "image" && value.image === ref)}
                style={{ backgroundImage: `url(${wallpaperUrl(w.id, true)})`, backgroundSize: "cover", backgroundPosition: "center" }}
              />
            );
          })}
          {uploads.map((u) => (
            <div key={u.ref} className="group/up relative">
              <button
                type="button"
                aria-label="Your picture"
                onClick={() => onChange({ kind: "image", image: u.ref })}
                className={`${tile(kind === "image" && value.image === u.ref)} w-full`}
                style={{ backgroundImage: `url(${u.url})`, backgroundSize: "cover", backgroundPosition: "center" }}
              />
              <button
                type="button"
                aria-label="Remove this picture"
                onClick={() => {
                  removeUpload(u.ref);
                  setUploads((list) => list.filter((x) => x.ref !== u.ref));
                  if (value.image === u.ref) onChange({ kind: "gradient" });
                }}
                className="absolute -right-1.5 -top-1.5 hidden size-5 place-items-center rounded-full bg-text text-[11px] leading-none text-canvas shadow group-hover/up:grid"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files?.[0]);
        }}
        className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-dashed border-line-strong px-3 py-3 text-[13px] font-semibold text-muted transition-colors hover:border-text hover:text-text disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
          <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
        </svg>
        {busy ? "Adding…" : "Upload your own"}
      </button>
    </div>
  );
}

/** A small picture of a camera layout: the frame, the screen in it, and where the camera goes. */
function LayoutThumb({ layout, shape, ratio }: { layout: CameraLayout; shape: string; ratio: number }) {
  const large = layout.endsWith("-lg");
  const cam = shape === "circle" || shape === "squircle" ? { w: large ? 38 : 22, h: large ? 38 : 22 } : { w: large ? 46 : 28, h: large ? 34 : 21 };
  const radius = shape === "circle" ? "9999px" : shape === "square" ? "2px" : shape === "squircle" ? "30%" : "18%";
  const pos = layout.slice(0, 2);
  if (isSplit(layout)) {
    const left = layout === "split-l";
    return (
      <span className="relative block w-full overflow-hidden rounded-[7px] bg-sunken" style={{ aspectRatio: String(ratio) }}>
        <span className="absolute inset-y-[24%] rounded-[3px] bg-surface shadow-sm ring-1 ring-black/5" style={{ [left ? "left" : "right"]: "40%", [left ? "right" : "left"]: "6%" }} />
        <span className="absolute inset-y-[8%] w-[30%] rounded-[3px] bg-text/70 shadow-sm" style={{ [left ? "left" : "right"]: "6%" }} />
      </span>
    );
  }
  return (
    <span className="relative block w-full overflow-hidden rounded-[7px] bg-sunken" style={{ aspectRatio: String(ratio) }}>
      {layout !== "full" && <span className="absolute inset-[16%] rounded-[3px] bg-surface shadow-sm ring-1 ring-black/5" />}
      {layout === "full" && <span className="absolute inset-0 bg-text/55" />}
      {layout === "hidden" && (
        <span className="absolute bottom-[8%] left-[6%] rounded-full border border-dashed border-text/40" style={{ width: `${cam.w}%`, aspectRatio: `${cam.w}/${cam.h}` }} />
      )}
      {layout !== "full" && layout !== "hidden" && (
        <span
          className="absolute bg-text/70 shadow-sm"
          style={{
            width: `${cam.w}%`,
            aspectRatio: `${cam.w}/${cam.h}`,
            borderRadius: radius,
            [pos.startsWith("t") ? "top" : "bottom"]: "8%",
            [pos.endsWith("l") ? "left" : "right"]: "6%",
          }}
        />
      )}
    </span>
  );
}

/** How a transition moves, drawn as its curve. */
function EaseCurve({ kind }: { kind: CameraTransition }) {
  const d: Record<CameraTransition, string> = {
    smooth: "M2 18C9 18 11 2 18 2",
    ease: "M2 18C4 6 9 2 18 2",
    quart: "M2 18C12 18 8 2 18 2",
    spring: "M2 18C5 2 10 -1 13 3S16 2 18 2",
    fade: "M2 10h16",
    cut: "M2 18h8V2h8",
  };
  return (
    <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      {kind === "fade" ? (
        <>
          <path d="M2 4l16 12" opacity=".45" />
          <path d="M2 16l16-12" />
        </>
      ) : (
        <path d={d[kind]} />
      )}
    </svg>
  );
}

// ---- Text settings ----
const WEIGHT_NAMES: Record<number, string> = { 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Black" };
const TEXT_COLORS = ["#ffffff", "#18181b", "#f35733", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"];

function ColorRow({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={label}>
      {TEXT_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={c}
          onClick={() => onChange(c)}
          className={`size-7 rounded-full ${value.toLowerCase() === c ? "ring-2 ring-text ring-offset-2 ring-offset-canvas" : "ring-1 ring-black/10"}`}
          style={{ background: c }}
        />
      ))}
      <span className="relative size-7 overflow-hidden rounded-full ring-1 ring-black/10" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}>
        <input type="color" aria-label="Pick any color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </span>
    </div>
  );
}

function AnimGrid({ value, onChange, label }: { value: TextAnim; onChange: (a: TextAnim) => void; label: string }) {
  return (
    <div>
      <span className="text-[13px] text-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="mt-2 grid grid-cols-3 gap-1 rounded-[11px] bg-sunken p-1">
        {TEXT_ANIMS.map((a) => (
          <button
            key={a.value}
            type="button"
            role="radio"
            aria-checked={value === a.value}
            onClick={() => onChange(a.value)}
            className={`h-8 rounded-[8px] text-[12px] font-semibold transition-colors ${value === a.value ? "bg-surface text-text shadow-sm ring-1 ring-line" : "text-muted hover:text-text"}`}
          >
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const selectClass = "h-9 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-text";

function TextSettings({ layer, onChange }: { layer: TextLayer; onChange: (patch: Partial<TextLayer>) => void }) {
  const font = fontOf(layer.font);
  return (
    <>
      <Group title="Text">
        <textarea
          value={layer.text}
          onChange={(e) => onChange({ text: e.target.value })}
          rows={3}
          aria-label="Text"
          className="w-full resize-y rounded-[10px] border border-line bg-surface px-3 py-2 text-[14px] leading-snug outline-none focus-visible:ring-2 focus-visible:ring-text"
        />
      </Group>
      <Group title="Font">
        <select
          aria-label="Font"
          value={layer.font}
          onChange={(e) => {
            const f = fontOf(e.target.value);
            // Keep the weight if the new font has it, else the closest one it has.
            const weight = f.weights.includes(layer.weight) ? layer.weight : f.weights.reduce((a, b) => (Math.abs(b - layer.weight) < Math.abs(a - layer.weight) ? b : a));
            onChange({ font: f.name, weight });
          }}
          className={selectClass}
        >
          {TEXT_FONTS.map((f) => (
            <option key={f.name} value={f.name}>
              {f.name}
            </option>
          ))}
        </select>
        <select aria-label="Weight" value={layer.weight} onChange={(e) => onChange({ weight: Number(e.target.value) })} className={selectClass} disabled={font.weights.length < 2}>
          {font.weights.map((w) => (
            <option key={w} value={w}>
              {WEIGHT_NAMES[w] ?? w}
            </option>
          ))}
        </select>
        <Slider label="Size" value={layer.size} min={0.025} max={0.2} step={0.005} format={(v) => `${Math.round(v * 1000) / 10}%`} onChange={(v) => onChange({ size: v })} />
        <Segmented
          label="Align"
          value={layer.align}
          options={[
            { value: "left", label: "Left" },
            { value: "center", label: "Center" },
            { value: "right", label: "Right" },
          ]}
          onChange={(align) => onChange({ align })}
        />
        <Toggle label="Italic" on={Boolean(layer.italic)} onChange={(italic) => onChange({ italic })} />
      </Group>
      <Group title="Color">
        <ColorRow label="Text color" value={layer.color} onChange={(color) => onChange({ color })} />
      </Group>
      <Group title="Style">
        <Toggle label="Shadow" on={Boolean(layer.shadow)} onChange={(shadow) => onChange({ shadow })} />
        <Toggle label="Background" on={Boolean(layer.background?.on)} onChange={(on) => onChange({ background: { color: "#18181b", ...layer.background, on } })} />
        {layer.background?.on && <ColorRow label="Background color" value={layer.background.color} onChange={(color) => onChange({ background: { on: true, color } })} />}
      </Group>
      <Group title="Animation">
        <AnimGrid label="Comes in" value={layer.in} onChange={(a) => onChange({ in: a })} />
        <AnimGrid label="Goes out" value={layer.out} onChange={(a) => onChange({ out: a })} />
        <Slider label="Speed" value={layer.animDuration} min={0.15} max={1.5} step={0.05} format={(v) => `${v.toFixed(2)} s`} onChange={(v) => onChange({ animDuration: v })} />
      </Group>
      <Group title="Position">
        <Segmented
          label="Position"
          value={layer.x === 0.5 && [0.16, 0.5, 0.84].includes(layer.y) ? (layer.y === 0.16 ? "top" : layer.y === 0.5 ? "middle" : "bottom") : ("" as "top")}
          options={[
            { value: "top", label: "Top" },
            { value: "middle", label: "Middle" },
            { value: "bottom", label: "Bottom" },
          ]}
          onChange={(p) => onChange({ x: 0.5, y: p === "top" ? 0.16 : p === "middle" ? 0.5 : 0.84 })}
        />
        <p className="text-[12px] text-muted">Or drag it on the preview.</p>
      </Group>
    </>
  );
}

function Group({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="space-y-3.5 border-t border-line px-5 py-5 first:border-t-0">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-muted" style={{ fontFamily: "inherit", letterSpacing: "normal" }}>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

const icon = (d: React.ReactNode, size = 20) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const ICONS = {
  background: icon(
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <rect x="7" y="8" width="10" height="8" rx="1.5" />
    </>,
  ),
  zoom: icon(
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2M11 8.5v5M8.5 11h5" />
    </>,
  ),
  cursor: icon(<path d="M5 3.5l13 6.2-5.6 1.8 3.6 6.6-2.6 1.4-3.6-6.6L5.5 16.9z" />),
  camera: icon(
    <>
      <circle cx="12" cy="9" r="3.6" />
      <path d="M5 20c1.2-3.4 3.9-5 7-5s5.8 1.6 7 5" />
    </>,
  ),
  sound: icon(<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" />),
  pet: icon(
    <>
      <ellipse cx="12" cy="15.5" rx="4.2" ry="3.6" />
      <circle cx="6" cy="10.5" r="1.8" />
      <circle cx="9.6" cy="6.6" r="1.8" />
      <circle cx="14.4" cy="6.6" r="1.8" />
      <circle cx="18" cy="10.5" r="1.8" />
    </>,
  ),
  text: icon(<path d="M5 6V5h14v1M12 5v14M9 19h6" />),
  addText: icon(<path d="M5 6V5h14v1M12 5v14M9 19h6" />, 16),
  blur: icon(<><rect x="4" y="5" width="16" height="14" rx="2.5" /><path d="M8 9h.01M12 9h.01M16 9h.01M10 12h.01M14 12h.01M8 15h.01M12 15h.01M16 15h.01" strokeWidth="2.6" /></>),
  speed: icon(<path d="M5 17l5-5-5-5M12 17l5-5-5-5" />, 16),
  addBlur: icon(<><rect x="4" y="5" width="16" height="14" rx="2.5" /><path d="M8 9h.01M12 9h.01M16 9h.01M10 12h.01M14 12h.01M8 15h.01M12 15h.01M16 15h.01" strokeWidth="2.6" /></>, 16),
  play: icon(<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />, 18),
  pause: icon(
    <>
      <rect x="6.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" />
      <rect x="14" y="5" width="3.5" height="14" rx="1" fill="currentColor" />
    </>,
    18,
  ),
  back: icon(<path d="M11 7l-5 5 5 5M18 7l-5 5 5 5" />, 18),
  forward: icon(<path d="M13 7l5 5-5 5M6 7l5 5-5 5" />, 18),
  toStart: icon(<path d="M6 6v12M18 6l-8 6 8 6z" />, 18),
  toEnd: icon(<path d="M18 6v12M6 6l8 6-8 6z" />, 18),
  cut: icon(
    <>
      <circle cx="6" cy="7" r="2.5" />
      <circle cx="6" cy="17" r="2.5" />
      <path d="M8.2 8.3L19 17M8.2 15.7L19 7" />
    </>,
    18,
  ),
  addZoom: icon(
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2M11 8.5v5M8.5 11h5" />
    </>,
    18,
  ),
  trash: icon(<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />, 18),
  undo: icon(<path d="M9 7L5 11l4 4M5 11h9a5 5 0 0 1 0 10h-2" />, 18),
  redo: icon(<path d="M15 7l4 4-4 4M19 11h-9a5 5 0 0 0 0 10h2" />, 18),
  sparkle: icon(<path d="M12 3c.6 4.2 1.8 5.4 6 6-4.2.6-5.4 1.8-6 6-.6-4.2-1.8-5.4-6-6 4.2-.6 5.4-1.8 6-6zM18.5 15.5c.3 1.6.8 2.1 2.5 2.5-1.7.4-2.2.9-2.5 2.5-.3-1.6-.8-2.1-2.5-2.5 1.7-.4 2.2-.9 2.5-2.5z" />, 18),
  download: icon(<path d="M12 4v11M7 10l5 5 5-5M5 20h14" />, 18),
  cloud: icon(<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18zM12 11v6M9.5 13.5L12 11l2.5 2.5" />, 18),
  target: icon(
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
    </>,
    16,
  ),
  follow: icon(<path d="M5 3.5l13 6.2-5.6 1.8 3.6 6.6-2.6 1.4-3.6-6.6L5.5 16.9z" />, 16),
};
type Panel = "background" | "zoom" | "cursor" | "camera" | "text" | "blur" | "sound" | "pet";
const PANELS: { key: Panel; label: string }[] = [
  { key: "background", label: "Frame" },
  { key: "zoom", label: "Zoom" },
  { key: "cursor", label: "Cursor" },
  { key: "camera", label: "Camera" },
  { key: "text", label: "Text" },
  { key: "blur", label: "Blur" },
  { key: "sound", label: "Sound" },
  // Some accounts only (the `pet` prop).
  { key: "pet", label: "Pet" },
];

/** Where a new pet sits: bottom right, 220 px tall at 1080p. */
const NEW_PET = { show: true, x: 0.86, y: 0.76, size: 220 };
/** The pet's box on a canvas (its full size, before it shrinks for a zoom). */
function petBox(pet: { x: number; y: number; size: number }, W: number, H: number) {
  const h = (pet.size * Math.min(W, H)) / 1080;
  const w = (h * 1199) / 1492;
  return { x: pet.x * W - w / 2, y: pet.y * H - h / 2, w, h };
}

/** The nine spots the pet can be snapped to: rows top/middle/bottom, columns left/middle/right. */
const PET_SPOTS = ["00", "01", "02", "10", "11", "12", "20", "21", "22"] as const;
/** Where the pet's middle goes so the drawing (not its empty box) sits a little in from the edges. */
function petSpot(spot: string, size: number, W: number, H: number) {
  const s = (size * Math.min(W, H)) / 1080 / 1492;
  const m = Math.min(W, H) * 0.03;
  // The drawing reaches this far from the box's middle, in the artwork's units.
  const [left, right, top, bottom] = [376, 572, 565, 654];
  const r = +spot[0];
  const c = +spot[1];
  const x = c === 0 ? m + left * s : c === 2 ? W - m - right * s : W / 2 + ((left - right) / 2) * s;
  const y = r === 0 ? m + top * s : r === 2 ? H - m - bottom * s : H / 2 + ((top - bottom) / 2) * s;
  return { x: Math.min(1, Math.max(0, x / W)), y: Math.min(1, Math.max(0, y / H)) };
}

/** Steps for the timeline's ruler: about one mark per 90 px. */
function rulerStep(span: number, width: number) {
  const want = (span / Math.max(1, width)) * 90;
  return [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find((s) => s >= want) ?? 600;
}
const short = (t: number) => {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${(Number.isInteger(sec) ? String(sec) : sec.toFixed(1)).padStart(Number.isInteger(sec) ? 2 : 4, "0")}`;
};

// ---- Timeline ----
// Its own component, with its own zoom and scroll: zooming or scrolling it redraws only the
// timeline, not the whole editor (which made zooming a long video choppy).
type Picked = { kind: "zoom" | "cut" | "camera" | "text" | "blur" | "speed"; id: number } | null;
type TimelineProps = {
  addSpeed: () => void;
  speeds: SpeedPart[];
  setSpeed: (id: number, patch: Partial<SpeedPart>) => void;
  addBlur: () => void;
  addCut: () => void;
  addText: () => void;
  addZoom: (start?: number) => void;
  blurs: BlurArea[];
  cameraChanges: CameraChange[];
  canRedo: boolean;
  canUndo: boolean;
  change: (fn: (e: Edits) => Edits) => void;
  duration: number;
  edits: Edits;
  hasCamera: boolean;
  kept: number;
  peaks: Float32Array | null;
  picked: Picked;
  playing: boolean;
  redo: () => void;
  removePicked: () => void;
  seek: (t: number) => void;
  setBlur: (id: number, patch: Partial<BlurArea>) => void;
  setCameraChange: (id: number, patch: Partial<CameraChange>) => void;
  setPanel: (p: Panel) => void;
  setPicked: (p: Picked) => void;
  setText: (id: number, patch: Partial<TextLayer>) => void;
  setZoom: (id: number, patch: Partial<Zoom>) => void;
  texts: TextLayer[];
  time: number;
  undo: () => void;
  video: React.RefObject<HTMLVideoElement | null>;
};

/**
 * The playhead. While playing it moves by itself with every frame, so nothing else on the
 * timeline (which can be hundreds of parts) has to be drawn again for it.
 */
function Playhead({ time, playing, video, start, span, width }: { time: number; playing: boolean; video: TimelineProps["video"]; start: number; span: number; width: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const place = () => {
      const t = (playing && video.current?.currentTime) || time;
      if (ref.current) ref.current.style.transform = `translateX(${((t - start) / span) * width}px)`;
      if (playing) frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [time, playing, video, start, span, width]);
  return (
    <div ref={ref} className="pointer-events-none absolute -left-px bottom-0 top-3 z-40 w-0.5 bg-text will-change-transform" data-testid="playhead">
      <span className="absolute -left-[5px] -top-1 size-3 rounded-full bg-text ring-2 ring-surface" />
    </div>
  );
}

function Timeline({
  addSpeed,
  speeds,
  setSpeed,
  addBlur,
  addCut,
  addText,
  addZoom,
  blurs,
  cameraChanges,
  canRedo,
  canUndo,
  change,
  duration,
  edits,
  hasCamera,
  kept,
  peaks,
  picked,
  playing,
  redo,
  removePicked,
  seek,
  setBlur,
  setCameraChange,
  setPanel,
  setPicked,
  setText,
  setZoom,
  texts,
  time,
  undo,
  video,
}: TimelineProps) {
  const speedPicked = picked?.kind === "speed" ? (speeds.find((s) => s.id === picked.id) ?? null) : null;
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ start: number; end: number } | null>(null);
  // How wide the tracks are, for spacing the ruler's marks.
  const [timelineWidth, setTimelineWidth] = useState(1000);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setTimelineWidth(el.clientWidth || 1000));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const shown = view ?? { start: 0, end: duration };
  const span = Math.max(0.5, shown.end - shown.start);
  const at = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el || !duration) return 0;
      const r = el.getBoundingClientRect();
      return Math.min(duration, Math.max(0, shown.start + ((clientX - r.left) / r.width) * span));
    },
    [duration, shown.start, span],
  );
  const pct = (t: number) => `${((t - shown.start) / span) * 100}%`;
  const len = (t: number) => `${(t / span) * 100}%`;
  /** A window `length` seconds long from `start`, kept inside the video (null: the whole video). */
  const windowFor = useCallback(
    (start: number, length: number) => {
      const l = Math.min(duration, Math.max(Math.min(2, duration), length));
      const st = Math.min(Math.max(0, start), duration - l);
      return l >= duration - 0.001 ? null : { start: st, end: st + l };
    },
    [duration],
  );
  const setWindow = (start: number, length: number) => setView(windowFor(start, length));
  // Ctrl/⌘ + wheel (or a pinch) zooms the timeline around the mouse; a sideways scroll moves it.
  // Wheel events come much faster than a long video's timeline can redraw, so each one builds on
  // the last one (kept here), not on the last redraw, and the view is set once per frame.
  // Otherwise most of them would start from the same old window and get lost ("resistance").
  const wheelWindow = useRef<{ start: number; end: number } | null>(null);
  const wheelFrame = useRef(0);
  useEffect(() => {
    // Something else moved the timeline (the slider, the scrollbar, playback): start from there.
    if (!wheelFrame.current) wheelWindow.current = null;
  }, [view]);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const zooming = e.ctrlKey || e.metaKey;
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const cur = wheelWindow.current ?? (view ? { ...view } : { start: 0, end: duration });
      const curSpan = Math.max(0.5, cur.end - cur.start);
      let next: { start: number; end: number } | null;
      if (zooming) {
        e.preventDefault();
        const r = el.getBoundingClientRect();
        const around = cur.start + ((e.clientX - r.left) / r.width) * curSpan;
        const length = curSpan * Math.exp(e.deltaY * 0.01);
        next = windowFor(around - ((around - cur.start) / curSpan) * length, length);
      } else if (sideways && (view || wheelWindow.current)) {
        e.preventDefault();
        next = windowFor(cur.start + (e.deltaX / el.clientWidth) * curSpan, curSpan);
      } else return;
      wheelWindow.current = next ?? { start: 0, end: duration };
      if (!wheelFrame.current)
        wheelFrame.current = requestAnimationFrame(() => {
          wheelFrame.current = 0;
          const w = wheelWindow.current;
          setView(w && w.end - w.start < duration - 0.001 ? { ...w } : null);
        });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view, duration, windowFor]);
  useEffect(() => () => cancelAnimationFrame(wheelFrame.current), []);
  // While playing zoomed in, the timeline follows the playhead (set while drawing, so the move
  // shows on the same frame; it settles at once because the new window holds the playhead).
  if (playing && view && (time > view.end - Math.max(0.2, span * 0.05) || time < view.start)) {
    const next = windowFor(time - span * 0.1, span);
    if (!next || next.start !== view.start || next.end !== view.end) setView(next);
  }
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
  function onScrollerDown(e: React.PointerEvent, mode: "track" | "move" | "start" | "end") {
    e.stopPropagation();
    if (e.button !== 0 || !scrollerRef.current) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const r = scrollerRef.current.getBoundingClientRect();
    const timeAt = (x: number) => ((x - r.left) / r.width) * duration;
    const begin = { start: shown.start, end: shown.end, grab: timeAt(e.clientX) };
    if (mode === "track") setWindow(begin.grab - span / 2, span);
    const move = (ev: PointerEvent) => {
      const t = timeAt(ev.clientX);
      if (mode === "move" || mode === "track") setWindow(begin.start + (t - begin.grab), span);
      else if (mode === "start") setWindow(Math.min(t, begin.end - 2), begin.end - Math.min(t, begin.end - 2));
      else setWindow(begin.start, Math.max(2, t - begin.start));
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }
  // The timeline's zoom as the slider shows it: 0 is the whole video, 1 is 2 seconds across. The
  // same scale the slider sets (length = duration × (2 / duration)^level), so it never jumps.
  const zoomRange = Math.log(Math.min(2, duration) / duration);
  const zoomLevel = duration > 2 && zoomRange < 0 ? Math.min(1, Math.max(0, Math.log(span / duration) / zoomRange)) : 0;
  const tick = rulerStep(span, timelineWidth);
  const ticks: number[] = [];
  for (let t = Math.ceil(shown.start / tick) * tick; t <= shown.end + 1e-6; t += tick) ticks.push(Math.round(t * 1000) / 1000);

  return (
      <section className="shrink-0 border-t border-line bg-surface" aria-label="Timeline">
        <div className="flex items-center gap-1 border-b border-line px-3 py-2">
          <button type="button" onClick={() => addZoom()} className={buttonClass("secondary", "sm")}>
            {ICONS.addZoom}
            Zoom
          </button>
          <button type="button" onClick={addCut} className={buttonClass("secondary", "sm")}>
            {ICONS.cut}
            Cut
          </button>
          <button type="button" onClick={addText} className={buttonClass("secondary", "sm")}>
            {ICONS.addText}
            Text
          </button>
          <button type="button" onClick={addBlur} className={buttonClass("secondary", "sm")}>
            {ICONS.addBlur}
            Blur
          </button>
          <button type="button" onClick={addSpeed} className={buttonClass("secondary", "sm")}>
            {ICONS.speed}
            Speed
          </button>
          {speedPicked && (
            <div role="radiogroup" aria-label="Speed" className="ml-1 flex gap-0.5 rounded-[10px] bg-sunken p-0.5">
              {SPEEDS.map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={speedPicked.rate === r}
                  onClick={() => setSpeed(speedPicked.id, { rate: r })}
                  className={`h-8 rounded-[8px] px-2.5 text-[13px] font-semibold tabular-nums transition-colors ${
                    speedPicked.rate === r ? "bg-surface text-text shadow-sm ring-1 ring-line" : "text-muted hover:text-text"
                  }`}
                >
                  {r}×
                </button>
              ))}
            </div>
          )}
          <span className="mx-1.5 h-5 w-px bg-line" />
          <button type="button" onClick={removePicked} disabled={!picked} aria-label="Delete" title="Delete" className="grid size-9 place-items-center rounded-control text-muted hover:bg-sunken hover:text-text disabled:opacity-30">
            {ICONS.trash}
          </button>
          <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (⌘Z)" className="grid size-9 place-items-center rounded-control text-muted hover:bg-sunken hover:text-text disabled:opacity-30">
            {ICONS.undo}
          </button>
          <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (⇧⌘Z)" className="grid size-9 place-items-center rounded-control text-muted hover:bg-sunken hover:text-text disabled:opacity-30">
            {ICONS.redo}
          </button>
          <span className="ml-3 text-[13px] text-muted">
            Finished video <span className="font-semibold text-text">{clock(kept)}</span>
          </span>
          <span className="flex-1" />
          <span className="text-muted">{icon(<path d="M5 12h14" />, 16)}</span>
          <input
            type="range"
            aria-label="Timeline zoom"
            min={0}
            max={1}
            step={0.01}
            value={zoomLevel}
            onChange={(e) => {
              const k = Number(e.target.value);
              const length = duration * Math.pow(Math.min(2, duration) / duration, k);
              setWindow(Math.min(duration, Math.max(0, time)) - length / 2, length);
            }}
            className="studio-range w-32"
            style={{ "--fill": `${zoomLevel * 100}%` } as React.CSSProperties}
          />
          <span className="text-muted">{icon(<path d="M5 12h14M12 5v14" />, 16)}</span>
        </div>

        <div className="flex px-3 pb-2 pt-1">
          {/* Track names */}
          <div className="w-[88px] shrink-0 select-none pr-2 text-[12px] font-semibold text-muted">
            <div className="h-7" />
            <div className="flex h-12 items-center gap-1.5"><span className="text-[#3b82f6]">{icon(<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" />, 15)}</span> Video</div>
            <div className="mt-1.5 flex h-9 items-center gap-1.5"><span className="text-[#7c3aed]">{icon(<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>, 15)}</span> Zoom</div>
            <div className="mt-1.5 flex h-9 items-center gap-1.5"><span className="text-[#dc2626]">{icon(<><circle cx="6" cy="7" r="2.5" /><circle cx="6" cy="17" r="2.5" /><path d="M8.2 8.3L19 17M8.2 15.7L19 7" /></>, 15)}</span> Cuts</div>
            {hasCamera && <div className="mt-1.5 flex h-9 items-center gap-1.5"><span className="text-[#14b8a6]">{icon(<><circle cx="12" cy="9" r="3.4" /><path d="M5.5 19c1.1-3 3.6-4.6 6.5-4.6s5.4 1.6 6.5 4.6" /></>, 15)}</span> Camera</div>}
            <div className="mt-1.5 flex h-9 items-center gap-1.5"><span className="text-[#ec4899]">{icon(<path d="M5 6V5h14v1M12 5v14M9 19h6" />, 15)}</span> Text</div>
            <div className="mt-1.5 flex h-9 items-center gap-1.5"><span className="text-[#64748b]">{ICONS.addBlur}</span> Blur</div>
          </div>
          {/* Tracks */}
          <div ref={trackRef} className="relative min-w-0 flex-1 cursor-pointer touch-none select-none overflow-x-clip" onPointerDown={onTrackDown} data-testid="studio-timeline">
            {/* Ruler */}
            <div className="relative h-7 text-[11px] text-muted">
              {ticks.map((t) => (
                <span key={t} className="absolute bottom-0 flex -translate-x-px flex-col" style={{ left: pct(t) }}>
                  <span className="pl-1 tabular-nums">{short(t)}</span>
                  <span className="h-1.5 w-px bg-line-strong" />
                </span>
              ))}
            </div>
            {/* The recording: sound, with the trimmed ends shaded */}
            <div className="relative h-12 overflow-hidden rounded-[10px] bg-[#3b82f6]/10 ring-1 ring-inset ring-[#3b82f6]/25 [&>canvas]:text-[#3b82f6]/70">
              {peaks && <Waveform peaks={peaks} from={shown.start / (duration || 1)} to={shown.end / (duration || 1)} />}
              <div className="absolute inset-y-0 left-0 bg-canvas/80" style={{ width: pct(edits.trim.start) }} />
              <div className="absolute inset-y-0 right-0 bg-canvas/80" style={{ width: `calc(100% - ${pct(edits.trim.end)})` }} />
              {/* Sped-up parts sit on the clip itself */}
              {speeds.map((sp) => (
                <PartBar
                  key={sp.id}
                  part={sp}
                  duration={duration}
                  at={at}
                  pct={pct}
                  len={len}
                  picked={picked?.kind === "speed" && picked.id === sp.id}
                  className="border-[#d97706] bg-gradient-to-b from-[#fbbf24]/90 to-[#f59e0b]/90 text-[#422006]"
                  label="Speed"
                  onPick={() => setPicked({ kind: "speed", id: sp.id })}
                  onChange={(r) => setSpeed(sp.id, r)}
                  onDone={() => {}}
                >
                  {ICONS.speed}
                  {sp.rate}×
                </PartBar>
              ))}
              {(["start", "end"] as const).map((side) => (
                <span
                  key={side}
                  role="slider"
                  aria-label={side === "start" ? "Start" : "End"}
                  aria-valuenow={edits.trim[side]}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const el = e.currentTarget;
                    el.setPointerCapture(e.pointerId);
                    const move = (ev: PointerEvent) => {
                      const t = at(ev.clientX);
                      change((x) => ({
                        ...x,
                        trim: side === "start" ? { start: Math.min(t, x.trim.end - 0.5), end: x.trim.end } : { start: x.trim.start, end: Math.max(t, x.trim.start + 0.5) },
                      }));
                      seek(t);
                    };
                    const up = () => {
                      el.removeEventListener("pointermove", move);
                      el.removeEventListener("pointerup", up);
                    };
                    el.addEventListener("pointermove", move);
                    el.addEventListener("pointerup", up);
                  }}
                  className="absolute inset-y-0 z-30 grid w-3 -translate-x-1/2 cursor-ew-resize place-items-center rounded-[4px] bg-[#f5b301]"
                  style={{ left: pct(edits.trim[side]) }}
                >
                  <span className="h-4 w-0.5 rounded bg-black/40" />
                </span>
              ))}
            </div>
            {/* Zooms */}
            <div className="relative mt-1.5 h-9 rounded-[10px] bg-sunken" onDoubleClick={(e) => addZoom(at(e.clientX))} title="Double-click to add a zoom">
              {edits.zooms.map((z) => (
                <PartBar
                  key={z.id}
                  part={z}
                  duration={duration}
                  at={at}
                  pct={pct}
                  len={len}
                  picked={picked?.kind === "zoom" && picked.id === z.id}
                  className="border-[#6d28d9] bg-gradient-to-b from-[#8b5cf6] to-[#7c3aed] text-white"
                  label="Zoom"
                  onPick={() => {
                    setPicked({ kind: "zoom", id: z.id });
                    setPanel("zoom");
                  }}
                  onChange={(r) => setZoom(z.id, r)}
                  onDone={() => {}}
                >
                  {z.auto && ICONS.sparkle}
                  {z.level.toFixed(1)}×
                </PartBar>
              ))}
            </div>
            {/* Cuts */}
            <div className="relative mt-1.5 h-9 rounded-[10px] bg-sunken">
              {edits.cuts.map((c) => (
                <PartBar
                  key={c.id}
                  part={c}
                  duration={duration}
                  at={at}
                  pct={pct}
                  len={len}
                  picked={picked?.kind === "cut" && picked.id === c.id}
                  className="border-red-700/40 bg-[repeating-linear-gradient(135deg,#ef4444_0_6px,#dc2626_6px_12px)] text-white"
                  label="Cut"
                  onPick={() => setPicked({ kind: "cut", id: c.id })}
                  onChange={(r) => change((x) => ({ ...x, cuts: x.cuts.map((y) => (y.id === c.id ? { ...y, ...r } : y)) }))}
                  onDone={() => {}}
                >
                  Cut
                </PartBar>
              ))}
            </div>
            {/* Camera: the starting layout, then each change (drag to move it) */}
            {hasCamera && (
              <div className="relative mt-1.5 h-9 overflow-hidden rounded-[10px] bg-sunken">
                {[{ id: -1, t: 0, layout: baseLayout(edits.camera) }, ...cameraChanges].map((c, i, all) => {
                  const end = all[i + 1]?.t ?? duration;
                  const isChange = c.id !== -1;
                  const on = isChange && picked?.kind === "camera" && picked.id === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`absolute inset-y-1 flex items-center gap-1 overflow-hidden rounded-[7px] px-2 text-[11px] font-semibold ${
                        c.layout === "hidden" ? "bg-[#14b8a6]/15 text-[#0f766e] dark:text-[#5eead4]" : "bg-gradient-to-b from-[#2dd4bf] to-[#14b8a6] text-white"
                      } ${on ? "ring-2 ring-text" : ""}`}
                      style={{ left: pct(c.t), width: len(Math.max(0, end - c.t)) }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setPanel("camera");
                        if (!isChange) {
                          setPicked(null);
                          seek(0);
                          return;
                        }
                        setPicked({ kind: "camera", id: c.id });
                        seek(c.t);
                        const el = e.currentTarget;
                        el.setPointerCapture(e.pointerId);
                        const startX = e.clientX;
                        const from = c.t;
                        const move = (ev: PointerEvent) => {
                          const dt = at(ev.clientX) - at(startX);
                          const t = Math.min(duration - 0.1, Math.max(0.1, from + dt));
                          setCameraChange(c.id, { t });
                          seek(t);
                        };
                        const up = () => {
                          el.removeEventListener("pointermove", move);
                          el.removeEventListener("pointerup", up);
                        };
                        el.addEventListener("pointermove", move);
                        el.addEventListener("pointerup", up);
                      }}
                      title={isChange ? "Drag to move" : undefined}
                    >
                      {isChange && <span className="h-3.5 w-1 shrink-0 cursor-ew-resize rounded-full bg-black/25" />}
                      <span className="truncate">{CAMERA_LAYOUTS.find((l) => l.value === c.layout)?.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
            {/* Texts */}
            <div className="relative mt-1.5 h-9 rounded-[10px] bg-sunken" onDoubleClick={addText} title="Double-click to add a text">
              {texts.map((l) => (
                <PartBar
                  key={l.id}
                  part={l}
                  duration={duration}
                  at={at}
                  pct={pct}
                  len={len}
                  picked={picked?.kind === "text" && picked.id === l.id}
                  className="border-[#db2777] bg-gradient-to-b from-[#f472b6] to-[#ec4899] text-white"
                  label="Text"
                  onPick={() => {
                    setPicked({ kind: "text", id: l.id });
                    setPanel("text");
                  }}
                  onChange={(r) => setText(l.id, r)}
                  onDone={() => {}}
                >
                  <span className="truncate">{l.text.split("\n")[0] || "Text"}</span>
                </PartBar>
              ))}
            </div>
            {/* Blurs */}
            <div className="relative mt-1.5 h-9 rounded-[10px] bg-sunken" onDoubleClick={addBlur} title="Double-click to add a blur">
              {blurs.map((b) => (
                <PartBar
                  key={b.id}
                  part={b}
                  duration={duration}
                  at={at}
                  pct={pct}
                  len={len}
                  picked={picked?.kind === "blur" && picked.id === b.id}
                  className="border-[#475569] bg-gradient-to-b from-[#94a3b8] to-[#64748b] text-white"
                  label="Blur"
                  onPick={() => {
                    setPicked({ kind: "blur", id: b.id });
                    setPanel("blur");
                  }}
                  onChange={(r) => setBlur(b.id, r)}
                  onDone={() => {}}
                >
                  {b.style === "pixelate" ? "Pixelate" : "Blur"}
                </PartBar>
              ))}
            </div>
            <Playhead time={time} playing={playing} video={video} start={shown.start} span={span} width={timelineWidth} />
          </div>
        </div>
        {/* Which part the timeline shows (when zoomed in) */}
        <div className="flex px-3 pb-3">
          <div className="w-[88px] shrink-0" />
          <div ref={scrollerRef} onPointerDown={(e) => onScrollerDown(e, "track")} onDoubleClick={() => setView(null)} className={`relative h-2 flex-1 cursor-pointer rounded-full bg-sunken ${view ? "" : "opacity-0 hover:opacity-100"}`}>
            <div
              onPointerDown={(e) => onScrollerDown(e, "move")}
              className="absolute inset-y-0 cursor-grab rounded-full bg-text/25 active:cursor-grabbing"
              style={{ left: `${(shown.start / (duration || 1)) * 100}%`, width: `${(span / (duration || 1)) * 100}%` }}
            >
              <span onPointerDown={(e) => onScrollerDown(e, "start")} className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize rounded-l-full bg-text/40" />
              <span onPointerDown={(e) => onScrollerDown(e, "end")} className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize rounded-r-full bg-text/40" />
            </div>
          </div>
        </div>
      </section>
  );
}

export function StudioEditor({
  source,
  watermark,
  signInHref = null,
  backHref = "/dashboard",
  initialTitle,
  pet = false,
}: {
  source: StudioSource;
  /** Not signed in: where to sign in before exporting (it comes back to this page). */
  signInHref?: string | null;
  /** Free plan: a small Showthrough mark on the finished video. */
  watermark: boolean;
  backHref?: string;
  initialTitle?: string;
  /** This account has the pet (lib/pet-access.ts). Its code only loads when this is on. */
  pet?: boolean;
}) {
  const [phase, setPhase] = useState<"loading" | "ready" | "missing" | "noext" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [recording, setRecording] = useState<StudioRecording | null>(null);
  const [edits, setEdits] = useState<Edits | null>(null);
  // The sound (decoded as it plays), which of the two it has, and the search for the cursor.
  const [sound, setSound] = useState<SoundPlayer | null>(null);
  const [has, setHas] = useState<Heard>({ voice: false, sound: false });
  const [finder, setFinder] = useState<CursorFinder | null>(null);
  const [title, setTitle] = useState(initialTitle ?? "");
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<Picked>(null);
  const [placing, setPlacing] = useState(false);
  // Choosing the crop: the preview shows the whole recording, unzoomed, with the crop box on it.
  const [cropping, setCropping] = useState(false);
  const [cropAspect, setCropAspect] = useState<"free" | "16:9" | "4:3" | "1:1" | "9:16">("free");
  const [panel, setPanel] = useState<Panel>("background");
  // The pet's pictures, loaded only for accounts that have it (nobody else downloads its code).
  const [petReady, setPetReady] = useState(false);
  useEffect(() => {
    if (!pet) return;
    let live = true;
    import("@/lib/studio/pet")
      .then((m) => m.loadPet())
      .then(() => live && setPetReady(true))
      .catch((err) => console.error("Could not load the pet", err));
    return () => {
      live = false;
    };
  }, [pet]);
  const [job, setJob] = useState<{ kind: "download" | "cloud"; step: Step; progress: number; error?: string; url?: string } | null>(null);
  const screenRef = useRef<HTMLVideoElement>(null);
  const cameraRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const nextId = useRef(1000);
  const stageRef = useRef<HTMLDivElement>(null);
  // The part of the recording the timeline shows (zoomed in: a slice of it).
  // The preview is drawn at the size it's shown, in real pixels (sharp on Retina screens).
  const [preview, setPreview] = useState({ width: 1280, height: 720, css: 640 });
  // The chosen export size, by its name ("1080p"…), so it keeps applying when the shape changes.
  const [sizeLabel, setSizeLabel] = useState<string | null>(null);
  const seekState = useRef<{ busy: boolean; next: number | null }>({ busy: false, next: null });

  // ---- Loading ----
  useEffect(() => {
    let cancelled = false;
    let player: SoundPlayer | null = null;
    let search: CursorFinder | null = null;
    const load = async () => {
      try {
        let rec: StudioRecording | null = null;
        let saved: Edits | null = null;
        if (source.kind === "local") {
          // Remember which copy of the extension this is, so the dashboard can list its recordings.
          if (source.extensionId) {
            try {
              localStorage.setItem(STUDIO_EXT_KEY, source.extensionId);
            } catch {}
          }
          rec = await loadFromExtension(source.id, source.extensionId, 8000);
        }
        else {
          const cloud = await loadFromCloud(source.base);
          rec = cloud?.recording ?? null;
          saved = cloud?.edits ?? null;
        }
        if (cancelled) return;
        if (!rec) return setPhase("missing");
        const input = readInput(rec.project, rec.events.events ?? []);
        let start = saved ?? defaultEdits(rec.project, input);
        if (!saved && source.kind === "local") {
          try {
            const kept = localStorage.getItem(`studio-edits:${rec.project.id}`);
            if (kept) start = JSON.parse(kept) as Edits;
          } catch {}
        }
        setRecording(rec);
        setEdits(start);
        let keptTitle: string | null = null;
        if (source.kind === "local") {
          try {
            keptTitle = localStorage.getItem(`studio-title:${rec.project.id}`);
          } catch {}
        }
        setTitle((t) => t || keptTitle || rec.project.title || "Studio recording");
        player = new SoundPlayer(rec.files.audio, rec.project.audioTracks ?? []);
        player.has.then((h) => !cancelled && setHas(h));
        setSound(player);
        search = new CursorFinder(rec);
        setFinder(search);
        setPhase("ready");
      } catch (err) {
        if (cancelled) return;
        if ((err as Error).message === "no_extension") setPhase("noext");
        else {
          setLoadError((err as Error).message);
          setPhase("error");
        }
      }
    };
    load();
    return () => {
      cancelled = true;
      player?.close();
      search?.stop();
    };
  }, [source]);

  const rawInput = useMemo(() => (recording ? readInput(recording.project, recording.events.events ?? []) : null), [recording]);
  // The notes, lined up with the cursor in the picture (see lib/studio/calibrate.ts).
  const offset = edits?.offset;
  const input = useMemo(() => (rawInput ? shiftInput(rawInput, offset) : null), [rawInput, offset]);
  const needsOffset = Boolean(rawInput?.drawCursor && edits && edits.offset === undefined);
  useEffect(() => {
    if (!needsOffset || !finder || !rawInput) return;
    let cancelled = false;
    finder.offset(rawInput).then((found) => {
      if (cancelled) return;
      setEdits((e) => {
        if (!e) return e;
        if (!found) return { ...e, offset: null };
        // Automatic zooms were placed from the notes: they move along.
        const zooms = e.zooms.map((z) => (z.auto && z.targets ? { ...z, targets: z.targets.map((p) => ({ ...p, x: p.x + found.x, y: p.y + found.y })) } : z));
        return { ...e, offset: found, zooms };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [needsOffset, finder, rawInput]);

  // Then the cursor is followed frame by frame wherever it moved, so the bigger one never lags
  // behind the recorded one. Long recordings take a while: it happens in the background, and
  // playing comes first (see lib/studio/cursor-finder.ts).
  const [fixes, setFixes] = useState<{ found: CursorFixes } | null>(null);
  const [tracking, setTracking] = useState<number | null>(null);
  const pathsRef = useRef<Paths | null>(null);
  const drawRef = useRef<() => void>(() => {});
  const offX = offset?.x ?? 0;
  const offY = offset?.y ?? 0;
  const lagKnown = offset?.t !== undefined;
  const readyToTrack = Boolean(rawInput?.drawCursor && edits && edits.offset !== undefined);
  useEffect(() => {
    if (!readyToTrack || !finder || !rawInput) return;
    let cancelled = false;
    const lined = shiftInput(rawInput, { x: offX, y: offY });
    const done = finder.track(lined, {
      spots: (spots, share) => {
        if (cancelled) return;
        // Straight into the movement that's already worked out: nothing else has to be done again.
        if (pathsRef.current) applySpots(pathsRef.current, spots);
        setTracking(Math.round(share * 50) / 50);
        if (screenRef.current?.paused) drawRef.current();
      },
      lag: (seconds) => {
        // How late the notes are: saved once, so clicks and zooms line up too.
        if (!cancelled && !lagKnown) setEdits((e) => (e ? { ...e, offset: { x: offX, y: offY, t: seconds } } : e));
      },
    });
    setFixes({ found: finder.fixes });
    done.then(() => {
      if (cancelled) return;
      setTracking(null);
      setFixes({ found: finder.fixes });
    });
    return () => {
      cancelled = true;
      finder.stopTracking();
    };
    // lagKnown is left out on purpose: saving the lag mustn't start the search again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyToTrack, finder, rawInput, offX, offY]);
  const duration = recording?.project.durationSec ?? 0;
  const ratio = aspectRatio(edits, recording?.project);
  const sizes = useMemo(() => sizesFor(recording?.project.height ?? null, ratio), [recording, ratio]);
  const size: Size | null = sizes.find((o) => o.label === sizeLabel)?.size ?? null;
  // Only the zooms (and the notes) move the picture: other changes don't work this out again.
  const zooms = edits?.zooms;
  const paths = useMemo(() => (input && zooms ? buildPaths(input, { zooms }, duration, fixes?.found) : null), [input, zooms, duration, fixes]);
  useEffect(() => {
    pathsRef.current = paths;
  }, [paths]);
  const urls = useMemo(() => {
    if (!recording) return null;
    return {
      screen: URL.createObjectURL(recording.files.screen),
      camera: recording.files.camera ? URL.createObjectURL(recording.files.camera) : null,
    };
  }, [recording]);
  useEffect(() => () => {
    if (urls) {
      URL.revokeObjectURL(urls.screen);
      if (urls.camera) URL.revokeObjectURL(urls.camera);
    }
  }, [urls]);

  // Edits and the title stay in this browser between visits (until it's saved).
  useEffect(() => {
    if (!edits || !recording || source.kind !== "local") return;
    try {
      localStorage.setItem(`studio-edits:${recording.project.id}`, JSON.stringify(edits));
    } catch {}
  }, [edits, recording, source.kind]);
  useEffect(() => {
    if (!recording || source.kind !== "local" || !title) return;
    try {
      localStorage.setItem(`studio-title:${recording.project.id}`, title);
    } catch {}
  }, [title, recording, source.kind]);

  // Undo and redo: each change is kept, except that a run of quick changes (a drag, a slider)
  // counts as one.
  const history = useRef<{ past: Edits[]; future: Edits[]; at: number }>({ past: [], future: [], at: 0 });
  const [, setHistoryTick] = useState(0);
  const change = useCallback((fn: (e: Edits) => Edits) => {
    setEdits((e) => {
      if (!e) return e;
      const next = fn(e);
      if (next === e) return e;
      const h = history.current;
      const now = performance.now();
      if (now - h.at > 600) {
        h.past.push(e);
        if (h.past.length > 100) h.past.shift();
      }
      h.at = now;
      h.future = [];
      return next;
    });
    setHistoryTick((n) => n + 1);
  }, []);
  const undo = useCallback(() => {
    const h = history.current;
    setEdits((e) => {
      const prev = h.past.pop();
      if (!e || !prev) return e;
      h.future.push(e);
      h.at = 0;
      return prev;
    });
    setHistoryTick((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    const h = history.current;
    setEdits((e) => {
      const next = h.future.pop();
      if (!e || !next) return e;
      h.past.push(e);
      h.at = 0;
      return next;
    });
    setHistoryTick((n) => n + 1);
  }, []);

  // A picture background is loaded before it can be drawn; draw again once it's ready.
  const [pictureTick, setPictureTick] = useState(0);
  const picture = edits?.background.kind === "image" ? edits.background.image : null;
  useEffect(() => {
    if (!picture) return;
    let cancelled = false;
    loadBackground(picture).then(() => !cancelled && setPictureTick((n) => n + 1));
    return () => {
      cancelled = true;
    };
  }, [picture]);

  // ---- Drawing the preview ----
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const screen = screenRef.current;
    if (!canvas || !screen || !edits || !input || !paths) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const t = screen.currentTime;
    const camera = cameraRef.current;
    const view = pathAt(paths, t);
    drawFrame(
      ctx,
      canvas.width,
      canvas.height,
      cropping ? { ...edits, crop: null } : edits,
      input,
      {
        screen: screen.readyState >= 2 ? screen : null,
        screenW: screen.videoWidth || recording?.project.width || 1920,
        screenH: screen.videoHeight || recording?.project.height || 1080,
        camera: camera && camera.readyState >= 2 ? camera : null,
        cameraW: camera?.videoWidth ?? 0,
        cameraH: camera?.videoHeight ?? 0,
        t,
        fit: cropping,
        view: cropping ? { ...view, zoom: 1, centerX: 0.5, centerY: 0.5 } : view,
      },
      watermark,
    );
  }, [edits, input, paths, recording, watermark, cropping]);

  useEffect(() => {
    drawRef.current = draw;
    draw();
  }, [draw, preview, pictureTick, petReady]);

  // The preview's size follows the space it has (in the chosen shape), in device pixels, up to
  // the recording's.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !recording) return;
    const fit = () => {
      const box = stage.getBoundingClientRect();
      // Room for the play controls under the picture.
      const cssW = Math.max(120, Math.min(box.width - 48, (box.height - 48 - 64) * ratio));
      const dpr = window.devicePixelRatio || 1;
      const long = Math.max(1280, recording.project.width ?? 1920);
      const width = Math.round(Math.min(cssW * dpr, ratio >= 1 ? long : long * ratio));
      const css = Math.round(cssW);
      const height = Math.round(width / ratio);
      setPreview((p) => (p.width === width && p.height === height && p.css === css ? p : { width, height, css }));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [recording, ratio]);

  // ---- Playback ----
  // Whether playback is in a sped-up part right now (its sound is off).
  const fastRef = useRef(false);
  // The sound starts once the picture moves: after a start, a jump or a cut (the loop below).
  const soundDue = useRef(false);
  const cueSound = useCallback(() => {
    sound?.stop();
    soundDue.current = true;
  }, [sound]);
  const heard = edits?.sound;
  useEffect(() => {
    if (heard) sound?.setHeard(heard);
  }, [sound, heard]);

  // Seeking while dragging: one seek at a time, always to the latest spot, so the picture keeps
  // up with the mouse.
  const seek = useCallback(
    (t: number) => {
      const screen = screenRef.current;
      if (!screen) return;
      const clamped = Math.min(Math.max(0, t), Math.max(0, duration - 0.02));
      setTime(clamped);
      finder?.moved(clamped);
      const state = seekState.current;
      const go = (to: number) => {
        state.busy = true;
        screen.currentTime = to;
        if (cameraRef.current) cameraRef.current.currentTime = to;
      };
      if (state.busy) state.next = clamped;
      else go(clamped);
      const onSeeked = () => {
        draw();
        if (state.next !== null) {
          const to = state.next;
          state.next = null;
          go(to);
        } else {
          state.busy = false;
          screen.removeEventListener("seeked", onSeeked);
        }
      };
      if (!state.busy || state.next === null) screen.addEventListener("seeked", onSeeked);
      if (playing) cueSound();
    },
    [duration, playing, cueSound, draw, finder],
  );

  const pause = useCallback(() => {
    screenRef.current?.pause();
    cameraRef.current?.pause();
    fastRef.current = false;
    sound?.stop();
    soundDue.current = false;
    const at = screenRef.current?.currentTime ?? 0;
    finder?.setPlaying(false, at);
    setTime(at);
    setPlaying(false);
  }, [sound, finder]);

  const play = useCallback(() => {
    const screen = screenRef.current;
    if (!screen || !edits) return;
    let t = screen.currentTime;
    if (t >= edits.trim.end - 0.05 || t < edits.trim.start) t = edits.trim.start;
    screen.currentTime = t;
    if (cameraRef.current) {
      cameraRef.current.currentTime = t;
      cameraRef.current.play().catch(() => {});
    }
    screen.play().catch(() => {});
    sound?.wake();
    cueSound();
    finder?.setPlaying(true, t);
    setPlaying(true);
  }, [edits, sound, cueSound, finder]);

  // While playing: skip the cuts, stop at the end, keep the camera in step, draw every frame.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = -1; // where the picture was on the frame before
    let apart = 0; // frames in a row that the picture and the sound were apart
    let shown = 0; // when the editor last followed the playhead
    const tick = (now: number) => {
      const screen = screenRef.current;
      if (screen && edits) {
        const t = screen.currentTime;
        finder?.frame(now, t);
        const cut = edits.cuts.find((c) => t >= c.start && t < c.end - 0.02);
        if (cut) {
          screen.currentTime = cut.end;
          if (cameraRef.current) cameraRef.current.currentTime = cut.end;
          cueSound();
        } else if (t >= edits.trim.end || screen.ended) {
          pause();
        }
        // Sped-up parts: play faster, without sound (like the finished video).
        const rate = (edits.speeds ?? []).find((s) => t >= s.start && t < s.end)?.rate ?? 1;
        if (screen.playbackRate !== rate) {
          screen.playbackRate = rate;
          if (cameraRef.current) cameraRef.current.playbackRate = rate;
        }
        if (rate > 1 && !fastRef.current) {
          fastRef.current = true;
          sound?.stop();
        } else if (rate === 1 && fastRef.current) {
          fastRef.current = false;
          cueSound();
        }
        if (rate === 1 && soundDue.current) {
          if (!cut && !screen.seeking && last >= 0 && t !== last) {
            soundDue.current = false;
            apart = 0;
            sound?.play(t);
          }
        } else if (rate === 1) {
          // Apart for a third of a second (the picture was held up): together again.
          const at = sound?.now() ?? null;
          apart = at !== null && Math.abs(at - t) > 0.08 ? apart + 1 : 0;
          if (apart > 20) cueSound();
        }
        last = t;
        const camera = cameraRef.current;
        if (camera && Math.abs(camera.currentTime - t) > 0.12) camera.currentTime = t;
        // The playhead moves by itself; the rest follows a few times a second. (The box around a
        // picked blur moves with the picture, so that one follows every frame.)
        if (now - shown > SHOW_MS || picked?.kind === "blur") {
          shown = now;
          setTime(t);
        }
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, edits, draw, pause, sound, cueSound, finder, picked]);

  // The sound row: the voice and the tab sound together.
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  useEffect(() => {
    if (!sound || !duration) return;
    // Enough slices to stay sharp when the timeline is zoomed in (50 a second, up to 200,000).
    const buckets = Math.round(Math.min(200_000, Math.max(BUCKETS, duration * 50)));
    sound.levels(duration, buckets, ([both, ...rest]) => {
      for (const row of rest) for (let i = 0; i < both.length; i++) if (row[i] > both[i]) both[i] = row[i];
      setPeaks(both ?? null);
    });
  }, [sound, duration]);

  const addCut = () => {
    if (!edits) return;
    const start = Math.min(time, Math.max(0, duration - NEW_PART));
    const id = nextId.current++;
    change((e) => ({ ...e, cuts: [...e.cuts, { id, start, end: Math.min(duration, start + NEW_PART) }] }));
    setPicked({ kind: "cut", id });
  };
  const addZoom = (start = time) => {
    if (!edits) return;
    const s = Math.min(start, Math.max(0, duration - NEW_PART));
    const id = nextId.current++;
    change((e) => ({ ...e, zooms: [...e.zooms, { id, start: s, end: Math.min(duration, s + NEW_PART), level: 1.8, auto: false, x: null, y: null }] }));
    setPicked({ kind: "zoom", id });
  };
  const addText = () => {
    if (!edits) return;
    // A touch before the playhead, so it shows on the frame you're looking at.
    const start = Math.max(0, Math.min(time - 0.05, duration - NEW_PART));
    const id = nextId.current++;
    const last = (edits.texts ?? []).at(-1);
    // A new text takes the look of the last one, so a series of captions stays consistent.
    const layer: TextLayer = {
      id,
      start,
      end: Math.min(duration, start + NEW_PART),
      text: "Your text",
      x: 0.5,
      y: 0.16,
      font: last?.font ?? "Inter",
      weight: last?.weight ?? 700,
      size: last?.size ?? 0.07,
      color: last?.color ?? "#ffffff",
      align: last?.align ?? "center",
      italic: last?.italic,
      background: last?.background,
      shadow: last?.shadow ?? true,
      in: last?.in ?? "bottom",
      out: last?.out ?? "fade",
      animDuration: last?.animDuration ?? 0.5,
    };
    change((e) => ({ ...e, texts: [...(e.texts ?? []), layer] }));
    setPicked({ kind: "text", id });
    setPanel("text");
  };
  const addBlur = () => {
    if (!edits) return;
    // A touch before the playhead, so it shows on the frame you're looking at.
    const start = Math.max(0, Math.min(time - 0.05, duration - NEW_PART));
    const id = nextId.current++;
    const last = (edits.blurs ?? []).at(-1);
    const area: BlurArea = { id, start, end: Math.min(duration, start + NEW_PART), x: 0.35, y: 0.38, w: 0.3, h: 0.16, style: last?.style ?? "blur", strength: last?.strength ?? 0.6 };
    change((e) => ({ ...e, blurs: [...(e.blurs ?? []), area] }));
    setPicked({ kind: "blur", id });
    setPanel("blur");
  };
  const addSpeed = () => {
    if (!edits) return;
    const start = Math.max(0, Math.min(time - 0.05, duration - NEW_PART));
    const id = nextId.current++;
    const last = (edits.speeds ?? []).at(-1);
    change((e) => ({ ...e, speeds: [...(e.speeds ?? []), { id, start, end: Math.min(duration, start + NEW_PART), rate: last?.rate ?? 2 }] }));
    setPicked({ kind: "speed", id });
  };
  const setSpeed = (id: number, patch: Partial<SpeedPart>) => change((e) => ({ ...e, speeds: (e.speeds ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const setBlur = (id: number, patch: Partial<BlurArea>) => change((e) => ({ ...e, blurs: (e.blurs ?? []).map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  const setText = (id: number, patch: Partial<TextLayer>) => change((e) => ({ ...e, texts: (e.texts ?? []).map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const removePicked = useCallback(() => {
    if (!picked) return;
    change((e) =>
      picked.kind === "zoom"
        ? { ...e, zooms: e.zooms.filter((z) => z.id !== picked.id) }
        : picked.kind === "text"
          ? { ...e, texts: (e.texts ?? []).filter((l) => l.id !== picked.id) }
          : picked.kind === "blur"
            ? { ...e, blurs: (e.blurs ?? []).filter((b) => b.id !== picked.id) }
            : picked.kind === "speed"
              ? { ...e, speeds: (e.speeds ?? []).filter((s) => s.id !== picked.id) }
          : picked.kind === "camera"
          ? { ...e, camera: { ...e.camera, changes: (e.camera.changes ?? []).filter((c) => c.id !== picked.id) } }
          : { ...e, cuts: e.cuts.filter((c) => c.id !== picked.id) },
    );
    setPicked(null);
  }, [picked, change]);
  const zoomPicked = picked?.kind === "zoom" ? (edits?.zooms.find((z) => z.id === picked.id) ?? null) : null;
  const texts = useMemo(() => edits?.texts ?? [], [edits?.texts]);
  const textPicked = picked?.kind === "text" ? (texts.find((l) => l.id === picked.id) ?? null) : null;
  const blurs = useMemo(() => edits?.blurs ?? [], [edits?.blurs]);
  const speeds = useMemo(() => edits?.speeds ?? [], [edits?.speeds]);
  const blurPicked = picked?.kind === "blur" ? (blurs.find((b) => b.id === picked.id) ?? null) : null;
  /** How the recording maps onto the preview right now (it moves with the zoom). */
  const previewMapping = () => {
    const canvas = canvasRef.current;
    if (!canvas || !edits || !paths || !recording) return null;
    const screen = screenRef.current;
    const sw = screen?.videoWidth || recording.project.width || 1920;
    const sh = screen?.videoHeight || recording.project.height || 1080;
    const place = screenPlaceAt(edits, time, canvas.width, canvas.height, cropping);
    if (cropping) return screenMapping(canvas.width, canvas.height, sw, sh, edits.background.padding, { zoom: 1, centerX: 0.5, centerY: 0.5 }, null, place);
    return screenMapping(canvas.width, canvas.height, sw, sh, edits.background.padding, pathAt(paths, time), edits.crop, place);
  };
  /** The picked blur's box on the preview, in CSS pixels (while it's on screen). */
  const blurOutline = (() => {
    const canvas = canvasRef.current;
    const m = previewMapping();
    if (!blurPicked || !canvas || !m || time < blurPicked.start || time > blurPicked.end) return null;
    const a = m.toCanvas(blurPicked.x, blurPicked.y);
    const b = m.toCanvas(blurPicked.x + blurPicked.w, blurPicked.y + blurPicked.h);
    const k = preview.css / canvas.width;
    return { left: a.x * k, top: a.y * k, width: (b.x - a.x) * k, height: (b.y - a.y) * k };
  })();
  // ---- Crop ----
  const crop = edits?.crop ?? null;
  const cropBox = crop ?? { x: 0, y: 0, w: 1, h: 1 };
  /** The crop box on the preview while choosing it, in CSS pixels. */
  const cropOutline = (() => {
    const canvas = canvasRef.current;
    const m = cropping ? previewMapping() : null;
    if (!canvas || !m) return null;
    const a = m.toCanvas(cropBox.x, cropBox.y);
    const b = m.toCanvas(cropBox.x + cropBox.w, cropBox.y + cropBox.h);
    const k = preview.css / canvas.width;
    return { left: a.x * k, top: a.y * k, width: (b.x - a.x) * k, height: (b.y - a.y) * k };
  })();
  const recW = screenRef.current?.videoWidth || recording?.project.width || 1920;
  const recH = screenRef.current?.videoHeight || recording?.project.height || 1080;
  const ASPECT_VALUES = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "9:16": 9 / 16 } as const;
  /** Fits a crop to a shape (width ÷ height in pixels), as large as it can be around its centre. */
  const fitAspect = (c: { x: number; y: number; w: number; h: number }, ratio: number) => {
    let w = c.w;
    let h = (w * recW) / (recH * ratio);
    if (h > c.h) {
      h = c.h;
      w = (h * recH * ratio) / recW;
    }
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    return { x: Math.min(1 - w, Math.max(0, cx - w / 2)), y: Math.min(1 - h, Math.max(0, cy - h / 2)), w, h };
  };
  const setCrop = (c: { x: number; y: number; w: number; h: number } | null) => change((e) => ({ ...e, crop: c }));
  /** Drags the crop box: its middle moves it, a corner resizes it (keeping the shape, if one is chosen). */
  const dragCrop = (e: React.PointerEvent<HTMLElement>, corner: "move" | "tl" | "tr" | "bl" | "br") => {
    const canvas = canvasRef.current;
    const m = previewMapping();
    if (!canvas || !m) return;
    e.stopPropagation();
    const r = canvas.getBoundingClientRect();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const toScreen = (cx: number, cy: number) => m.toScreen(((cx - r.left) / r.width) * canvas.width, ((cy - r.top) / r.height) * canvas.height);
    const grab = toScreen(e.clientX, e.clientY);
    const from = { ...cropBox };
    const ratio = cropAspect === "free" ? null : ASPECT_VALUES[cropAspect];
    const MIN = 0.05;
    const move = (ev: PointerEvent) => {
      const p = toScreen(ev.clientX, ev.clientY);
      const dx = p.x - grab.x;
      const dy = p.y - grab.y;
      if (corner === "move") {
        setCrop({ ...from, x: Math.min(1 - from.w, Math.max(0, from.x + dx)), y: Math.min(1 - from.h, Math.max(0, from.y + dy)) });
        return;
      }
      // The opposite corner stays put.
      const ax = corner.endsWith("l") ? from.x + from.w : from.x;
      const ay = corner.startsWith("t") ? from.y + from.h : from.y;
      const px = Math.min(1, Math.max(0, (corner.endsWith("l") ? from.x : from.x + from.w) + dx));
      const py = Math.min(1, Math.max(0, (corner.startsWith("t") ? from.y : from.y + from.h) + dy));
      let w = Math.max(MIN, Math.abs(px - ax));
      let h = Math.max(MIN, Math.abs(py - ay));
      if (ratio) {
        h = (w * recW) / (recH * ratio);
        const room = corner.startsWith("t") ? ay : 1 - ay;
        if (h > room) {
          h = room;
          w = (h * recH * ratio) / recW;
        }
      }
      const x = corner.endsWith("l") ? ax - w : ax;
      const y = corner.startsWith("t") ? ay - h : ay;
      setCrop({ x: Math.max(0, x), y: Math.max(0, y), w: Math.min(w, 1 - Math.max(0, x)), h: Math.min(h, 1 - Math.max(0, y)) });
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };
  /** Moves (or, from its corner, resizes) a blur box by dragging on the preview. */
  const dragBlur = (e: React.PointerEvent<HTMLElement>, area: BlurArea, mode: "move" | "resize") => {
    const canvas = canvasRef.current;
    const m = previewMapping();
    if (!canvas || !m) return;
    e.stopPropagation();
    const r = canvas.getBoundingClientRect();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const toScreen = (cx: number, cy: number) => m.toScreen(((cx - r.left) / r.width) * canvas.width, ((cy - r.top) / r.height) * canvas.height);
    const grab = toScreen(e.clientX, e.clientY);
    const from = { ...area };
    const move = (ev: PointerEvent) => {
      const p = toScreen(ev.clientX, ev.clientY);
      const dx = p.x - grab.x;
      const dy = p.y - grab.y;
      if (mode === "move") setBlur(area.id, { x: Math.min(1 - from.w, Math.max(0, from.x + dx)), y: Math.min(1 - from.h, Math.max(0, from.y + dy)) });
      else setBlur(area.id, { w: Math.min(1 - from.x, Math.max(0.02, from.w + dx)), h: Math.min(1 - from.y, Math.max(0.02, from.h + dy)) });
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };
  // Fonts load when first used; the preview redraws once they're in.
  const fontKey = texts.map((l) => `${l.font}:${l.weight}`).join("|");
  useEffect(() => {
    if (!fontKey) return;
    let cancelled = false;
    loadTextFonts(edits?.texts).then(() => !cancelled && setPictureTick((n) => n + 1));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey]);
  /** The picked text's box on the preview, in CSS pixels (while it's on screen). */
  const textOutline = (() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!textPicked || !canvas || !ctx || time < textPicked.start || time > textPicked.end) return null;
    const b = textBox(ctx, canvas.width, canvas.height, textPicked);
    const k = preview.css / canvas.width;
    return { left: b.x * k, top: b.y * k, width: b.w * k, height: b.h * k };
  })();
  // Texts on the preview: press one to pick it, drag to move it (snaps to the middle).
  const onPreviewDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (placing || cropping) return;
    const canvas = e.currentTarget;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const r = canvas.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * canvas.width;
    const py = ((e.clientY - r.top) / r.height) * canvas.height;
    // The pet is on top of everything, so it's picked first.
    const petNow = pet && edits?.pet?.show ? edits.pet : null;
    const pb = petNow && petBox(petNow, canvas.width, canvas.height);
    if (petNow && pb && px >= pb.x && px <= pb.x + pb.w && py >= pb.y && py <= pb.y + pb.h) {
      setPanel("pet");
      canvas.setPointerCapture(e.pointerId);
      const grabX = e.clientX;
      const grabY = e.clientY;
      const from = { x: petNow.x, y: petNow.y };
      const move = (ev: PointerEvent) => {
        const x = Math.min(1, Math.max(0, from.x + (ev.clientX - grabX) / r.width));
        const y = Math.min(1, Math.max(0, from.y + (ev.clientY - grabY) / r.height));
        change((ed) => ({ ...ed, pet: { ...(ed.pet ?? NEW_PET), x, y } }));
      };
      const up = () => {
        canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up);
      };
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      return;
    }
    const hit = [...texts].reverse().find((l) => {
      if (time < l.start || time > l.end) return false;
      const b = textBox(ctx, canvas.width, canvas.height, l);
      return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
    });
    if (!hit) {
      // No text there: a blur box, if one is under the pointer.
      const m = previewMapping();
      const spot = m?.toScreen(px, py);
      const area = spot && [...blurs].reverse().find((b) => time >= b.start && time <= b.end && spot.x >= b.x && spot.x <= b.x + b.w && spot.y >= b.y && spot.y <= b.y + b.h);
      if (area) {
        setPicked({ kind: "blur", id: area.id });
        setPanel("blur");
        dragBlur(e, area, "move");
      }
      return;
    }
    setPicked({ kind: "text", id: hit.id });
    setPanel("text");
    canvas.setPointerCapture(e.pointerId);
    const grabX = e.clientX;
    const grabY = e.clientY;
    const from = { x: hit.x, y: hit.y };
    const move = (ev: PointerEvent) => {
      let x = Math.min(1, Math.max(0, from.x + (ev.clientX - grabX) / r.width));
      const y = Math.min(1, Math.max(0, from.y + (ev.clientY - grabY) / r.height));
      if (Math.abs(x - 0.5) < 0.015) x = 0.5;
      setText(hit.id, { x, y });
    };
    const up = () => {
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
  };

  // ---- Camera layouts over time ----
  // The change in effect at the playhead (the picked one, if a camera change is picked).
  const cameraChanges = useMemo(() => [...(edits?.camera.changes ?? [])].sort((a, b) => a.t - b.t), [edits?.camera.changes]);
  const cameraHere: CameraChange | null =
    (picked?.kind === "camera" ? cameraChanges.find((c) => c.id === picked.id) : null) ?? [...cameraChanges].reverse().find((c) => c.t <= time + 0.02) ?? null;
  const layoutHere: CameraLayout | null = edits ? (cameraHere?.layout ?? baseLayout(edits.camera)) : null;
  /** Side by side is used somewhere: show its width and fill settings. */
  const usesSplit = edits ? isSplit(baseLayout(edits.camera)) || (edits.camera.changes ?? []).some((c) => isSplit(c.layout)) : false;
  const lastTransition = useRef<{ transition: CameraTransition; duration: number }>({ transition: "smooth", duration: 0.6 });
  /** Puts the camera in `layout` from the playhead on (at the very start: the starting layout). */
  const applyLayout = (layout: CameraLayout) => {
    if (!edits) return;
    const atStart = time <= edits.trim.start + 0.15;
    if (atStart) {
      const corner = layout === "full" || layout === "hidden" || isSplit(layout) ? edits.camera.corner : (layout.slice(0, 2) as Corner);
      change((e) => ({ ...e, camera: { ...e.camera, layout, corner } }));
      return;
    }
    const near = cameraChanges.find((c) => Math.abs(c.t - time) < 0.15) ?? (picked?.kind === "camera" ? cameraChanges.find((c) => c.id === picked.id) : undefined);
    if (near) {
      change((e) => ({ ...e, camera: { ...e.camera, changes: (e.camera.changes ?? []).map((c) => (c.id === near.id ? { ...c, layout } : c)) } }));
      setPicked({ kind: "camera", id: near.id });
      return;
    }
    const id = Date.now();
    change((e) => ({ ...e, camera: { ...e.camera, show: true, changes: [...(e.camera.changes ?? []), { id, t: time, layout, ...lastTransition.current }] } }));
    setPicked({ kind: "camera", id });
  };
  const setCameraChange = (id: number, patch: Partial<CameraChange>) => {
    if (patch.transition || patch.duration) lastTransition.current = { ...lastTransition.current, ...(patch.transition ? { transition: patch.transition } : {}), ...(patch.duration ? { duration: patch.duration } : {}) };
    change((e) => ({ ...e, camera: { ...e.camera, changes: (e.camera.changes ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)) } }));
  };
  const setZoom = (id: number, patch: Partial<Zoom>) => change((e) => ({ ...e, zooms: e.zooms.map((z) => (z.id === id ? { ...z, ...patch, auto: false } : z)) }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (e.key === " ") {
        e.preventDefault();
        if (playing) pause();
        else play();
      } else if ((e.key === "Delete" || e.key === "Backspace") && picked) {
        e.preventDefault();
        removePicked();
      } else if (e.key === "Escape") {
        setPicked(null);
        setPlacing(false);
        setCropping(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [playing, play, pause, picked, removePicked, undo, redo]);

  // Picking the spot a zoom goes to: a click on the preview.
  const onPreviewClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!placing || !zoomPicked || !recording) return;
    const r = e.currentTarget.getBoundingClientRect();
    const W = e.currentTarget.width;
    const H = e.currentTarget.height;
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const spot = previewMapping()?.toScreen(x, y);
    if (!spot) return;
    setZoom(zoomPicked.id, { x: Math.min(1, Math.max(0, spot.x)), y: Math.min(1, Math.max(0, spot.y)) });
    setPlacing(false);
  };

  // ---- Saving ----
  // Not signed in: exporting needs an account. Edits are already kept in this browser.
  const [askSignIn, setAskSignIn] = useState(false);
  /** What an export needs besides the edits: the whole sound, and the cursor found everywhere. */
  async function settled(edits: Edits, input: Input, signal: AbortSignal) {
    const { audio } = recording!.files;
    const [sounds, fixes] = await Promise.race([
      Promise.all([decodeSounds(audio, recording!.project.audioTracks ?? []), finder?.all(signal)]),
      new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("cancelled", "AbortError")), { once: true })),
    ]);
    // How late the notes are may only be known now.
    const late = finder?.lag ?? null;
    if (late === null || edits.offset?.t !== undefined || !rawInput) return { edits, input, sounds, fixes };
    const lined = { x: offX, y: offY, t: late };
    return { edits: { ...edits, offset: lined }, input: shiftInput(rawInput, lined), sounds, fixes };
  }
  async function download() {
    if (signInHref) return setAskSignIn(true);
    if (!recording || !edits || !input) return;
    const chosen = size ?? sizes[sizes.length - 1].size;
    pause();
    let writable: FileSystemWritableFileStream | null = null;
    const name = `${(title || "Studio recording").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "Studio recording"}.mp4`;
    const picker = (window as unknown as { showSaveFilePicker?: (o: unknown) => Promise<FileSystemFileHandle> }).showSaveFilePicker;
    if (picker) {
      try {
        const handle = await picker({ suggestedName: name, types: [{ description: "MP4 video", accept: { "video/mp4": [".mp4"] } }] });
        writable = await handle.createWritable();
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    const abort = new AbortController();
    abortRef.current = abort;
    setJob({ kind: "download", step: "preparing", progress: 0 });
    try {
      if (pet && edits.pet?.show) await import("@/lib/studio/pet").then((m) => m.loadPet());
      const blob = await exportMp4({
        recording,
        ...(await settled(edits, input, abort.signal)),
        watermark,
        writable,
        size: chosen,
        signal: abort.signal,
        onProgress: (step, progress) => setJob((j) => (j ? { ...j, step, progress } : j)),
      });
      if (blob) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      }
      setJob((j) => (j ? { ...j, step: "finishing", progress: 1, url: "downloaded" } : j));
    } catch (err) {
      if (abort.signal.aborted) setJob(null);
      else setJob((j) => (j ? { ...j, error: (err as Error).message || "The video couldn't be made." } : j));
    }
  }

  async function saveToCloud() {
    if (signInHref) return setAskSignIn(true);
    if (!recording || !edits || !input) return;
    const chosen = size ?? sizes[sizes.length - 1].size;
    pause();
    const abort = new AbortController();
    abortRef.current = abort;
    setJob({ kind: "cloud", step: "preparing", progress: 0 });
    try {
      const res = await fetch("/api/studio/upload", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as Grant & { error?: string };
      if (!res.ok) throw new Error(data.error || "Couldn't start the upload.");
      if (pet && edits.pet?.show) await import("@/lib/studio/pet").then((m) => m.loadPet());
      const url = await exportToCloud({
        recording,
        ...(await settled(edits, input, abort.signal)),
        watermark,
        grant: data,
        title: (title || "Studio recording").slice(0, 120),
        size: chosen,
        signal: abort.signal,
        onProgress: (step, progress) => setJob((j) => (j ? { ...j, step, progress } : j)),
      });
      setJob((j) => (j ? { ...j, step: "finishing", progress: 1, url } : j));
      // Saved with everything needed to edit it again from the cloud: the copy kept in this
      // browser can go, so it no longer shows as a local recording in the dashboard.
      if (source.kind === "local") {
        deleteFromExtension(source.id, source.extensionId).catch(() => {});
        try {
          localStorage.removeItem(`studio-edits:${source.id}`);
          localStorage.removeItem(`studio-title:${source.id}`);
        } catch {}
      }
    } catch (err) {
      if (abort.signal.aborted) setJob(null);
      else setJob((j) => (j ? { ...j, error: (err as Error).message || "The video couldn't be saved." } : j));
    }
  }

  // ---- Screens ----
  if (phase !== "ready" || !recording || !edits || !input) {
    const messages = {
      loading: ["Opening your recording…", "Getting it from this browser."],
      missing: ["This recording isn't here", "Studio recordings stay in the browser they were made in. Open this link in that browser."],
      noext: ["The Showthrough extension isn't reachable", "Studio recordings are kept by the extension. Open this page in Chrome with the extension installed."],
      error: ["Couldn't open this recording", loadError || "Try again in a moment."],
    } as const;
    const [head, body] = messages[phase === "ready" ? "loading" : phase];
    return (
      <main className="grid min-h-dvh place-items-center bg-canvas px-5">
        <div className="max-w-sm text-center">
          {phase === "loading" && <span className="mx-auto mb-5 block size-8 animate-spin rounded-full border-2 border-line-strong border-t-text" />}
          <h1 className="font-serif text-2xl">{head}</h1>
          <p className="mt-2 text-muted">{body}</p>
          {phase !== "loading" && (
            <Link href={backHref} className={buttonClass("secondary", "md", "mt-6")}>
              Back to library
            </Link>
          )}
        </div>
      </main>
    );
  }

  const kept = keptLength(keptRanges(edits));
  const hasCamera = Boolean(recording.files.camera);
  const busy = Boolean(job && !job.error && !job.url);

  const autoCount = edits.zooms.filter((z) => z.auto).length;
  const canUndo = history.current.past.length > 0;
  const canRedo = history.current.future.length > 0;
  const choose = (key: Panel) => {
    setPanel(key);
    if (key !== "background") setCropping(false);
  };

  return (
    <main className="flex h-dvh flex-col bg-canvas text-text">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-3">
        <Link href={backHref} className="grid size-9 place-items-center rounded-control text-muted hover:bg-sunken hover:text-text" aria-label="Back to library">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <span className="rounded-full bg-sunken px-2.5 py-1 text-xs font-semibold text-text ring-1 ring-line">Studio</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" className="min-w-0 flex-1 rounded-control bg-transparent px-2 py-1.5 text-[15px] font-semibold outline-none hover:bg-sunken focus:bg-sunken" />
        <ThemeToggle />
        {sizes.length > 1 && (
          <select
            aria-label="Video size"
            value={sizes.find((o) => o.size === (size ?? sizes[sizes.length - 1].size))?.label}
            onChange={(e) => setSizeLabel(e.target.value)}
            className="h-9 rounded-control border border-line bg-surface px-2.5 text-[13px] font-semibold"
          >
            {sizes.map((o) => (
              <option key={o.label} value={o.label}>
                {o.label} · 60 fps
              </option>
            ))}
          </select>
        )}
        <button type="button" onClick={download} disabled={busy || needsOffset} className={buttonClass("secondary", "sm", "disabled:opacity-40")}>
          {ICONS.download}
          Download MP4
        </button>
        <button type="button" onClick={saveToCloud} disabled={busy || needsOffset} className={buttonClass("primary", "sm", "disabled:opacity-40")}>
          {ICONS.cloud}
          Save to Cloudflare
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Tool rail */}
        <nav aria-label="Edit" className="flex w-[76px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-line py-3 [scrollbar-width:none]">
          {PANELS.filter((p) => (p.key !== "cursor" || input.drawCursor) && (p.key !== "pet" || pet)).map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => choose(p.key)}
              aria-pressed={panel === p.key}
              className={`flex w-[60px] shrink-0 flex-col items-center gap-1 rounded-[12px] py-2.5 text-[11px] font-semibold transition-colors ${
                panel === p.key ? "bg-sunken text-text ring-1 ring-line" : "text-muted hover:bg-sunken hover:text-text"
              }`}
            >
              {ICONS[p.key]}
              {p.label}
            </button>
          ))}
        </nav>

        {/* Settings for the chosen tool */}
        <aside className="w-[288px] shrink-0 overflow-y-auto border-r border-line" data-testid="studio-panel">
          <h2 className="px-5 pb-1 pt-5 text-[17px] font-semibold" style={{ fontFamily: "inherit", letterSpacing: "-0.01em" }}>{PANELS.find((p) => p.key === panel)?.label}</h2>
          {panel === "background" && (
            <>
              <Group title="Aspect ratio">
                <Segmented
                  label="Aspect ratio"
                  snug
                  value={edits.aspect ?? "16:9"}
                  onChange={(v) => change((e) => ({ ...e, aspect: v }))}
                  options={ASPECTS.map((a) => ({ value: a.value, label: a.label, title: a.title }))}
                />
              </Group>
              <Group title="Crop">
                {cropping ? (
                  <>
                    <Segmented
                      label="Crop shape"
                      value={cropAspect}
                      options={[
                        { value: "free", label: "Free" },
                        { value: "16:9", label: "16:9" },
                        { value: "4:3", label: "4:3" },
                        { value: "1:1", label: "1:1" },
                        { value: "9:16", label: "9:16" },
                      ]}
                      onChange={(v) => {
                        setCropAspect(v);
                        if (v !== "free") setCrop(fitAspect(cropBox, ASPECT_VALUES[v]));
                      }}
                    />
                    <p className="text-[12px] text-muted">Drag the box on the preview, or its corners to resize it.</p>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setCropping(false)} className={buttonClass("primary", "md", "flex-1")}>
                        Done
                      </button>
                      <button type="button" onClick={() => setCrop(null)} className={buttonClass("secondary", "md")}>
                        Reset
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        pause();
                        setPicked(null);
                        setPlacing(false);
                        setCropping(true);
                      }}
                      className={buttonClass("secondary", "md", "flex-1")}
                    >
                      {crop ? "Change crop" : "Crop video"}
                    </button>
                    {crop && (
                      <button type="button" onClick={() => setCrop(null)} className={buttonClass("secondary", "md")}>
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </Group>
              <Group title="Background">
                <Toggle
                  label="Show a background"
                  on={!edits.background.off}
                  onChange={(on) =>
                    change((e) => {
                      const b = e.background;
                      // Off: the screen fills the frame. What was set is kept, to come back with it.
                      if (!on) return { ...e, background: { ...b, kind: "color", color: "#000000", padding: 0, shadow: false, off: { kind: b.kind, color: b.color, padding: b.padding, shadow: b.shadow } } };
                      const was = b.off;
                      return { ...e, background: { ...b, kind: was?.kind, color: was?.color, padding: was?.padding || 0.06, shadow: was?.shadow ?? true, off: null } };
                    })
                  }
                />
                {!edits.background.off && <BackgroundPicker value={edits.background} onChange={(next) => change((e) => ({ ...e, background: { ...e.background, ...next } }))} />}
              </Group>
              {!edits.background.off && (
              <Group title="Spacing">
                <Slider label="Padding" value={edits.background.padding} min={0} max={0.15} step={0.005} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => change((e) => ({ ...e, background: { ...e.background, padding: v } }))} />
                <Slider label="Rounded corners" value={edits.background.radius} min={0} max={0.05} step={0.002} format={(v) => `${Math.round(v * 1000)}`} onChange={(v) => change((e) => ({ ...e, background: { ...e.background, radius: v } }))} />
                <Toggle label="Shadow" on={edits.background.shadow} onChange={(v) => change((e) => ({ ...e, background: { ...e.background, shadow: v } }))} />
              </Group>
              )}
            </>
          )}

          {panel === "zoom" && (
            <>
              {zoomPicked ? (
                <Group title="Selected zoom" aside={<button type="button" onClick={removePicked} className="text-[13px] font-semibold text-red-600 hover:underline">Remove</button>}>
                  <Slider label="Amount" value={zoomPicked.level} min={1.2} max={3} step={0.1} format={(v) => `${v.toFixed(1)}×`} onChange={(v) => setZoom(zoomPicked.id, { level: v })} />
                  <Segmented
                    label="Where it looks"
                    value={zoomPicked.x === null ? "follow" : "spot"}
                    options={[
                      { value: "follow", label: <>{ICONS.follow} Follow cursor</> },
                      { value: "spot", label: <>{ICONS.target} Pick a spot</> },
                    ]}
                    onChange={(v) => (v === "follow" ? setZoom(zoomPicked.id, { x: null, y: null }) : setPlacing(true))}
                  />
                </Group>
              ) : (
                <Group title="Selected zoom">
                  <p className="text-[13px] text-muted">Pick a zoom on the timeline, or add one at the playhead.</p>
                  <button type="button" onClick={() => addZoom()} className={buttonClass("secondary", "sm", "w-full")}>
                    {ICONS.addZoom}
                    Add zoom
                  </button>
                </Group>
              )}
              <Group title="Auto zoom">
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    [autoCount, autoCount === 1 ? "zoom" : "zooms"],
                    [input.clicks.length, input.clicks.length === 1 ? "click" : "clicks"],
                    [input.keys.length, input.keys.length === 1 ? "key" : "keys"],
                  ].map(([n, label]) => (
                    <div key={label as string} className="rounded-[10px] bg-sunken py-2.5">
                      <div className="tabular text-[17px] font-semibold">{n}</div>
                      <div className="text-[12px] text-muted">{label}</div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => change((e) => ({ ...e, zooms: [...e.zooms.filter((z) => !z.auto), ...autoZooms(input, duration, (nextId.current += 100))] }))}
                  disabled={!input.clicks.length && !input.keys.length}
                  className={buttonClass("secondary", "sm", "w-full disabled:opacity-40")}
                >
                  {ICONS.sparkle}
                  Make auto zooms again
                </button>
              </Group>
            </>
          )}

          {panel === "cursor" && input.drawCursor && (
            <Group title="Bigger cursor">
              <Toggle label="Show" on={edits.cursor.show} onChange={(v) => change((e) => ({ ...e, cursor: { ...e.cursor, show: v } }))} />
              {tracking !== null && (
                <div className="h-1 overflow-hidden rounded-full bg-sunken" title="Lining up the cursor">
                  <div className="h-full rounded-full bg-text transition-[width]" style={{ width: `${Math.round(tracking * 100)}%` }} />
                </div>
              )}
              {edits.cursor.show && (
                <>
                  <Slider label="Size" value={edits.cursor.size} min={1.2} max={3} step={0.1} format={(v) => `${v.toFixed(1)}×`} onChange={(v) => change((e) => ({ ...e, cursor: { ...e.cursor, size: v } }))} />
                  <Toggle label="Shadow" on={edits.cursor.shadow !== false} onChange={(v) => change((e) => ({ ...e, cursor: { ...e.cursor, shadow: v } }))} />
                  <Toggle label="Click rings" on={edits.cursor.clicks} onChange={(v) => change((e) => ({ ...e, cursor: { ...e.cursor, clicks: v } }))} />
                </>
              )}
            </Group>
          )}

          {panel === "camera" &&
            (hasCamera ? (
              <>
                <Group title="Camera">
                  <Toggle label="Show" on={edits.camera.show} onChange={(v) => change((e) => ({ ...e, camera: { ...e.camera, show: v } }))} />
                </Group>
                <Group title="Layout">
                  <div className="grid grid-cols-3 gap-2">
                    {CAMERA_LAYOUTS.map((l) => (
                      <button
                        key={l.value}
                        type="button"
                        aria-label={l.label}
                        title={l.label}
                        aria-pressed={layoutHere === l.value}
                        onClick={() => applyLayout(l.value)}
                        className={`rounded-[10px] p-1 transition-colors ${layoutHere === l.value ? "bg-sunken ring-2 ring-text" : "ring-1 ring-line hover:bg-sunken"}`}
                      >
                        <LayoutThumb layout={l.value} shape={edits.camera.shape} ratio={ratio} />
                      </button>
                    ))}
                  </div>
                  {usesSplit && (
                    <>
                      <Slider
                        label="Camera width"
                        value={edits.camera.splitSize ?? 0.32}
                        min={0.2}
                        max={0.5}
                        step={0.01}
                        format={(v) => `${Math.round(v * 100)}%`}
                        onChange={(v) => change((e) => ({ ...e, camera: { ...e.camera, splitSize: v } }))}
                      />
                      <Toggle label="Fill the screen's side" on={edits.camera.splitFill === true} onChange={(v) => change((e) => ({ ...e, camera: { ...e.camera, splitFill: v } }))} />
                    </>
                  )}
                </Group>
                {cameraHere && (
                  <Group
                    title="Transition"
                    aside={
                      <span className="tabular-nums text-[12px] text-muted">at {clock(cameraHere.t)}</span>
                    }
                  >
                    <div className="grid grid-cols-3 gap-1.5">
                      {CAMERA_TRANSITIONS.map((tr) => (
                        <button
                          key={tr.value}
                          type="button"
                          aria-pressed={cameraHere.transition === tr.value}
                          onClick={() => setCameraChange(cameraHere.id, { transition: tr.value })}
                          className={`flex flex-col items-center gap-1 rounded-[10px] px-1 py-2 text-[12px] font-semibold transition-colors ${
                            cameraHere.transition === tr.value ? "bg-text text-canvas" : "bg-sunken text-muted hover:text-text"
                          }`}
                        >
                          <EaseCurve kind={tr.value} />
                          {tr.label}
                        </button>
                      ))}
                    </div>
                    {cameraHere.transition !== "cut" && (
                      <Slider label="Duration" value={cameraHere.duration} min={0.2} max={1.5} step={0.05} format={(v) => `${v.toFixed(2)} s`} onChange={(v) => setCameraChange(cameraHere.id, { duration: v })} />
                    )}
                  </Group>
                )}
                <Group title="Look">
                  <Segmented
                    label="Shape"
                    value={edits.camera.shape}
                    options={[
                      { value: "circle", label: "Circle" },
                      { value: "rounded", label: "Rounded" },
                      { value: "squircle", label: "Smooth", title: "Rounded, with corners that ease into the sides" },
                      { value: "square", label: "Square" },
                    ]}
                    onChange={(shape) => change((e) => ({ ...e, camera: { ...e.camera, shape } }))}
                  />
                  <Slider label="Size" value={edits.camera.size} min={0.12} max={0.45} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => change((e) => ({ ...e, camera: { ...e.camera, size: v } }))} />
                  <Toggle
                    label="Shrink when zoomed in"
                    on={edits.camera.shrinkOnZoom !== false}
                    onChange={(on) => change((e) => ({ ...e, camera: { ...e.camera, shrinkOnZoom: on } }))}
                  />
                </Group>
                <Group title="Shadow">
                  <Segmented
                    label="Shadow"
                    value={edits.camera.shadow ?? "soft"}
                    options={[
                      { value: "none", label: "None" },
                      { value: "soft", label: "Soft" },
                      { value: "deep", label: "Deep" },
                    ]}
                    onChange={(shadow) => change((e) => ({ ...e, camera: { ...e.camera, shadow } }))}
                  />
                </Group>
                <Group title="Frame">
                  <Segmented
                    label="Frame"
                    value={edits.camera.glass ? "glass" : edits.camera.border?.on ? "solid" : "none"}
                    options={[
                      { value: "none", label: "None" },
                      { value: "glass", label: "Glass" },
                      { value: "solid", label: "Solid" },
                    ]}
                    onChange={(frame) =>
                      change((e) => ({
                        ...e,
                        camera: { ...e.camera, glass: frame === "glass", border: { width: 4, color: "#ffffff", ...e.camera.border, on: frame === "solid" } },
                      }))
                    }
                  />
                  {!edits.camera.glass && edits.camera.border?.on && (
                    <>
                      <Slider
                        label="Width"
                        value={edits.camera.border.width}
                        min={1}
                        max={12}
                        step={1}
                        format={(v) => `${v}`}
                        onChange={(v) => change((e) => ({ ...e, camera: { ...e.camera, border: { ...e.camera.border!, width: v } } }))}
                      />
                      <div className="flex items-center gap-2">
                        {["#ffffff", "#18181b", "#f35733", "#2563eb", "#16a34a", "#f59e0b"].map((c) => (
                          <button
                            key={c}
                            type="button"
                            aria-label={c}
                            onClick={() => change((e) => ({ ...e, camera: { ...e.camera, border: { ...e.camera.border!, color: c } } }))}
                            className={`size-7 rounded-full ${edits.camera.border?.color === c ? "ring-2 ring-text ring-offset-2 ring-offset-canvas" : "ring-1 ring-black/10"}`}
                            style={{ background: c }}
                          />
                        ))}
                        <span className="relative size-7 overflow-hidden rounded-full ring-1 ring-black/10" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}>
                          <input
                            type="color"
                            aria-label="Pick any color"
                            value={edits.camera.border.color}
                            onChange={(ev) => change((e) => ({ ...e, camera: { ...e.camera, border: { ...e.camera.border!, color: ev.target.value } } }))}
                            className="absolute inset-0 size-full cursor-pointer opacity-0"
                          />
                        </span>
                      </div>
                    </>
                  )}
                </Group>
              </>
            ) : (
              <Group title="Camera">
                <p className="text-[13px] text-muted">This recording has no camera.</p>
              </Group>
            ))}

          {panel === "pet" && pet && (
            <Group title="Pet">
              {edits.pet ? (
                <>
                  <Toggle label="Show" on={edits.pet.show} onChange={(v) => change((e) => ({ ...e, pet: { ...(e.pet ?? NEW_PET), show: v } }))} />
                  <Slider
                    label="Size"
                    value={edits.pet.size}
                    min={60}
                    max={600}
                    step={5}
                    format={(v) => `${Math.round(v)} px`}
                    onChange={(v) =>
                      change((e) => {
                        const cur = e.pet ?? NEW_PET;
                        const cv = canvasRef.current;
                        // Snapped to a spot: stay in it as the size changes.
                        const spot = cv && PET_SPOTS.find((k) => {
                          const at = petSpot(k, cur.size, cv.width, cv.height);
                          return Math.abs(at.x - cur.x) < 0.003 && Math.abs(at.y - cur.y) < 0.003;
                        });
                        return { ...e, pet: { ...cur, size: v, ...(cv && spot ? petSpot(spot, v, cv.width, cv.height) : {}) } };
                      })
                    }
                  />
                  <div>
                    <p className="mb-2 text-[13px] text-muted">Position</p>
                    <div className="grid aspect-video w-full grid-cols-3 gap-1 rounded-lg border border-line p-1">
                      {PET_SPOTS.map((spot) => {
                        const c = canvasRef.current;
                        const at = c && edits.pet ? petSpot(spot, edits.pet.size, c.width, c.height) : null;
                        const on = !!at && !!edits.pet && Math.abs(at.x - edits.pet.x) < 0.003 && Math.abs(at.y - edits.pet.y) < 0.003;
                        return (
                          <button
                            key={spot}
                            type="button"
                            aria-label={`${["Top", "Middle", "Bottom"][+spot[0]]} ${["left", "middle", "right"][+spot[1]]}`}
                            aria-pressed={on}
                            onClick={() => {
                              const cv = canvasRef.current;
                              if (!cv) return;
                              change((e) => {
                                const cur = e.pet ?? NEW_PET;
                                return { ...e, pet: { ...cur, ...petSpot(spot, cur.size, cv.width, cv.height) } };
                              });
                            }}
                            className={`grid place-items-center rounded-md transition-colors hover:bg-sunken ${on ? "bg-sunken" : ""}`}
                          >
                            <span className={`size-2 rounded-full ${on ? "bg-text" : "bg-faint"}`} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {(() => {
                    const cv = canvasRef.current;
                    if (!cv || !edits.pet) return null;
                    // In pixels of a 1080p video (the same pixels as the size), measured to the pet's middle.
                    const unit = Math.min(cv.width, cv.height) / 1080;
                    const W = cv.width / unit;
                    const H = cv.height / unit;
                    const setPet = (patch: Partial<NonNullable<typeof edits.pet>>) => change((e) => ({ ...e, pet: { ...(e.pet ?? NEW_PET), ...patch } }));
                    return (
                      <div className="grid grid-cols-3 gap-2">
                        <NumberField label="X" suffix="px" value={edits.pet.x * W} min={-W / 2} max={W * 1.5} onChange={(v) => setPet({ x: v / W })} />
                        <NumberField label="Y" suffix="px" value={edits.pet.y * H} min={-H / 2} max={H * 1.5} onChange={(v) => setPet({ y: v / H })} />
                        <NumberField label="Size" suffix="px" value={edits.pet.size} min={20} max={2000} onChange={(v) => setPet({ size: v })} />
                      </div>
                    );
                  })()}
                  <p className="text-[12px] text-muted">Or drag it on the preview. It gets 30% smaller while the screen is zoomed in.</p>
                  <button type="button" onClick={() => change((e) => ({ ...e, pet: undefined }))} className={buttonClass("ghost", "sm", "w-full")}>
                    Remove pet
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => change((e) => ({ ...e, pet: NEW_PET }))} className={buttonClass("secondary", "md", "w-full")}>
                  {ICONS.pet}
                  Add pet
                </button>
              )}
              {!petReady && <p className="text-[12px] text-muted">Loading the pet…</p>}
            </Group>
          )}

          {panel === "text" &&
            (textPicked ? (
              <TextSettings layer={textPicked} onChange={(patch) => setText(textPicked.id, patch)} />
            ) : (
              <Group title="Texts">
                <button type="button" onClick={addText} className={buttonClass("secondary", "md", "w-full")}>
                  {ICONS.addText}
                  Add text
                </button>
                {texts.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setPicked({ kind: "text", id: l.id });
                      seek(l.start + 0.01);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-[10px] border border-line px-3 py-2 text-left text-[14px] hover:bg-sunken"
                  >
                    <span className="truncate">{l.text.split("\n")[0] || "Text"}</span>
                    <span className="shrink-0 font-mono text-[12px] tabular-nums text-muted">{clock(l.start)}</span>
                  </button>
                ))}
              </Group>
            ))}

          {panel === "blur" &&
            (blurPicked ? (
              <Group title="Blur">
                <Segmented
                  label="Style"
                  value={blurPicked.style}
                  options={[
                    { value: "blur", label: "Blur" },
                    { value: "pixelate", label: "Pixelate" },
                  ]}
                  onChange={(style) => setBlur(blurPicked.id, { style })}
                />
                <Slider label="Strength" value={blurPicked.strength} min={0.1} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setBlur(blurPicked.id, { strength: v })} />
                <p className="text-[12px] text-muted">Drag the box on the preview to move it, and its corner to resize it.</p>
              </Group>
            ) : (
              <Group title="Blurs">
                <button type="button" onClick={addBlur} className={buttonClass("secondary", "md", "w-full")}>
                  {ICONS.addBlur}
                  Add blur
                </button>
                {blurs.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setPicked({ kind: "blur", id: b.id });
                      seek(b.start + 0.01);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-[10px] border border-line px-3 py-2 text-left text-[14px] hover:bg-sunken"
                  >
                    <span>
                      {b.style === "pixelate" ? "Pixelate" : "Blur"} {i + 1}
                    </span>
                    <span className="shrink-0 font-mono text-[12px] tabular-nums text-muted">{clock(b.start)}</span>
                  </button>
                ))}
              </Group>
            ))}

          {panel === "sound" && (
            <Group title="Tracks">
              <Toggle label="Voice" on={edits.sound.voice} disabled={!has.voice} onChange={(v) => change((e) => ({ ...e, sound: { ...e.sound, voice: v } }))} />
              <Toggle label="Tab & system sound" on={edits.sound.sound} disabled={!has.sound} onChange={(v) => change((e) => ({ ...e, sound: { ...e.sound, sound: v } }))} />
            </Group>
          )}

          {watermark && (
            <p className="border-t border-line px-5 py-4 text-[12px] leading-relaxed text-muted">
              Free plan videos show a small Showthrough mark.{" "}
              <Link href="/pricing" className="font-semibold text-text underline underline-offset-2">
                Remove it
              </Link>
            </p>
          )}
        </aside>

        {/* Preview */}
        <div className="flex min-w-0 flex-1 flex-col bg-sunken/60">
          <div ref={stageRef} className="relative grid min-h-0 flex-1 place-items-center p-6">
            <div className="flex flex-col items-center">
              <div className="relative">
              <canvas
                ref={canvasRef}
                width={preview.width}
                height={preview.height}
                onClick={onPreviewClick}
                onPointerDown={onPreviewDown}
                className={`rounded-[10px] shadow-[0_1px_2px_rgba(0,0,0,.06),0_12px_32px_-12px_rgba(0,0,0,.25)] ${placing ? "cursor-crosshair" : ""}`}
                style={{ width: preview.css, height: Math.round(preview.css / ratio) }}
                data-testid="studio-preview"
              />
              {cropping && cropOutline && (
                <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]">
                  <span
                    className="pointer-events-auto absolute cursor-move outline outline-2 outline-white"
                    style={{ ...cropOutline, boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)" }}
                    onPointerDown={(e) => dragCrop(e, "move")}
                  >
                    {/* Thirds, to help line things up */}
                    <span className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/35" />
                    <span className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/35" />
                    <span className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/35" />
                    <span className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/35" />
                    {(["tl", "tr", "bl", "br"] as const).map((c) => (
                      <span
                        key={c}
                        onPointerDown={(e) => dragCrop(e, c)}
                        className={`absolute size-4 rounded-[3px] border-2 border-white bg-[#18181b] ${c[0] === "t" ? "-top-2" : "-bottom-2"} ${c[1] === "l" ? "-left-2" : "-right-2"} ${
                          c === "tl" || c === "br" ? "cursor-nwse-resize" : "cursor-nesw-resize"
                        }`}
                      />
                    ))}
                  </span>
                </span>
              )}
              {blurOutline && blurPicked && (
                <span
                  className="absolute cursor-move rounded-[4px] outline outline-2 outline-offset-2 outline-[#64748b]"
                  style={blurOutline}
                  onPointerDown={(e) => dragBlur(e, blurPicked, "move")}
                  title="Drag to move"
                >
                  <span
                    onPointerDown={(e) => dragBlur(e, blurPicked, "resize")}
                    className="absolute -bottom-2 -right-2 size-4 cursor-nwse-resize rounded-full border-2 border-white bg-[#64748b] shadow"
                    title="Drag to resize"
                  />
                </span>
              )}
              {textOutline && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute rounded-[4px] outline outline-2 outline-offset-4 outline-[#ec4899]"
                  style={textOutline}
                />
              )}
              </div>
              {/* Transport */}
              <div className="mt-3 flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 shadow-sm">
                <button type="button" onClick={() => seek(edits.trim.start)} aria-label="To the start" className="grid size-8 place-items-center rounded-full text-muted hover:bg-sunken hover:text-text">
                  {ICONS.toStart}
                </button>
                <button type="button" onClick={() => seek(time - 5)} aria-label="Back 5 seconds" className="grid size-8 place-items-center rounded-full text-muted hover:bg-sunken hover:text-text">
                  {ICONS.back}
                </button>
                <button type="button" onClick={playing ? pause : play} aria-label={playing ? "Pause" : "Play"} className="grid size-10 place-items-center rounded-full bg-text text-canvas hover:bg-text/85">
                  {playing ? ICONS.pause : ICONS.play}
                </button>
                <button type="button" onClick={() => seek(time + 5)} aria-label="Forward 5 seconds" className="grid size-8 place-items-center rounded-full text-muted hover:bg-sunken hover:text-text">
                  {ICONS.forward}
                </button>
                <button type="button" onClick={() => seek(edits.trim.end - 0.05)} aria-label="To the end" className="grid size-8 place-items-center rounded-full text-muted hover:bg-sunken hover:text-text">
                  {ICONS.toEnd}
                </button>
                <span className="ml-2 mr-3 font-mono text-[13px] tabular-nums">
                  {clock(time)} <span className="text-muted">/ {clock(duration)}</span>
                </span>
              </div>
            </div>
            {placing && (
              <div className="pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-xs font-semibold text-white">Click where the zoom should look</div>
            )}
            <video ref={screenRef} src={urls?.screen} muted playsInline preload="auto" className="hidden" onLoadedData={draw} onSeeked={draw} />
            {urls?.camera && <video ref={cameraRef} src={urls.camera} muted playsInline preload="auto" className="hidden" onLoadedData={draw} onSeeked={draw} />}
          </div>
        </div>
      </div>

      {/* Timeline */}
      <Timeline
        addSpeed={addSpeed}
        speeds={speeds}
        setSpeed={setSpeed}
        addBlur={addBlur}
        addCut={addCut}
        addText={addText}
        addZoom={addZoom}
        blurs={blurs}
        cameraChanges={cameraChanges}
        canRedo={canRedo}
        canUndo={canUndo}
        change={change}
        duration={duration}
        edits={edits}
        hasCamera={hasCamera}
        kept={kept}
        peaks={peaks}
        picked={picked}
        playing={playing}
        redo={redo}
        removePicked={removePicked}
        seek={seek}
        setBlur={setBlur}
        setCameraChange={setCameraChange}
        setPanel={setPanel}
        setPicked={setPicked}
        setText={setText}
        setZoom={setZoom}
        texts={texts}
        time={time}
        undo={undo}
        video={screenRef}
      />

      <Dialog open={askSignIn} onOpenChange={setAskSignIn}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign in to export</DialogTitle>
            <DialogDescription>Your edits are kept. After signing in you come right back here to download or save it.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button" onClick={() => setAskSignIn(false)} className={buttonClass("secondary", "md")}>
              Keep editing
            </button>
            <a href={signInHref ?? "/login"} className={buttonClass("primary", "md")}>
              Sign in with Google
            </a>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(job)} onOpenChange={(open) => !open && !busy && setJob(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{job?.error ? "Something went wrong" : job?.url ? (job.kind === "cloud" ? "Saved to your Cloudflare" : "Downloaded") : STEP_TEXT[job?.step ?? "preparing"]}</DialogTitle>
            <DialogDescription>
              {job?.error
                ? job.error
                : job?.url
                  ? job.kind === "cloud"
                    ? "Your video is ready to share."
                    : "Your MP4 is saved on this computer."
                  : `Keep this tab open. ${sizeLabel && size ? sizeLabel : sizes[sizes.length - 1].label}, ${OUTPUT.fps} fps.`}
            </DialogDescription>
          </DialogHeader>
          {busy && (
            <div className="h-2 overflow-hidden rounded-full bg-sunken">
              <div className="h-full rounded-full bg-text transition-[width]" style={{ width: `${Math.round((job?.progress ?? 0) * 100)}%` }} />
            </div>
          )}
          <DialogFooter>
            {busy ? (
              <button type="button" onClick={() => abortRef.current?.abort()} className={buttonClass("secondary", "md")}>
                Cancel
              </button>
            ) : job?.url && job.kind === "cloud" ? (
              <a href={job.url} className={buttonClass("primary", "md")}>
                Open video
              </a>
            ) : (
              <button type="button" onClick={() => setJob(null)} className={buttonClass("secondary", "md")}>
                Close
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

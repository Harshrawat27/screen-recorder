// Studio recordings (from the extension's Studio mode): the screen, camera and sounds were
// recorded apart and kept in the browser, with the mouse, clicks and typing. This file loads a
// recording (from the extension, or from the cloud once uploaded), turns the raw input into
// positions on the recorded picture, makes the automatic zooms, and works out the smoothed
// cursor and camera (zoom) movement, 60 times a second, so any moment can be drawn directly.

export const STUDIO_ID = /^\d{10,16}-[a-z0-9]{1,12}$/;
export const STUDIO_STORE_ID = "ngiiiademidnkjamgbaoijmfiphlmlpe";
export const FPS = 60;

export type Surface = "browser" | "window" | "monitor" | null;
export type StudioProject = {
  version: number;
  id: string;
  kind: "studio";
  title: string;
  createdAt: number;
  durationSec: number;
  surface: Surface;
  width: number | null;
  height: number | null;
  files: { screen: string; camera: string | null; audio: string | null };
  audioTracks: string[];
};
type RawEvent = { t: number; type: "m" | "c" | "k" | "s" | "w" | "o"; x?: number; y?: number; [key: string]: unknown };
export type StudioFiles = { screen: Blob; camera: Blob | null; audio: Blob | null };
export type StudioRecording = { project: StudioProject; events: { version: number; events: RawEvent[] }; files: StudioFiles };

export type Range = { start: number; end: number };
export type Point = { t: number; x: number; y: number; /** click or key */ k?: "c" | "k" };
/**
 * A zoom: how far in, and where to. Automatic ones go to each click or to the typing (`targets`,
 * in order), so what's happening sits in the middle. Others sit on a spot (x, y) or follow the
 * cursor.
 */
export type Zoom = { id: number; start: number; end: number; level: number; auto: boolean; x: number | null; y: number | null; targets?: Point[] | null };
export type Corner = "bl" | "br" | "tl" | "tr";
export type CameraShape = "circle" | "rounded" | "squircle" | "square";
/** Where the camera is: a corner (small or large), a full-height column beside the screen, filling the frame, or hidden. */
export type CameraLayout = Corner | "bl-lg" | "br-lg" | "tl-lg" | "tr-lg" | "split-l" | "split-r" | "full" | "hidden";
export const isSplit = (layout: CameraLayout) => layout === "split-l" || layout === "split-r";
export type CameraTransition = "smooth" | "ease" | "quart" | "spring" | "fade" | "cut";
/** From `t` (seconds of the recording) the camera goes to `layout`, moving for `duration`. */
/** A part of the recording played faster. */
export type SpeedPart = { id: number; start: number; end: number; rate: number };
export const SPEEDS = [1, 2, 4, 8, 16] as const;

/** A box on the recording that's blurred (or pixelated) from `start` to `end`. Its place is a share
 * of the recording's width and height, so it stays on the same spot when the picture zooms. */
export type BlurArea = {
  id: number;
  start: number;
  end: number;
  x: number;
  y: number;
  w: number;
  h: number;
  style: "blur" | "pixelate";
  /** 0 to 1. */
  strength: number;
};
/** How a text comes in (or goes out): from a side, fading, popping, sharpening, or typed. */
export type TextAnim = "none" | "fade" | "left" | "right" | "top" | "bottom" | "pop" | "blur" | "type";
export const TEXT_ANIMS: { value: TextAnim; label: string }[] = [
  { value: "none", label: "None" },
  { value: "fade", label: "Fade" },
  { value: "pop", label: "Pop" },
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
  { value: "top", label: "Top" },
  { value: "bottom", label: "Bottom" },
  { value: "blur", label: "Blur" },
  { value: "type", label: "Type" },
];
/** A text on the video, shown from `start` to `end` (seconds of the recording). */
export type TextLayer = {
  id: number;
  start: number;
  end: number;
  text: string;
  /** Its centre, as a share of the picture's width and height. */
  x: number;
  y: number;
  font: string;
  weight: number;
  /** Height of a line, as a share of the picture's height. */
  size: number;
  color: string;
  align: "left" | "center" | "right";
  italic?: boolean;
  background?: { on: boolean; color: string };
  shadow?: boolean;
  in: TextAnim;
  out: TextAnim;
  /** Seconds each animation takes. */
  animDuration: number;
};
export type CameraChange = { id: number; t: number; layout: CameraLayout; transition: CameraTransition; duration: number };

export const CAMERA_LAYOUTS: { value: CameraLayout; label: string }[] = [
  { value: "tl", label: "Top left" },
  { value: "tr", label: "Top right" },
  { value: "bl", label: "Bottom left" },
  { value: "br", label: "Bottom right" },
  { value: "tl-lg", label: "Top left, large" },
  { value: "tr-lg", label: "Top right, large" },
  { value: "bl-lg", label: "Bottom left, large" },
  { value: "br-lg", label: "Bottom right, large" },
  { value: "split-l", label: "Camera on the left" },
  { value: "split-r", label: "Camera on the right" },
  { value: "full", label: "Camera only" },
  { value: "hidden", label: "Hidden" },
];
export const CAMERA_TRANSITIONS: { value: CameraTransition; label: string }[] = [
  { value: "smooth", label: "Smooth" },
  { value: "ease", label: "Ease out" },
  { value: "quart", label: "Quart" },
  { value: "spring", label: "Spring" },
  { value: "fade", label: "Fade" },
  { value: "cut", label: "Cut" },
];

/** The layout the video starts with (older saves only have a corner). */
export const baseLayout = (camera: Edits["camera"]): CameraLayout => camera.layout ?? camera.corner;
export type PetSettings = { show: boolean; x: number; y: number; size: number };
export type Edits = {
  version: 1;
  trim: Range;
  cuts: (Range & { id: number })[];
  zooms: Zoom[];
  /** The bigger cursor drawn over the one recorded on the page (same spot, same shape). */
  cursor: { show: boolean; size: number; smooth: number; clicks: boolean; shadow?: boolean };
  /** How far the noted spots are from the cursor in the picture (found once, by lining them up). */
  offset?: { x: number; y: number; t?: number } | null;
  /** The part of the recording to keep, as shares of its width and height (null: all of it). It's centred in the frame. */
  crop?: { x: number; y: number; w: number; h: number } | null;
  /** Parts played faster (2× to 16×), as parts of the recording. Their sound is muted. */
  speeds?: SpeedPart[];
  /** Parts of the recording to hide (emails, names, keys). */
  blurs?: BlurArea[];
  /** Texts over the video (titles, captions, callouts). */
  texts?: TextLayer[];
  /** The pet (some accounts only, lib/pet-access.ts): its middle (shares of the frame) and height in pixels at 1080p. */
  pet?: PetSettings;
  camera: {
    show: boolean;
    /** Where the small camera sits (older saves); `layout` takes over when set. */
    corner: Corner;
    size: number;
    shape: CameraShape;
    /** Off unless turned on. */
    border?: { on: boolean; width: number; color: string };
    /** A frosted-glass rim around the camera (blurs what's behind). Off unless turned on. */
    glass?: boolean;
    shadow?: "none" | "soft" | "deep";
    /** Gets a bit smaller while the screen is zoomed in. On unless turned off. */
    shrinkOnZoom?: boolean;
    /** The layout from the start; `changes` switch it later on, each with its transition. */
    layout?: CameraLayout;
    changes?: CameraChange[];
    /** Side by side: the camera column's share of the width (0.32 unless set). */
    splitSize?: number;
    /** Side by side: the screen fills its side (cropping its edges) instead of fitting inside it. */
    splitFill?: boolean;
  };
  /**
   * What's behind the screen: a gradient (`preset`, from BACKGROUNDS), a plain colour (`color`)
   * or a picture (`image`, see lib/studio/backgrounds.ts). Older saves have no `kind`: gradient.
   */
  background: {
    kind?: "gradient" | "color" | "image";
    preset: number;
    color?: string;
    image?: string | null;
    padding: number;
    radius: number;
    shadow: boolean;
    /**
     * Set while the background is switched off (the screen fills the frame, on black): what it
     * was before, to bring back when it's switched on again.
     */
    off?: { kind?: "gradient" | "color" | "image"; color?: string; padding: number; shadow: boolean } | null;
  };
  sound: { voice: boolean; sound: boolean };
  /** The finished video's shape. Older saves have none: 16:9. */
  aspect?: Aspect;
};

/** "original": the recording's own shape (what's left of it after cropping). */
export type Aspect = "original" | "16:9" | "9:16" | "1:1" | "4:3" | "4:5";
export const ASPECTS: { value: Aspect; label: string; title: string }[] = [
  { value: "original", label: "Original", title: "The shape you recorded" },
  { value: "16:9", label: "16:9", title: "Wide: YouTube, websites" },
  { value: "9:16", label: "9:16", title: "Vertical: Reels, Shorts, TikTok" },
  { value: "1:1", label: "1:1", title: "Square" },
  { value: "4:5", label: "4:5", title: "Portrait: Instagram, LinkedIn" },
  { value: "4:3", label: "4:3", title: "Classic" },
];
/** Width divided by height of the finished video. */
export function aspectRatio(edits: Pick<Edits, "aspect" | "crop"> | null | undefined, source?: { width: number | null; height: number | null } | null) {
  if (edits?.aspect === "original") {
    // The recording's shape, or 16:9 when its size isn't known.
    if (!source?.width || !source.height) return 16 / 9;
    return (source.width * (edits.crop?.w ?? 1)) / (source.height * (edits.crop?.h ?? 1));
  }
  const [w, h] = (edits?.aspect ?? "16:9").split(":").map(Number);
  return w / h;
}

/** Where the mouse was (0–1 across the recorded picture), and where clicks and typing happened. */
export type Shape = "a" | "h" | "t"; // arrow, hand, text
export type Input = {
  moves: { t: number; x: number; y: number; s?: Shape }[];
  /** When the mouse left the page (no cursor until it's back). */
  outs: number[];
  /** One page pixel, as a share of the picture's width (the size the recorded cursor has). */
  unit: number;
  clicks: { t: number; x: number; y: number }[];
  keys: { t: number; x: number | null; y: number | null }[];
  /** The recording is the tab the mouse was tracked in, without the real cursor: we draw ours. */
  drawCursor: boolean;
};

// ---- Loading -----------------------------------------------------------------------------------

/**
 * A recording kept by the extension, read through its studio-bridge.html in a hidden frame.
 * `extensionId`: the copy that recorded it (the link it opens carries it); the store one otherwise.
 */
export function loadFromExtension(id: string, extensionId: string | null, timeoutMs = 6000): Promise<StudioRecording | null> {
  const ext = extensionId && /^[a-p]{32}$/.test(extensionId) ? extensionId : STUDIO_STORE_ID;
  const origin = `chrome-extension://${ext}`;
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.src = `${origin}/studio-bridge.html`;
    frame.style.display = "none";
    const request = Math.random().toString(36).slice(2);
    let ready = false;
    const done = (fn: () => void) => {
      clearTimeout(timer);
      removeEventListener("message", onMessage);
      frame.remove();
      fn();
    };
    const timer = window.setTimeout(() => {
      if (!ready) done(() => reject(new Error("no_extension")));
    }, timeoutMs);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || !event.data?.showthroughStudio) return;
      if (event.data.ready) {
        ready = true;
        frame.contentWindow?.postMessage({ request, type: "get", id }, origin);
        return;
      }
      if (event.data.request !== request) return;
      if (!event.data.ok) done(() => reject(new Error(event.data.error || "bridge")));
      else done(() => resolve(event.data.recording ?? null));
    };
    addEventListener("message", onMessage);
    document.body.append(frame);
  });
}

/** A Studio recording the extension still keeps in this browser (not saved anywhere yet). */
export type LocalStudio = {
  id: string;
  title: string | null;
  createdAt: number | null;
  durationSec: number | null;
  /** When the extension will remove it (30 days after recording). */
  expiresAt: number | null;
  /** A small JPEG still, as a data: URL. */
  thumbnail: string | null;
};

/** Where the extension copy that last opened the Studio editor is remembered (for dev copies). */
export const STUDIO_EXT_KEY = "studio-extension";

/**
 * The unsaved Studio recordings in this browser, newest first. Null when the extension can't be
 * reached (not installed, another browser, or a version without the list).
 */
export function listFromExtension(extensionId: string | null, timeoutMs = 5000): Promise<LocalStudio[] | null> {
  const ext = extensionId && /^[a-p]{32}$/.test(extensionId) ? extensionId : STUDIO_STORE_ID;
  const origin = `chrome-extension://${ext}`;
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.src = `${origin}/studio-bridge.html`;
    frame.style.display = "none";
    const request = Math.random().toString(36).slice(2);
    const done = (value: LocalStudio[] | null) => {
      clearTimeout(timer);
      removeEventListener("message", onMessage);
      frame.remove();
      resolve(value);
    };
    // Making the stills the first time can take a moment.
    let timer = window.setTimeout(() => done(null), timeoutMs);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || !event.data?.showthroughStudio) return;
      if (event.data.ready) {
        clearTimeout(timer);
        timer = window.setTimeout(() => done(null), 30_000);
        frame.contentWindow?.postMessage({ request, type: "list" }, origin);
        return;
      }
      if (event.data.request !== request) return;
      done(event.data.ok && Array.isArray(event.data.recordings) ? (event.data.recordings as LocalStudio[]) : null);
    };
    addEventListener("message", onMessage);
    document.body.append(frame);
  });
}

/** Removes a recording from the extension (after it's been saved). */
export function deleteFromExtension(id: string, extensionId: string | null): Promise<void> {
  const ext = extensionId && /^[a-p]{32}$/.test(extensionId) ? extensionId : STUDIO_STORE_ID;
  const origin = `chrome-extension://${ext}`;
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.src = `${origin}/studio-bridge.html`;
    frame.style.display = "none";
    const request = Math.random().toString(36).slice(2);
    const finish = () => {
      removeEventListener("message", onMessage);
      frame.remove();
      resolve();
    };
    const timer = window.setTimeout(finish, 5000);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || !event.data?.showthroughStudio) return;
      if (event.data.ready) frame.contentWindow?.postMessage({ request, type: "delete", id }, origin);
      else if (event.data.request === request) {
        clearTimeout(timer);
        finish();
      }
    };
    addEventListener("message", onMessage);
    document.body.append(frame);
  });
}

/** What's saved next to an uploaded Studio video, so it can be edited again anywhere. */
export type CloudStudio = {
  version: 1;
  project: StudioProject;
  events: { version: number; events: RawEvent[] };
  edits: Edits;
  /** Each source file in pieces (the upload limit is 100 MB a request). */
  parts: { screen: string[]; camera: string[]; audio: string[] };
};

export async function loadFromCloud(base: string, signal?: AbortSignal): Promise<{ recording: StudioRecording; edits: Edits } | null> {
  const res = await fetch(`${base}/studio.json`, { cache: "no-store", signal });
  if (!res.ok) return null;
  const saved = (await res.json()) as CloudStudio;
  const join = async (names: string[], type: string) => {
    if (!names.length) return null;
    const blobs = await Promise.all(
      names.map(async (name) => {
        const r = await fetch(`${base}/${name}`, { signal });
        if (!r.ok) throw new Error(`Missing ${name}`);
        return r.blob();
      }),
    );
    return new Blob(blobs, { type });
  };
  const [screen, camera, audio] = await Promise.all([
    join(saved.parts.screen, "video/mp4"),
    join(saved.parts.camera, "video/mp4"),
    join(saved.parts.audio, "audio/webm"),
  ]);
  if (!screen) return null;
  // A picture background saved next to the video: point at it where it lives.
  const edits = saved.edits;
  const image = edits.background?.image;
  if (image?.startsWith("file:")) edits.background = { ...edits.background, image: `url:${base}/${image.slice(5)}` };
  return { recording: { project: saved.project, events: saved.events, files: { screen, camera, audio } }, edits };
}

// ---- Input: raw page positions to the recorded picture -----------------------------------------

/**
 * The extension notes positions in page pixels, with the window's size and place. A tab
 * recording is the page itself; a window recording is the whole Chrome window (toolbar on
 * top); a screen recording is the whole display. If the sizes don't match (another tab or
 * display was recorded), the positions are left out.
 */
/** Moves every noted spot by `offset` (a share of the picture), found by lining up the cursor. */
export function shiftInput(input: Input, offset: { x: number; y: number; t?: number } | null | undefined): Input {
  if (!offset || (!offset.x && !offset.y && !offset.t)) return input;
  const lag = offset.t ?? 0;
  const move = <T extends { t: number; x: number; y: number }>(p: T): T => ({ ...p, t: p.t + lag, x: p.x + offset.x, y: p.y + offset.y });
  return {
    ...input,
    moves: input.moves.map(move),
    outs: input.outs.map((t) => t + lag),
    clicks: input.clicks.map((c) => (Number.isFinite(c.x) ? move(c) : { ...c, t: c.t + lag })),
    keys: input.keys.map((k) => (k.x !== null && k.y !== null ? { ...k, t: k.t + lag, x: k.x + offset.x, y: k.y + offset.y } : { ...k, t: k.t + lag })),
  };
}

export function readInput(project: StudioProject, raw: RawEvent[]): Input {
  const W = project.width ?? 0;
  const H = project.height ?? 0;
  let m: Record<string, number> | null = null;
  // Chrome fits what it records into the picture without stretching (bars on the sides or top
  // and bottom if the shapes differ): the same fit finds the spot in the picture.
  const fit = (x: number, y: number, cw: number, ch: number) => {
    if (!W || !H || !cw || !ch) return null;
    const scale = Math.min(W / cw, H / ch);
    return { x: ((W - cw * scale) / 2 + x * scale) / W, y: ((H - ch * scale) / 2 + y * scale) / H };
  };
  const place = (x: number, y: number): { x: number; y: number } | null => {
    if (!m) return null;
    const { iw, ih, ow, oh, sx, sy, sw, sh } = m;
    const side = Math.max(0, (ow - iw) / 2);
    const top = Math.max(0, oh - ih - side); // tabs, address bar, bookmarks
    let p: { x: number; y: number } | null = null;
    if (project.surface === "browser") p = fit(x, y, iw, ih);
    else if (project.surface === "window") p = fit(side + x, top + y, ow, oh);
    else if (project.surface === "monitor") {
      // Where this display starts. The window's place counts from the main display's top left,
      // menu bar included; Chrome only tells where the usable area starts (below a Mac's menu
      // bar), so a small top offset is the menu bar, not another display.
      const left = m.al ?? 0;
      const topOf = m.at ?? 0;
      const originY = topOf >= 0 && topOf < 80 ? 0 : topOf;
      p = fit(sx - left + side + x, sy - originY + top + y, sw, sh);
    }
    if (!p || p.x < -0.05 || p.x > 1.05 || p.y < -0.05 || p.y > 1.05) return null;
    return { x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) };
  };
  const input: Input = { moves: [], outs: [], clicks: [], keys: [], drawCursor: false, unit: 0 };
  for (const e of [...raw].sort((a, b) => a.t - b.t)) {
    if (e.type === "w") {
      m = e as unknown as Record<string, number>;
      if (!input.unit) {
        const a = place(0, 0);
        const b = place(100, 0);
        if (a && b) input.unit = (b.x - a.x) / 100;
      }
      continue;
    }
    const at = typeof e.x === "number" && typeof e.y === "number" ? place(e.x, e.y) : null;
    const shape = (["a", "h", "t"] as const).find((k) => k === e.s);
    if (e.type === "m" && at) input.moves.push({ t: e.t, ...at, s: shape });
    else if (e.type === "o") input.outs.push(e.t);
    else if (e.type === "c") {
      // A click still zooms when its spot isn't known (the zoom then follows the cursor).
      input.clicks.push({ t: e.t, x: at?.x ?? NaN, y: at?.y ?? NaN });
      if (at) input.moves.push({ t: e.t, ...at, s: shape });
    } else if (e.type === "k") input.keys.push({ t: e.t, x: at?.x ?? null, y: at?.y ?? null });
  }
  // The extension draws the cursor on the page while recording (in its shape: arrow, hand, text),
  // and notes where. The editor draws a bigger copy right over it.
  input.drawCursor = input.moves.length > 0 && input.unit > 0 && input.moves.some((mv) => mv.s);
  return input;
}

// ---- Automatic zooms -----------------------------------------------------------------------------

/**
 * Zooms where things happen: every click (the click goes in the middle; more clicks soon after
 * keep the zoom and move to each one), and typing (the zoom sits where the typing is).
 */
export function autoZooms(input: Input, duration: number, firstId = 1): Zoom[] {
  type Found = { start: number; end: number; level: number; targets: Point[]; follow: boolean };
  const found: Found[] = [];
  // Clicks: a zoom from just before each click until 2.2 s after the last one close to it.
  let run: Found | null = null;
  for (const c of input.clicks) {
    const spot: Point[] = Number.isFinite(c.x) ? [{ ...c, k: "c" }] : [];
    if (run && c.t <= run.end + 1.5) {
      run.end = c.t + 2.2;
      run.targets.push(...spot);
    } else {
      run = { start: c.t - 0.35, end: c.t + 2.2, level: 1.8, targets: spot, follow: !spot.length };
      found.push(run);
    }
  }
  // Typing: two or more keys, each within 1.5 s of the last.
  let keys: Input["keys"] = [];
  const closeKeys = () => {
    if (keys.length >= 2) {
      const placed: Point[] = keys.filter((k): k is { t: number; x: number; y: number } => k.x !== null && k.y !== null).map((k) => ({ ...k, k: "k" }));
      found.push({ start: keys[0].t - 0.3, end: keys[keys.length - 1].t + 1.4, level: 2, targets: placed, follow: !placed.length });
    }
    keys = [];
  };
  for (const k of input.keys) {
    if (keys.length && k.t - keys[keys.length - 1].t > 1.5) closeKeys();
    keys.push(k);
  }
  closeKeys();
  // Overlapping or nearly touching zooms become one, going from target to target.
  found.sort((a, b) => a.start - b.start);
  const merged: Found[] = [];
  for (const z of found) {
    const start = Math.max(0, z.start);
    const end = Math.min(duration, Math.max(z.end, start + 1.2));
    const last = merged[merged.length - 1];
    if (last && start - last.end < 0.6) {
      last.end = Math.max(last.end, end);
      last.level = Math.max(last.level, z.level);
      last.targets = [...last.targets, ...z.targets].sort((a, b) => a.t - b.t);
      last.follow = last.follow && z.follow;
    } else merged.push({ ...z, start, end, targets: [...z.targets] });
  }
  return merged
    .filter((z) => z.end - z.start >= 0.6)
    .map((z, i) => ({ id: firstId + i, start: z.start, end: z.end, level: z.level, auto: true, x: null, y: null, targets: z.targets.length ? z.targets : null }));
}

export function defaultEdits(project: StudioProject, input: Input): Edits {
  const duration = project.durationSec;
  return {
    version: 1,
    trim: { start: 0, end: duration },
    cuts: [],
    zooms: autoZooms(input, duration),
    cursor: { show: input.drawCursor, size: 1.8, smooth: 0, clicks: true, shadow: true },
    camera: { show: Boolean(project.files.camera), corner: "bl", size: 0.24, shape: "circle" },
    background: { preset: 0, padding: 0.06, radius: 0.018, shadow: true },
    sound: { voice: true, sound: true },
  };
}

// ---- Smooth movement -------------------------------------------------------------------------------

/** The cursor and the zoom, 60 times a second over the whole recording. */
export type Paths = {
  frames: number;
  cursorX: Float32Array;
  cursorY: Float32Array;
  /** 1 while the mouse is on the page, 0 after it left. */
  cursorShow: Float32Array;
  /** 0 arrow, 1 hand, 2 text. */
  cursorShape: Uint8Array;
  zoom: Float32Array;
  centerX: Float32Array;
  centerY: Float32Array;
};

/** A spring that settles without overshooting: `speed` higher = quicker. */
function follow(current: number, velocity: number, target: number, speed: number, dt: number): [number, number] {
  const omega = speed;
  const x = current - target;
  const exp = Math.exp(-omega * dt);
  const temp = (velocity + omega * x) * dt;
  return [target + (x + temp) * exp, (velocity - omega * temp) * exp];
}

/** The cursor as found in the picture, frame by frame (60 a second), where it was moving. */
export type CursorFixes = Map<number, { x: number; y: number; s: number }>;

export function buildPaths(input: Input, edits: Pick<Edits, "zooms">, duration: number, fixes?: CursorFixes | null): Paths {
  const frames = Math.max(1, Math.ceil(duration * FPS) + 1);
  const cursorX = new Float32Array(frames);
  const cursorY = new Float32Array(frames);
  const cursorShow = new Float32Array(frames);
  const cursorShape = new Uint8Array(frames);
  const outs = [...input.outs].sort((a, b) => a - b);
  let oi = 0;
  let lastOut = -Infinity;
  const zoom = new Float32Array(frames);
  const centerX = new Float32Array(frames);
  const centerY = new Float32Array(frames);
  const dt = 1 / FPS;
  const moves = input.moves;
  let mi = 0;
  let cx = moves[0]?.x ?? 0.5;
  let cy = moves[0]?.y ?? 0.5;
  let fx = cx;
  let fy = cy;
  let vfx = 0;
  let vfy = 0;
  let lastMove = -Infinity;
  let zi = 0;
  const zooms = [...edits.zooms].sort((a, b) => a.start - b.start);
  let z = 1;
  let vz = 0;
  let px = 0.5;
  let py = 0.5;
  let pxWant = 0.5;
  let pyWant = 0.5;
  let wasOn = false;
  let vpx = 0;
  let vpy = 0;
  // The zoom that's on, and its latest click or key (and latest key) so far. They're in order of
  // time, so this only ever moves on: someone who types all the time has thousands in one zoom.
  let current: Zoom | null = null;
  let seen = -1;
  let key = -1;
  for (let f = 0; f < frames; f++) {
    const t = f * dt;
    // Where the cursor was drawn on the page at t: at the last note (exactly, so the bigger copy
    // covers it).
    while (mi + 1 < moves.length && moves[mi + 1].t <= t) {
      mi++;
      lastMove = moves[mi].t;
    }
    while (oi < outs.length && outs[oi] <= t) lastOut = outs[oi++];
    if (moves.length && moves[mi].t <= t) {
      cx = moves[mi].x;
      cy = moves[mi].y;
    } else if (moves.length) {
      cx = moves[0].x;
      cy = moves[0].y;
    }
    let shapeNow: number = moves.length ? ({ a: 0, h: 1, t: 2 } as const)[moves[mi].s ?? "a"] : 0;
    // Where the cursor was really seen in the picture wins (fast moves, starting, settling).
    const fix = fixes?.get(f);
    if (fix) {
      cx = fix.x;
      cy = fix.y;
      shapeNow = fix.s;
    }
    cursorX[f] = cx;
    cursorY[f] = cy;
    cursorShape[f] = shapeNow;
    cursorShow[f] = moves.length && moves[mi].t <= t && lastMove >= lastOut ? 1 : 0;
    // A camera that follows the cursor smoothly (for zooms that follow it).
    [fx, vfx] = follow(fx, vfx, cx, 14, dt);
    [fy, vfy] = follow(fy, vfy, cy, 14, dt);

    // The zoom on now (if any), eased in and out by the spring.
    while (zi < zooms.length && zooms[zi].end <= t) zi++;
    const on = zooms.slice(zi, zi + 3).find((zz) => zz.start <= t && t < zz.end) ?? null;
    const level = on ? on.level : 1;
    // Where the zoom looks. While typing: it holds still where the typing is, and only moves when
    // the text gets near the edge of what's shown (then it centres on it again), so the picture
    // doesn't drift with every key. Otherwise it travels with the cursor:
    // it only moves once the cursor gets near the edge of what's shown, and then glides, so going
    // from one click to the next is one smooth move. Without a cursor: from click to click.
    let wantX = 0.5;
    let wantY = 0.5;
    if (on) {
      if (on !== current) {
        current = on;
        seen = key = -1;
      }
      while (on.targets && seen + 1 < on.targets.length && on.targets[seen + 1].t <= t + 0.2) if (on.targets[++seen].k === "k") key = seen;
      const typing = on.targets && key >= 0 && on.targets[key].t >= t - 1.2 ? on.targets[key] : null;
      const zoomNow = Math.max(1, z);
      if (typing) {
        // Most of the zoomed view is a dead zone: the caret moving inside it doesn't move the view.
        const room = (0.5 / Math.max(zoomNow, on.level)) * 0.65;
        const hold = (view: number, caret: number) => (Math.abs(caret - view) > room ? caret : view);
        wantX = hold(pxWant, typing.x);
        wantY = hold(pyWant, typing.y);
      } else if (on.x !== null && on.y !== null) {
        wantX = on.x;
        wantY = on.y;
      } else if (moves.length && cursorShow[f]) {
        const margin = (0.5 / Math.max(zoomNow, on.level)) * 0.3;
        const keep = (centre: number, cur: number) => (cur > centre + margin ? cur - margin : cur < centre - margin ? cur + margin : centre);
        wantX = keep(Math.min(1 - 0.5 / on.level, Math.max(0.5 / on.level, pxWant)), fx);
        wantY = keep(Math.min(1 - 0.5 / on.level, Math.max(0.5 / on.level, pyWant)), fy);
      } else if (on.targets?.length) {
        const target = on.targets[Math.max(0, seen)];
        wantX = target.x;
        wantY = target.y;
      } else {
        wantX = pxWant;
        wantY = pyWant;
      }
      if (!wasOn) {
        // Zooming in: start right on the first click (or the cursor).
        const first = on.targets?.[0];
        wantX = first?.x ?? (moves.length ? cx : 0.5);
        wantY = first?.y ?? (moves.length ? cy : 0.5);
      }
    }
    pxWant = wantX;
    pyWant = wantY;
    wasOn = Boolean(on);
    [z, vz] = follow(z, vz, level, 7, dt);
    // Zooming in: the view starts on its target (no slide in from the middle); after that it pans.
    if (on && z < 1.05) {
      px = wantX;
      py = wantY;
      vpx = vpy = 0;
    }
    // Spots the view can't centre on (near the edges) count as the nearest one it can, so the
    // view starts moving the moment it's needed.
    const edge = 0.5 / Math.max(1, on ? on.level : z);
    const clampC = (v: number) => Math.min(1 - edge, Math.max(edge, v));
    wantX = clampC(wantX);
    wantY = clampC(wantY);
    px = clampC(px);
    py = clampC(py);
    [px, vpx] = follow(px, vpx, wantX, on ? 7 : 7, dt);
    [py, vpy] = follow(py, vpy, wantY, on ? 7 : 7, dt);
    const zz = Math.max(1, z);
    // Keep the zoomed view inside the picture.
    const half = 0.5 / zz;
    zoom[f] = zz;
    centerX[f] = Math.min(1 - half, Math.max(half, px));
    centerY[f] = Math.min(1 - half, Math.max(half, py));
  }
  return { frames, cursorX, cursorY, cursorShow, cursorShape, zoom, centerX, centerY };
}

/** Puts spots where the cursor was just found into movement that's already worked out. */
export function applySpots(paths: Paths, { frames, x, y, s }: { frames: Int32Array; x: Float32Array; y: Float32Array; s: Uint8Array }) {
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (f >= paths.frames) continue;
    paths.cursorX[f] = x[i];
    paths.cursorY[f] = y[i];
    paths.cursorShape[f] = s[i];
  }
}

export function pathAt(paths: Paths, t: number) {
  const f = Math.min(paths.frames - 1, Math.max(0, Math.round(t * FPS)));
  return {
    cursorX: paths.cursorX[f],
    cursorY: paths.cursorY[f],
    cursorShow: paths.cursorShow[f],
    cursorShape: paths.cursorShape[f],
    zoom: paths.zoom[f],
    centerX: paths.centerX[f],
    centerY: paths.centerY[f],
  };
}

// ---- Time ------------------------------------------------------------------------------------------

/** What's kept: the trimmed range without the cuts. */
/** A kept part of the recording, and how fast it plays (1 unless it's in a speed part). */
export type KeptRange = Range & { rate?: number };

export function keptRanges(edits: Edits): KeptRange[] {
  const out: Range[] = [];
  let at = edits.trim.start;
  for (const c of [...edits.cuts].sort((a, b) => a.start - b.start)) {
    if (c.end <= at || c.start >= edits.trim.end) continue;
    if (c.start > at) out.push({ start: at, end: Math.min(c.start, edits.trim.end) });
    at = Math.max(at, c.end);
  }
  if (at < edits.trim.end) out.push({ start: at, end: edits.trim.end });
  const speeds = (edits.speeds ?? []).filter((s) => s.rate > 1 && s.end > s.start).sort((a, b) => a.start - b.start);
  if (!speeds.length) return out.filter((r) => r.end - r.start > 0.01);
  // Split the kept parts where the speed changes.
  const res: KeptRange[] = [];
  for (const r of out) {
    let from = r.start;
    for (const s of speeds) {
      if (s.end <= from || s.start >= r.end) continue;
      if (s.start > from) res.push({ start: from, end: s.start });
      const to = Math.min(s.end, r.end);
      res.push({ start: Math.max(from, s.start), end: to, rate: s.rate });
      from = to;
    }
    if (from < r.end) res.push({ start: from, end: r.end });
  }
  return res.filter((r) => r.end - r.start > 0.01);
}

/** How long the finished video is (sped-up parts take less time). */
export const keptLength = (keep: KeptRange[]) => keep.reduce((sum, r) => sum + (r.end - r.start) / (r.rate ?? 1), 0);

/** A moment of the finished video, as a moment of the recording. */
export function sourceTime(keep: KeptRange[], t: number): number {
  let left = t;
  for (const r of keep) {
    const rate = r.rate ?? 1;
    const len = (r.end - r.start) / rate;
    if (left < len) return r.start + left * rate;
    left -= len;
  }
  const last = keep[keep.length - 1];
  return last ? last.end : 0;
}

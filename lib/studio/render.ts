// Draws one moment of a Studio video: the background, the screen (zoomed, with rounded corners
// and a shadow), the smooth cursor, the camera and, on the free plan, a small Showthrough mark.
// The same drawing is used for the editor's preview and for the exported video.

import { type BlurArea, type CameraLayout, type CameraTransition, type Edits, type Input, baseLayout, isSplit } from "@/lib/studio/project";
import { backgroundBitmap } from "@/lib/studio/backgrounds";
import { drawTexts } from "@/lib/studio/text";

export const BACKGROUNDS: { name: string; stops: string[]; angle: number }[] = [
  { name: "Sunset", stops: ["#ff7a59", "#f35733", "#b8326a"], angle: 135 },
  { name: "Ocean", stops: ["#3b82f6", "#6366f1", "#8b5cf6"], angle: 135 },
  { name: "Mint", stops: ["#34d399", "#10b981", "#0e7490"], angle: 135 },
  { name: "Peach", stops: ["#fde68a", "#fca5a5", "#f9a8d4"], angle: 135 },
  { name: "Night", stops: ["#1e293b", "#0f172a", "#020617"], angle: 160 },
  { name: "Paper", stops: ["#f5f5f4", "#e7e5e4"], angle: 180 },
  { name: "Ink", stops: ["#18181b", "#18181b"], angle: 180 },
];

export type Frame = {
  /** The recorded screen at this moment, and its size. */
  screen: CanvasImageSource | null;
  screenW: number;
  screenH: number;
  camera: CanvasImageSource | null;
  cameraW: number;
  cameraH: number;
  /** Seconds of the recording (for clicks). */
  t: number;
  /** Keep the whole recording in view (while cropping): no filling a side-by-side layout. */
  fit?: boolean;
  view: { cursorX: number; cursorY: number; cursorShow: number; cursorShape: number; zoom: number; centerX: number; centerY: number };
};

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Where the screen sits on the canvas. */
let pixelCanvas: OffscreenCanvas | null = null;

/** Blurred or pixelated boxes on the recording (drawn inside the zoom, so they follow it). */
function drawBlurs(ctx: Ctx, screen: CanvasImageSource, sw: number, sh: number, rect: { x: number; y: number; w: number; h: number }, blurs: BlurArea[], t: number) {
  for (const b of blurs) {
    if (t < b.start || t > b.end || b.w <= 0 || b.h <= 0) continue;
    const dx = rect.x + b.x * rect.w;
    const dy = rect.y + b.y * rect.h;
    const dw = b.w * rect.w;
    const dh = b.h * rect.h;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(dx, dy, dw, dh, Math.min(dw, dh) * 0.08);
    ctx.clip();
    if (b.style === "pixelate") {
      // Shrink the box to a few blocks, then draw it back up without smoothing.
      const block = Math.max(4, (0.006 + 0.03 * b.strength) * rect.w);
      const cw = Math.max(1, Math.round(dw / block));
      const chh = Math.max(1, Math.round(dh / block));
      pixelCanvas ??= new OffscreenCanvas(cw, chh);
      if (pixelCanvas.width !== cw || pixelCanvas.height !== chh) {
        pixelCanvas.width = cw;
        pixelCanvas.height = chh;
      }
      const g = pixelCanvas.getContext("2d")!;
      g.drawImage(screen, b.x * sw, b.y * sh, b.w * sw, b.h * sh, 0, 0, cw, chh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pixelCanvas, 0, 0, cw, chh, dx, dy, dw, dh);
    } else {
      // A blur, drawn from a slightly larger area so the edges don't fade to the background.
      const r = (0.004 + 0.02 * b.strength) * rect.w;
      const m = r * 2;
      ctx.filter = `blur(${r.toFixed(2)}px)`;
      const sx = Math.max(0, (dx - m - rect.x) / rect.w) * sw;
      const sy = Math.max(0, (dy - m - rect.y) / rect.h) * sh;
      const ex = Math.min(1, (dx + dw + m - rect.x) / rect.w) * sw;
      const ey = Math.min(1, (dy + dh + m - rect.y) / rect.h) * sh;
      ctx.drawImage(screen, sx, sy, ex - sx, ey - sy, rect.x + (sx / sw) * rect.w, rect.y + (sy / sh) * rect.h, ((ex - sx) / sw) * rect.w, ((ey - sy) / sh) * rect.h);
    }
    ctx.restore();
  }
}

type Crop = { x: number; y: number; w: number; h: number };
const NO_CROP: Crop = { x: 0, y: 0, w: 1, h: 1 };

/** A crop that's usable (inside the recording, not too small), or none. */
export function cropOf(crop: Crop | null | undefined): Crop {
  if (!crop || !(crop.w > 0.02) || !(crop.h > 0.02)) return NO_CROP;
  const x = Math.min(Math.max(0, crop.x), 0.98);
  const y = Math.min(Math.max(0, crop.y), 0.98);
  return { x, y, w: Math.min(crop.w, 1 - x), h: Math.min(crop.h, 1 - y) };
}

/**
 * Where the screen goes: the kept part of the recording centred in the frame (`rect`), where the
 * whole recording would be at that size (`full`), and the zoom's centre in the kept part (kept
 * inside it, so zooming never shows what was cropped off).
 */
export function layoutFor(
  W: number,
  H: number,
  sw: number,
  sh: number,
  padding: number,
  cropIn: Crop | null | undefined,
  view: { zoom: number; centerX: number; centerY: number },
  place?: ScreenPlace,
) {
  const area = place?.area ?? { x: 0, y: 0, w: W, h: H };
  let crop = cropOf(cropIn);
  // Filling its side: trim the recording's edges to the side's shape (eased in and out).
  if (place && place.fill > 0) {
    const pad = padding * Math.min(W, H);
    const target = Math.max(1, area.w - pad * 2) / Math.max(1, area.h - pad * 2);
    const kw = crop.w * sw;
    const kh = crop.h * sh;
    const cover = { ...crop };
    if (kw / kh > target) {
      cover.w = (kh * target) / sw;
      cover.x = crop.x + (crop.w - cover.w) / 2;
    } else {
      cover.h = kw / target / sh;
      cover.y = crop.y + (crop.h - cover.h) / 2;
    }
    const f = place.fill;
    crop = { x: crop.x + (cover.x - crop.x) * f, y: crop.y + (cover.y - crop.y) * f, w: crop.w + (cover.w - crop.w) * f, h: crop.h + (cover.h - crop.h) * f };
  }
  const rect = screenRect(W, H, sw * crop.w, sh * crop.h, padding, area);
  const full = { x: rect.x - (crop.x / crop.w) * rect.w, y: rect.y - (crop.y / crop.h) * rect.h, w: rect.w / crop.w, h: rect.h / crop.h };
  const zoom = view.zoom;
  let centerX = view.centerX;
  let centerY = view.centerY;
  if (crop !== NO_CROP) {
    const half = zoom > 1 ? 0.5 / zoom : 0.5;
    centerX = Math.min(1 - half, Math.max(half, (centerX - crop.x) / crop.w));
    centerY = Math.min(1 - half, Math.max(half, (centerY - crop.y) / crop.h));
  }
  return { rect, full, crop, zoom, centerX, centerY };
}

/** Maps a point of the recording (0 to 1) to the canvas at this zoom, and back. */
export function screenMapping(
  W: number,
  H: number,
  sw: number,
  sh: number,
  padding: number,
  view: { zoom: number; centerX: number; centerY: number },
  crop?: Crop | null,
  place?: ScreenPlace,
) {
  const { rect, full, zoom, centerX, centerY } = layoutFor(W, H, sw, sh, padding, crop, view, place);
  const ax = rect.x + rect.w / 2;
  const ay = rect.y + rect.h / 2;
  const fx = rect.x + centerX * rect.w;
  const fy = rect.y + centerY * rect.h;
  return {
    scale: zoom,
    rect,
    toCanvas: (x: number, y: number) => ({ x: ax + zoom * (full.x + x * full.w - fx), y: ay + zoom * (full.y + y * full.h - fy) }),
    toScreen: (cx: number, cy: number) => ({ x: ((cx - ax) / zoom + fx - full.x) / full.w, y: ((cy - ay) / zoom + fy - full.y) / full.h }),
  };
}

export function screenRect(W: number, H: number, sw: number, sh: number, padding: number, area: Box = { x: 0, y: 0, w: W, h: H }) {
  const pad = padding * Math.min(W, H);
  const aw = area.w - pad * 2;
  const ah = area.h - pad * 2;
  const scale = Math.min(aw / sw, ah / sh);
  const w = sw * scale;
  const h = sh * scale;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

type Box = { x: number; y: number; w: number; h: number };
/** Where the screen goes in the frame (all of it, or the side beside the camera), and how much it fills it. */
export type ScreenPlace = { area: Box; fill: number };

/** Side by side: the camera's column and the screen's side, for a split layout. */
function splitBoxes(layout: CameraLayout, edits: Edits, W: number, H: number) {
  const short = Math.min(W, H);
  const m = edits.background.padding * short;
  const col = W * Math.min(0.5, Math.max(0.2, edits.camera.splitSize ?? 0.32));
  const left = layout === "split-l";
  const area = { x: left ? col : 0, y: 0, w: W - col, h: H };
  const r = m > 0 ? edits.background.radius * short : 0;
  const cam = { x: left ? m : W - col, y: m, w: col - m, h: H - m * 2, r };
  return { area, cam };
}

/** Where the screen goes at `t`: the whole frame, or its side of a split layout (moving with the camera). */
export function screenPlaceAt(edits: Edits, t: number, W: number, H: number, fit = false): ScreenPlace {
  const whole = { x: 0, y: 0, w: W, h: H };
  if (!edits.camera.show) return { area: whole, fill: 0 };
  const placeOf = (l: CameraLayout) => (isSplit(l) ? { area: splitBoxes(l, edits, W, H).area, fill: edits.camera.splitFill && !fit ? 1 : 0 } : { area: whole, fill: 0 });
  const changes = [...(edits.camera.changes ?? [])].sort((a, b) => a.t - b.t);
  let from: CameraLayout = baseLayout(edits.camera);
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    if (t < c.t) break;
    const k = c.transition === "cut" || c.duration <= 0 ? 1 : Math.min(1, (t - c.t) / c.duration);
    const next = changes[i + 1];
    if (k >= 1 || (next && t >= next.t)) {
      from = c.layout;
      continue;
    }
    const a = placeOf(from);
    const b = placeOf(c.layout);
    // The screen moves smoothly even when the camera fades (a spring would overshoot the frame).
    const e = c.transition === "fade" || c.transition === "spring" ? EASE.smooth(k) : EASE[c.transition as keyof typeof EASE](k);
    return {
      area: { x: mix(a.area.x, b.area.x, e), y: mix(a.area.y, b.area.y, e), w: mix(a.area.w, b.area.w, e), h: mix(a.area.h, b.area.h, e) },
      fill: mix(a.fill, b.fill, e),
    };
  }
  return placeOf(from);
}

// The cursors, the same shapes the extension draws on the page while recording (lib: overlay.js),
// with the spot that points at where the mouse is. Made on first use (Path2D is browser-only).
const SHAPES = [
  { d: "M1 1 L1 17.5 L5 13.8 L8 20 L11 18.6 L8.1 12.4 L13.5 12.4 Z", hot: [1, 1], fill: "#111", line: "#fff", width: 1.3, outline: false },
  {
    d: "M6 1.5c-.8 0-1.5.7-1.5 1.5v7.3L3.3 9.2c-.6-.6-1.6-.6-2.1 0-.5.5-.5 1.3-.1 1.9l3.6 5c.9 1.2 2.3 1.9 3.8 1.9h2.6c2.4 0 4.4-2 4.4-4.4V9.3c0-.8-.7-1.5-1.5-1.5s-1.3.6-1.3.6V8c0-.8-.7-1.5-1.5-1.5-.6 0-1.2.4-1.4.9-.2-.6-.8-1-1.4-1-.8 0-1.5.7-1.5 1.5V3c0-.8-.7-1.5-1.5-1.5Z",
    hot: [6, 1.5],
    fill: "#fff",
    line: "#111",
    width: 1.2,
    outline: false,
  },
  { d: "M1 1h2.2c.5 0 .8.3.8.8M7 1H4.8c-.5 0-.8.3-.8.8v13.4c0 .5-.3.8-.8.8H1m6 0H4.8c-.5 0-.8-.3-.8-.8", hot: [4, 8.5], fill: "", line: "#111", width: 1.6, outline: true },
];
const paths2d: Path2D[] = [];
const shapePath = (i: number) => (paths2d[i] ??= new Path2D(SHAPES[i].d));

function drawBackground(ctx: Ctx, W: number, H: number, background: Edits["background"]) {
  const kind = background.kind ?? "gradient";
  if (kind === "color") {
    ctx.fillStyle = background.color || "#18181b";
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (kind === "image") {
    const picture = backgroundBitmap(background.image);
    if (picture) {
      const scale = Math.max(W / picture.width, H / picture.height);
      const w = picture.width * scale;
      const h = picture.height * scale;
      ctx.drawImage(picture, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      // Not loaded (yet): a quiet dark fill rather than nothing.
      ctx.fillStyle = "#18181b";
      ctx.fillRect(0, 0, W, H);
    }
    return;
  }
  const bg = BACKGROUNDS[background.preset] ?? BACKGROUNDS[0];
  const a = (bg.angle * Math.PI) / 180;
  const dx = (Math.cos(a) * W) / 2;
  const dy = (Math.sin(a) * H) / 2;
  const gradient = ctx.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy);
  bg.stops.forEach((c, i) => gradient.addColorStop(bg.stops.length === 1 ? 0 : i / (bg.stops.length - 1), c));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
}

/** Draws the pet; set by lib/studio/pet.ts once its pictures are ready (never for most accounts). */
type PetDrawer = (ctx: Ctx, box: { cx: number; cy: number; h: number }, t: number, look: { x: number; y: number } | null) => void;
let petDrawer: PetDrawer | null = null;
export function setPetDrawer(draw: PetDrawer | null) {
  petDrawer = draw;
}

export function drawFrame(ctx: Ctx, W: number, H: number, edits: Edits, input: Input, frame: Frame, watermark: boolean) {
  // Sizes are designed for 1080p and scale with the picture's short side (so a vertical or
  // square video gets the same cursor rings, camera and badge as a wide one).
  const unit = Math.min(W, H) / 1080;
  // The whole picture (background, framed screen, cursor) zooms together, like a camera moving
  // in on the scene: the spot being zoomed to comes to the middle of the screen's place and
  // everything around it grows with it. The camera bubble and the badge stay put on top.
  const sw = frame.screenW || 16;
  const sh = frame.screenH || 9;
  // `rect` is where the kept (cropped) part sits; `full` is where the whole recording would be,
  // so points of the recording (cursor, clicks, blurs) land in the right place.
  const place = screenPlaceAt(edits, frame.t, W, H, frame.fit);
  const { rect, full, crop, zoom, centerX, centerY } = layoutFor(W, H, sw, sh, edits.background.padding, edits.crop, frame.view, place);
  const radius = edits.background.padding > 0 ? edits.background.radius * Math.min(W, H) : 0;
  ctx.save();
  // Side by side: a zoom stays on the screen's side, so the screen never slides under the camera.
  if (zoom !== 1 && (place.area.w < W - 0.5 || place.area.h < H - 0.5)) {
    drawBackground(ctx, W, H, edits.background);
    ctx.beginPath();
    ctx.rect(place.area.x, place.area.y, place.area.w, place.area.h);
    ctx.clip();
  }
  if (zoom !== 1 || centerX !== 0.5 || centerY !== 0.5) {
    ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-(rect.x + centerX * rect.w), -(rect.y + centerY * rect.h));
  }

  // Background: a gradient, a colour, or a picture filling the frame (cropped, never stretched).
  drawBackground(ctx, W, H, edits.background);

  // The screen.
  if (edits.background.shadow && edits.background.padding > 0) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 40 * unit * zoom;
    ctx.shadowOffsetY = 14 * unit * zoom;
    ctx.fillStyle = "#000";
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.clip();
  ctx.fillStyle = "#111";
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  if (frame.screen) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(frame.screen, crop.x * sw, crop.y * sh, crop.w * sw, crop.h * sh, rect.x, rect.y, rect.w, rect.h);
    if (edits.blurs?.length) drawBlurs(ctx, frame.screen, sw, sh, full, edits.blurs, frame.t);
  }
  // Where a point of the recording is in the picture (the zoom is applied on top).
  const toCanvas = (x: number, y: number) => ({ x: full.x + x * full.w, y: full.y + y * full.h });

  // Clicks: a ring that grows and fades (it grows less than the picture does when zoomed).
  if (edits.cursor.show && edits.cursor.clicks) {
    for (const c of input.clicks) {
      if (!Number.isFinite(c.x)) continue;
      const age = frame.t - c.t;
      if (age < 0 || age > 0.45) continue;
      const p = toCanvas(c.x, c.y);
      const k = age / 0.45;
      ctx.beginPath();
      ctx.arc(p.x, p.y, ((10 + 26 * k) * unit) / Math.sqrt(zoom), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`;
      ctx.lineWidth = (3 * unit) / zoom;
      ctx.stroke();
      ctx.fillStyle = `rgba(0,0,0,${0.12 * (1 - k)})`;
      ctx.fill();
    }
  }
  // The cursor: a bigger copy right over the one recorded on the page (same spot, same shape).
  if (edits.cursor.show && input.drawCursor && frame.view.cursorShow > 0) {
    const p = toCanvas(frame.view.cursorX, frame.view.cursorY);
    const shape = SHAPES[frame.view.cursorShape] ?? SHAPES[0];
    // One page pixel in the picture, times the chosen size (the zoom makes it bigger too).
    const scale = Math.max(1.2, edits.cursor.size) * input.unit * full.w;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    ctx.translate(-shape.hot[0], -shape.hot[1]);
    if (edits.cursor.shadow !== false) {
      ctx.shadowColor = "rgba(0,0,0,0.4)";
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (shape.outline) {
      // The text cursor: a dark bar with a light edge, so it shows on any background.
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = shape.width + 1.4;
      ctx.stroke(shapePath(frame.view.cursorShape));
      ctx.shadowColor = "transparent";
    } else {
      ctx.fillStyle = shape.fill;
      ctx.fill(shapePath(frame.view.cursorShape));
      ctx.shadowColor = "transparent";
    }
    ctx.strokeStyle = shape.line;
    ctx.lineWidth = shape.width;
    ctx.stroke(shapePath(frame.view.cursorShape));
    ctx.restore();
  }
  ctx.restore();
  ctx.restore(); // the zoom

  // The camera: where its layout puts it at this moment (moving between layouts as set).
  if (edits.camera.show && frame.camera && frame.cameraW && frame.cameraH) {
    let draws = cameraAt(edits, frame.t, W, H, unit);
    // Zoomed in: the camera gets a bit smaller (toward its corner), so the screen has more room.
    if (edits.camera.shrinkOnZoom !== false && zoom > 1) {
      const full = 1 - 0.3 * Math.min(1, (zoom - 1) / 1.2);
      draws = draws.map((d) => {
        // Full frame and side by side stay as they are; on the way to or from one, the shrink eases in or out.
        const s = 1 - (1 - full) * (1 - (d.stay ?? 0));
        if (s > 0.999) return d;
        const ax = d.x + d.w / 2 < W / 2 ? d.x : d.x + d.w;
        const ay = d.y + d.h / 2 < H / 2 ? d.y : d.y + d.h;
        return { ...d, x: ax + (d.x - ax) * s, y: ay + (d.y - ay) * s, w: d.w * s, h: d.h * s, r: d.r * s };
      });
    }
    for (const d of draws) drawCamera(ctx, d, edits, frame, unit);
  }

  // Texts, over everything but the badge.
  if (edits.texts?.length) drawTexts(ctx, W, H, edits.texts, frame.t);

  // The pet, over everything else (only once lib/studio/pet.ts has been loaded for this account).
  // It looks toward the cursor, and gets 30% smaller (from its middle) while the screen is zoomed in.
  if (edits.pet?.show && petDrawer) {
    const p = toCanvas(frame.view.cursorX, frame.view.cursorY);
    const look = {
      x: (p.x - (rect.x + centerX * rect.w)) * zoom + rect.x + rect.w / 2,
      y: (p.y - (rect.y + centerY * rect.h)) * zoom + rect.y + rect.h / 2,
    };
    const shrink = 1 - 0.3 * Math.min(1, Math.max(0, (zoom - 1) / 0.8));
    petDrawer(ctx, { cx: edits.pet.x * W, cy: edits.pet.y * H, h: edits.pet.size * unit * shrink }, frame.t, look);
  }

  // Free plan: a small Showthrough mark in the very bottom-right corner of the picture, like a
  // channel's mark on TV: the logo and the name in white, with a soft shadow so it reads on
  // any background.
  if (watermark) drawMark(ctx, W, H, unit);
}

function drawMark(ctx: Ctx, W: number, H: number, unit: number) {
  const edge = 10 * unit;
  const logo = 28 * unit;
  const font = 18 * unit;
  const gap = 7 * unit;
  ctx.save();
  ctx.font = `650 ${font}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
  const name = "Showthrough";
  const textW = ctx.measureText(name).width;
  const x = W - edge - textW - gap - logo;
  const y = H - edge - logo;
  ctx.globalAlpha = 0.92;
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 8 * unit;
  ctx.shadowOffsetY = 1 * unit;
  // The logo: an orange rounded square with a white dot in a soft ring.
  ctx.fillStyle = "#F35733";
  roundRect(ctx, x, y, logo, logo, logo * 0.25);
  ctx.fill();
  ctx.shadowColor = "transparent";
  // A thin white edge, so it stands out on an orange or busy background too.
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.6 * unit;
  roundRect(ctx, x, y, logo, logo, logo * 0.25);
  ctx.stroke();
  const cx = x + logo / 2;
  const cy = y + logo / 2;
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.arc(cx, cy, logo * 0.305, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(cx, cy, logo * 0.235, 0, Math.PI * 2);
  ctx.fill();
  // The name, beside it.
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 6 * unit;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(name, x + logo + gap, cy + font * 0.04);
  ctx.restore();
}

// ---- The camera -------------------------------------------------------------------------------

/** `stay`: 1 for side by side and full frame, which don't shrink on zoom or take a glass rim; in between while moving to or from one. */
type CamBox = { x: number; y: number; w: number; h: number; r: number; alpha: number; corner: string | null; fixed?: boolean; stay?: number };

const EASE: Record<Exclude<CameraTransition, "fade" | "cut">, (k: number) => number> = {
  smooth: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  ease: (k) => 1 - Math.pow(1 - k, 3),
  quart: (k) => (k < 0.5 ? 8 * k * k * k * k : 1 - Math.pow(-2 * k + 2, 4) / 2),
  spring: (k) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
  },
};

/** The camera's box for a layout. */
function layoutBox(layout: CameraLayout, edits: Edits, W: number, H: number, unit: number): CamBox {
  const short = Math.min(W, H);
  if (layout === "full") return { x: 0, y: 0, w: W, h: H, r: 0, alpha: 1, corner: null, stay: 1 };
  if (isSplit(layout)) return { ...splitBoxes(layout, edits, W, H).cam, alpha: 1, corner: null, fixed: true, stay: 1 };
  const large = layout.endsWith("-lg");
  const corner = (layout === "hidden" ? (edits.camera.corner ?? "bl") : layout.slice(0, 2)) as "bl" | "br" | "tl" | "tr";
  const size = Math.min(short * 0.62, edits.camera.size * short * (large ? 1.9 : 1));
  // Circle and smooth are square; the others are 4:3.
  const w = edits.camera.shape === "circle" || edits.camera.shape === "squircle" ? size : size * (4 / 3);
  const h = size;
  const margin = Math.max(24 * unit, edits.background.padding * short * 0.5);
  const x = corner.endsWith("l") ? margin : W - margin - w;
  const y = corner.startsWith("t") ? margin : H - margin - h;
  const r = edits.camera.shape === "circle" ? size / 2 : edits.camera.shape === "rounded" ? size * 0.12 : edits.camera.shape === "squircle" ? size * 0.24 : 4 * unit;
  if (layout === "hidden") {
    // Shrinks into its corner as it goes.
    const k = 0.6;
    return { x: x + (w * (1 - k)) / 2, y: y + (h * (1 - k)) / 2, w: w * k, h: h * k, r: r * k, alpha: 0, corner: null };
  }
  return { x, y, w, h, r, alpha: 1, corner };
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** What to draw for the camera at `t`: one box, or two while one fades into the other. */
export function cameraAt(edits: Edits, t: number, W: number, H: number, unit: number): CamBox[] {
  const changes = [...(edits.camera.changes ?? [])].sort((a, b) => a.t - b.t);
  let from: CameraLayout = baseLayout(edits.camera);
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    if (t < c.t) break;
    const k = c.transition === "cut" || c.duration <= 0 ? 1 : Math.min(1, (t - c.t) / c.duration);
    const next = changes[i + 1];
    if (k >= 1 || (next && t >= next.t)) {
      from = c.layout;
      continue;
    }
    const a = layoutBox(from, edits, W, H, unit);
    const b = layoutBox(c.layout, edits, W, H, unit);
    if (c.transition === "fade") {
      return [
        { ...a, alpha: a.alpha * (1 - k) },
        { ...b, alpha: b.alpha * k },
      ].filter((d) => d.alpha > 0.001);
    }
    const e = EASE[c.transition as keyof typeof EASE](k);
    const box = {
      x: mix(a.x, b.x, e),
      y: mix(a.y, b.y, e),
      w: Math.max(1, mix(a.w, b.w, e)),
      h: Math.max(1, mix(a.h, b.h, e)),
      r: Math.max(0, mix(a.r, b.r, e)),
      alpha: Math.min(1, Math.max(0, mix(a.alpha, b.alpha, Math.min(1, e)))),
      corner: k < 0.5 ? a.corner : b.corner,
      fixed: a.fixed && b.fixed,
      stay: mix(a.stay ?? 0, b.stay ?? 0, Math.min(1, Math.max(0, e))),
    };
    return box.alpha > 0.001 ? [box] : [];
  }
  const box = layoutBox(from, edits, W, H, unit);
  return box.alpha > 0.001 ? [box] : [];
}

/** A rounded box whose corners ease into the sides (the "squircle" look) when `smooth`. */
function cameraPath(ctx: Ctx, d: CamBox, smooth: boolean) {
  ctx.beginPath();
  const { x, y, w, h } = d;
  const r = Math.min(d.r, w / 2, h / 2);
  if (!smooth || r <= 0) {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  // Each corner starts further along the side and bends gradually (continuous curvature).
  const p = Math.min(r * 1.6, w / 2, h / 2);
  const c = p * 0.45;
  ctx.moveTo(x + p, y);
  ctx.lineTo(x + w - p, y);
  ctx.bezierCurveTo(x + w - c, y, x + w, y + c, x + w, y + p);
  ctx.lineTo(x + w, y + h - p);
  ctx.bezierCurveTo(x + w, y + h - c, x + w - c, y + h, x + w - p, y + h);
  ctx.lineTo(x + p, y + h);
  ctx.bezierCurveTo(x + c, y + h, x, y + h - c, x, y + h - p);
  ctx.lineTo(x, y + p);
  ctx.bezierCurveTo(x, y + c, x + c, y, x + p, y);
  ctx.closePath();
}

let glassScratch: OffscreenCanvas | HTMLCanvasElement | null = null;

/** A copy of what's already drawn under the box (plus `pad` around it), to blur for the glass rim. */
function snapshot(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const cw = Math.max(1, Math.ceil(w));
  const ch = Math.max(1, Math.ceil(h));
  if (!glassScratch || glassScratch.width < cw || glassScratch.height < ch) {
    glassScratch = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(cw, ch) : Object.assign(document.createElement("canvas"), { width: cw, height: ch });
  }
  const g = glassScratch.getContext("2d") as Ctx | null;
  if (!g) return null;
  g.clearRect(0, 0, glassScratch.width, glassScratch.height);
  g.drawImage(ctx.canvas, x, y, w, h, 0, 0, w, h);
  return glassScratch;
}

/** The frosted rim: the blurred picture behind, a white wash, and light catching the top edge. */
type Behind = { image: OffscreenCanvas | HTMLCanvasElement; x: number; y: number; w: number; h: number; blur: number } | null;

/** Grabs what's under the box (before the shadow is drawn there) for the glass to blur. */
function grabBehind(ctx: Ctx, d: CamBox, unit: number): Behind {
  const blur = Math.max(6, 18 * unit);
  const pad = blur * 2;
  const x = Math.max(0, Math.floor(d.x - pad));
  const y = Math.max(0, Math.floor(d.y - pad));
  const w = Math.min(ctx.canvas.width, Math.ceil(d.x + d.w + pad)) - x;
  const h = Math.min(ctx.canvas.height, Math.ceil(d.y + d.h + pad)) - y;
  const image = w > 0 && h > 0 ? snapshot(ctx, x, y, w, h) : null;
  return image ? { image, x, y, w, h, blur } : null;
}

function drawGlassRim(ctx: Ctx, d: CamBox, smooth: boolean, unit: number, behind: Behind) {
  ctx.save();
  cameraPath(ctx, d, smooth);
  ctx.clip();
  if (behind) {
    ctx.filter = `blur(${behind.blur}px) saturate(1.4)`;
    ctx.drawImage(behind.image, 0, 0, behind.w, behind.h, behind.x, behind.y, behind.w, behind.h);
    ctx.filter = "none";
  }
  ctx.fillStyle = "rgba(255,255,255,0.26)";
  ctx.fillRect(d.x, d.y, d.w, d.h);
  const shine = ctx.createLinearGradient(0, d.y, 0, d.y + d.h);
  shine.addColorStop(0, "rgba(255,255,255,0.34)");
  shine.addColorStop(0.45, "rgba(255,255,255,0.04)");
  shine.addColorStop(1, "rgba(255,255,255,0.12)");
  ctx.fillStyle = shine;
  ctx.fillRect(d.x, d.y, d.w, d.h);
  ctx.restore();
  // A thin bright edge on the outside.
  cameraPath(ctx, d, smooth);
  ctx.lineWidth = Math.max(1, 1.5 * unit);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.stroke();
}

function drawCamera(ctx: Ctx, d: CamBox, edits: Edits, frame: Frame, unit: number) {
  const smooth = edits.camera.shape === "squircle";
  const shadow = edits.camera.shadow ?? "soft";
  // The glass rim thins away as the camera moves to side by side or full frame (no pop at the end).
  const glassK = edits.camera.glass ? 1 - (d.stay ?? 0) : 0;
  const glass = glassK > 0.01;
  ctx.save();
  ctx.globalAlpha = d.alpha;
  const behind = glass ? grabBehind(ctx, d, unit) : null;
  if (shadow !== "none") {
    ctx.save();
    ctx.shadowColor = shadow === "deep" ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.3)";
    ctx.shadowBlur = (shadow === "deep" ? 64 : 24) * unit;
    ctx.shadowOffsetY = (shadow === "deep" ? 26 : 8) * unit;
    ctx.fillStyle = "#000";
    cameraPath(ctx, d, smooth);
    ctx.fill();
    ctx.restore();
  }
  // With glass, the rim takes the outside of the box and the camera sits inside it.
  let cam = d;
  if (glass) {
    drawGlassRim(ctx, d, smooth, unit, behind);
    const rim = Math.max(3 * unit, Math.min(d.w, d.h) * 0.05) * glassK;
    cam = { ...d, x: d.x + rim, y: d.y + rim, w: d.w - rim * 2, h: d.h - rim * 2, r: Math.max(0, d.r - rim) };
  }
  ctx.save();
  cameraPath(ctx, cam, smooth);
  ctx.clip();
  // Filled (cropped from the middle) and mirrored, like the camera preview while recording.
  const scale = Math.max(cam.w / frame.cameraW, cam.h / frame.cameraH);
  const dw = frame.cameraW * scale;
  const dh = frame.cameraH * scale;
  ctx.translate(cam.x + cam.w, cam.y);
  ctx.scale(-1, 1);
  ctx.drawImage(frame.camera!, (cam.w - dw) / 2, (cam.h - dh) / 2, dw, dh);
  ctx.restore();
  if (glass) {
    // A soft dark line where glass meets the picture, so the camera looks set into it.
    cameraPath(ctx, cam, smooth);
    ctx.lineWidth = Math.max(1, unit);
    ctx.strokeStyle = "rgba(0,0,0,0.14)";
    ctx.stroke();
  }
  const border = edits.camera.border;
  if (!glass && border?.on && border.width > 0) {
    cameraPath(ctx, d, smooth);
    ctx.lineWidth = border.width * unit;
    ctx.strokeStyle = border.color || "#ffffff";
    ctx.stroke();
  }
  ctx.restore();
}

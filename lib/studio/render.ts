// Draws one moment of a Studio video: the background, the screen (zoomed, with rounded corners
// and a shadow), the smooth cursor, the camera and, on the free plan, "Created using Showthrough".
// The same drawing is used for the editor's preview and for the exported video.

import type { Edits, Input } from "@/lib/studio/project";
import { backgroundBitmap } from "@/lib/studio/backgrounds";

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
  view: { cursorX: number; cursorY: number; cursorShow: number; cursorShape: number; zoom: number; centerX: number; centerY: number };
};

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Where the screen sits on the canvas. */
export function screenRect(W: number, H: number, sw: number, sh: number, padding: number) {
  const pad = padding * Math.min(W, H);
  const aw = W - pad * 2;
  const ah = H - pad * 2;
  const scale = Math.min(aw / sw, ah / sh);
  const w = sw * scale;
  const h = sh * scale;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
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

export function drawFrame(ctx: Ctx, W: number, H: number, edits: Edits, input: Input, frame: Frame, watermark: boolean) {
  // Sizes are designed for 1080p and scale with the picture's short side (so a vertical or
  // square video gets the same cursor rings, camera and badge as a wide one).
  const unit = Math.min(W, H) / 1080;
  // Background: a gradient, a colour, or a picture filling the frame (cropped, never stretched).
  drawBackground(ctx, W, H, edits.background);

  // The screen.
  const sw = frame.screenW || 16;
  const sh = frame.screenH || 9;
  const rect = screenRect(W, H, sw, sh, edits.background.padding);
  const radius = edits.background.padding > 0 ? edits.background.radius * Math.min(W, H) : 0;
  if (edits.background.shadow && edits.background.padding > 0) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 40 * unit;
    ctx.shadowOffsetY = 14 * unit;
    ctx.fillStyle = "#000";
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
    ctx.fill();
    ctx.restore();
  }
  const { zoom, centerX, centerY } = frame.view;
  const vw = 1 / zoom;
  const left = centerX - vw / 2;
  const top = centerY - vw / 2;
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.clip();
  ctx.fillStyle = "#111";
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  if (frame.screen) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(frame.screen, left * sw, top * sh, vw * sw, vw * sh, rect.x, rect.y, rect.w, rect.h);
  }
  // Where a point of the recording is on the canvas now (zoom included).
  const toCanvas = (x: number, y: number) => ({ x: rect.x + ((x - left) / vw) * rect.w, y: rect.y + ((y - top) / vw) * rect.h });

  // Clicks: a ring that grows and fades.
  if (edits.cursor.show && edits.cursor.clicks) {
    for (const c of input.clicks) {
      if (!Number.isFinite(c.x)) continue;
      const age = frame.t - c.t;
      if (age < 0 || age > 0.45) continue;
      const p = toCanvas(c.x, c.y);
      const k = age / 0.45;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (10 + 26 * k) * unit * Math.sqrt(zoom), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`;
      ctx.lineWidth = 3 * unit;
      ctx.stroke();
      ctx.fillStyle = `rgba(0,0,0,${0.12 * (1 - k)})`;
      ctx.fill();
    }
  }
  // The cursor: a bigger copy right over the one recorded on the page (same spot, same shape).
  if (edits.cursor.show && input.drawCursor && frame.view.cursorShow > 0) {
    const p = toCanvas(frame.view.cursorX, frame.view.cursorY);
    const shape = SHAPES[frame.view.cursorShape] ?? SHAPES[0];
    // One page pixel on the canvas now (zoom included), times the chosen size.
    const scale = Math.max(1.2, edits.cursor.size) * input.unit * rect.w * zoom;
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

  // The camera.
  if (edits.camera.show && frame.camera && frame.cameraW && frame.cameraH) {
    const size = edits.camera.size * Math.min(W, H);
    const cw = edits.camera.shape === "circle" ? size : size * (16 / 9) * 0.75;
    const ch = size;
    const margin = Math.max(24 * unit, edits.background.padding * Math.min(W, H) * 0.5);
    const x = edits.camera.corner.endsWith("l") ? margin : W - margin - cw;
    const y = edits.camera.corner.startsWith("t") ? margin : H - margin - ch;
    const r = edits.camera.shape === "circle" ? size / 2 : edits.camera.shape === "rounded" ? size * 0.12 : 4 * unit;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 24 * unit;
    ctx.shadowOffsetY = 8 * unit;
    ctx.fillStyle = "#000";
    roundRect(ctx, x, y, cw, ch, r);
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, cw, ch, r);
    ctx.clip();
    // Filled (cropped from the middle) and mirrored, like the camera preview while recording.
    const scale = Math.max(cw / frame.cameraW, ch / frame.cameraH);
    const dw = frame.cameraW * scale;
    const dh = frame.cameraH * scale;
    ctx.translate(x + cw, y);
    ctx.scale(-1, 1);
    ctx.drawImage(frame.camera, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, cw, ch, r);
    ctx.lineWidth = 3 * unit;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.stroke();
    ctx.restore();
  }

  // Free plan: who made it, small, in the bottom corner of the recording itself (not on the
  // padding, which could simply be cropped off). Bottom left when the camera is bottom right.
  if (watermark) {
    const font = 16 * unit;
    const margin = 12 * unit;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
    ctx.clip();
    ctx.font = `600 ${font}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textBaseline = "bottom";
    const text = "Created using Showthrough";
    const width = ctx.measureText(text).width;
    const padX = 10 * unit;
    const padY = 6 * unit;
    const pillW = width + padX * 2;
    const pillH = font + padY * 2;
    const left = edits.camera.show && frame.camera && edits.camera.corner === "br";
    const x = left ? rect.x + margin : rect.x + rect.w - margin - pillW;
    const y = rect.y + rect.h - margin - pillH;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    roundRect(ctx, x, y, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";
    ctx.fillText(text, x + padX, y + pillH - padY + font * 0.08);
    ctx.restore();
  }
}

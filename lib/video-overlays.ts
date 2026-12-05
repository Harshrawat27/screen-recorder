// Hide (blur) boxes and annotations (arrows, boxes, highlights, text) on a video, each shown for
// part of the timeline. Positions are fractions of the picture (0…1), so the same overlay fits the
// editor's preview and the full-size frames drawn when saving (lib/edit-video.ts).

export type OverlayColor = string;

type Timed = { id: number; start: number; end: number };
export type Rect = { x: number; y: number; w: number; h: number };

export type Overlay = Timed &
  (
    | { type: "blur"; rect: Rect }
    | { type: "box"; rect: Rect; color: OverlayColor }
    | { type: "highlight"; rect: Rect }
    | { type: "arrow"; x1: number; y1: number; x2: number; y2: number; color: OverlayColor }
    | { type: "text"; x: number; y: number; text: string; color: OverlayColor; size: number }
  );

export type OverlayType = Overlay["type"];

export const OVERLAY_COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#111111", "#ffffff"];
export const HIGHLIGHT = "rgba(250, 204, 21, 0.38)";

const FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif`;

/** Line width for a picture `h` pixels tall. */
const line = (h: number) => Math.max(2, h * 0.006);

/** A rectangle in pixels, from fractions; always with positive width and height. */
export function pixels(r: Rect, w: number, h: number) {
  const x = Math.min(r.x, r.x + r.w) * w;
  const y = Math.min(r.y, r.y + r.h) * h;
  return { x, y, w: Math.abs(r.w) * w, h: Math.abs(r.h) * h };
}

/**
 * Draws one overlay on a `w` × `h` picture. Blur needs the picture underneath (`source`, the same
 * size), which it pixelates; without one (the editor's preview, which blurs with CSS) it's skipped.
 */
export function drawOverlay(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, o: Overlay, w: number, h: number, source?: CanvasImageSource) {
  ctx.save();
  if (o.type === "blur") {
    if (source) {
      const r = pixels(o.rect, w, h);
      const x = Math.max(0, Math.floor(r.x));
      const y = Math.max(0, Math.floor(r.y));
      const rw = Math.min(w - x, Math.ceil(r.w));
      const rh = Math.min(h - y, Math.ceil(r.h));
      if (rw >= 1 && rh >= 1) {
        const block = Math.max(8, Math.round(h / 60));
        const small = new OffscreenCanvas(Math.max(1, Math.ceil(rw / block)), Math.max(1, Math.ceil(rh / block)));
        const g = small.getContext("2d")!;
        g.drawImage(source, x, y, rw, rh, 0, 0, small.width, small.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, small.width, small.height, x, y, rw, rh);
      }
    }
  } else if (o.type === "box") {
    const r = pixels(o.rect, w, h);
    ctx.strokeStyle = o.color;
    ctx.lineWidth = line(h);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, Math.min(line(h) * 1.5, r.w / 2, r.h / 2));
    ctx.stroke();
  } else if (o.type === "highlight") {
    const r = pixels(o.rect, w, h);
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = HIGHLIGHT;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  } else if (o.type === "arrow") {
    const lw = line(h);
    const [x1, y1, x2, y2] = [o.x1 * w, o.y1 * h, o.x2 * w, o.y2 * h];
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const length = Math.hypot(x2 - x1, y2 - y1);
    const head = Math.min(lw * 4.5, length * 0.6);
    ctx.strokeStyle = ctx.fillStyle = o.color;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(angle) * head * 0.6, y2 - Math.sin(angle) * head * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 7), y2 - head * Math.sin(angle - Math.PI / 7));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 7), y2 - head * Math.sin(angle + Math.PI / 7));
    ctx.closePath();
    ctx.fill();
  } else if (o.type === "text") {
    const size = o.size * h;
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";
    const light = o.color.toLowerCase() === "#ffffff" || o.color === "#f59e0b";
    ctx.strokeStyle = light ? "rgba(0,0,0,.6)" : "rgba(255,255,255,.92)";
    ctx.lineWidth = size / 6;
    ctx.fillStyle = o.color;
    o.text.split("\n").forEach((row, i) => {
      ctx.strokeText(row, o.x * w, o.y * h + i * size * 1.2);
      ctx.fillText(row, o.x * w, o.y * h + i * size * 1.2);
    });
  }
  ctx.restore();
}

/** Overlays showing at `t` seconds; blurs first, so a note drawn over a blur stays sharp. */
export function activeAt(overlays: Overlay[], t: number) {
  const on = overlays.filter((o) => t >= o.start && t < o.end);
  return [...on.filter((o) => o.type === "blur"), ...on.filter((o) => o.type !== "blur")];
}

/** The area an overlay covers, as fractions, for picking it with the mouse and for its handles. */
export function boundsOf(o: Overlay, measure?: (text: string, size: number) => number): Rect {
  if (o.type === "arrow") return { x: Math.min(o.x1, o.x2), y: Math.min(o.y1, o.y2), w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
  if (o.type === "text") {
    const rows = o.text.split("\n");
    const width = measure ? Math.max(...rows.map((r) => measure(r, o.size))) : o.size * 0.6 * Math.max(...rows.map((r) => r.length));
    return { x: o.x, y: o.y, w: width, h: o.size * 1.2 * rows.length };
  }
  const r = o.rect;
  return { x: Math.min(r.x, r.x + r.w), y: Math.min(r.y, r.y + r.h), w: Math.abs(r.w), h: Math.abs(r.h) };
}

/** Whether the point (fractions) is on the overlay, with `slack` (fractions) of room. */
export function hits(o: Overlay, px: number, py: number, slack: number, measure?: (text: string, size: number) => number) {
  if (o.type === "arrow") {
    const dx = o.x2 - o.x1;
    const dy = o.y2 - o.y1;
    const len = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - o.x1) * dx + (py - o.y1) * dy) / len));
    return Math.hypot(px - (o.x1 + t * dx), py - (o.y1 + t * dy)) <= slack * 1.5;
  }
  const b = boundsOf(o, measure);
  return px >= b.x - slack && px <= b.x + b.w + slack && py >= b.y - slack && py <= b.y + b.h + slack;
}

/** The same overlay moved by (dx, dy) fractions. */
export function moved(o: Overlay, dx: number, dy: number): Overlay {
  if (o.type === "arrow") return { ...o, x1: o.x1 + dx, y1: o.y1 + dy, x2: o.x2 + dx, y2: o.y2 + dy };
  if (o.type === "text") return { ...o, x: o.x + dx, y: o.y + dy };
  return { ...o, rect: { ...o.rect, x: o.rect.x + dx, y: o.rect.y + dy } };
}

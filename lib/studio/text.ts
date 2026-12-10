// Text on a Studio video: the fonts on offer, loading them, and drawing each text with its
// animation in and out. The same drawing is used for the editor's preview and the export.

import type { TextAnim, TextLayer } from "@/lib/studio/project";

/** Fonts from Google Fonts (loaded when first used), plus the system font. */
export const TEXT_FONTS: { name: string; css: string; google?: string; weights: number[] }[] = [
  { name: "Inter", css: '"Inter", sans-serif', google: "Inter:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { name: "Poppins", css: '"Poppins", sans-serif', google: "Poppins:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { name: "Montserrat", css: '"Montserrat", sans-serif', google: "Montserrat:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { name: "DM Sans", css: '"DM Sans", sans-serif', google: "DM+Sans:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { name: "Space Grotesk", css: '"Space Grotesk", sans-serif', google: "Space+Grotesk:wght@400;500;600;700", weights: [400, 500, 600, 700] },
  { name: "Bebas Neue", css: '"Bebas Neue", sans-serif', google: "Bebas+Neue", weights: [400] },
  { name: "Playfair Display", css: '"Playfair Display", serif', google: "Playfair+Display:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { name: "Lora", css: '"Lora", serif', google: "Lora:wght@400;500;600;700", weights: [400, 500, 600, 700] },
  { name: "DM Serif Display", css: '"DM Serif Display", serif', google: "DM+Serif+Display", weights: [400] },
  { name: "Caveat", css: '"Caveat", cursive', google: "Caveat:wght@400;500;600;700", weights: [400, 500, 600, 700] },
  { name: "JetBrains Mono", css: '"JetBrains Mono", monospace', google: "JetBrains+Mono:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { name: "System", css: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif', weights: [400, 500, 600, 700, 800] },
];

export const fontOf = (name: string) => TEXT_FONTS.find((f) => f.name === name) ?? TEXT_FONTS[0];

const sheets = new Map<string, Promise<void>>();

/** Makes sure every font the texts use is loaded (before drawing a preview or exporting). */
export async function loadTextFonts(texts: TextLayer[] | undefined) {
  if (typeof document === "undefined" || !texts?.length) return;
  const wanted = new Map<string, Set<number>>();
  for (const l of texts) {
    if (!wanted.has(l.font)) wanted.set(l.font, new Set());
    wanted.get(l.font)!.add(l.weight);
  }
  await Promise.all(
    [...wanted].map(async ([name, weights]) => {
      const f = fontOf(name);
      if (!f.google) return;
      if (!sheets.has(name)) {
        sheets.set(
          name,
          new Promise<void>((resolve) => {
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = `https://fonts.googleapis.com/css2?family=${f.google}&display=swap`;
            link.onload = () => resolve();
            link.onerror = () => resolve(); // fall back to the next font in the stack
            document.head.appendChild(link);
          }),
        );
      }
      await sheets.get(name);
      await Promise.all([...weights].map((w) => document.fonts.load(`${w} 48px "${f.name}"`).catch(() => [])));
    }),
  );
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
const backOut = (k: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};

function layout(ctx: Ctx, W: number, H: number, l: TextLayer) {
  const px = Math.max(4, l.size * H);
  ctx.font = `${l.italic ? "italic " : ""}${l.weight} ${px}px ${fontOf(l.font).css}`;
  const lines = (l.text || " ").split("\n");
  const widths = lines.map((s) => ctx.measureText(s).width);
  const lineH = px * 1.18;
  const bg = l.background?.on;
  const padX = bg ? px * 0.45 : 0;
  const padY = bg ? px * 0.25 : 0;
  const w = Math.max(...widths) + padX * 2;
  const h = lineH * lines.length + padY * 2;
  return { px, lines, widths, lineH, padX, padY, w, h, cx: l.x * W, cy: l.y * H };
}

/** Where a text sits on the canvas (for picking and dragging it in the editor). */
export function textBox(ctx: Ctx, W: number, H: number, l: TextLayer) {
  ctx.save();
  const b = layout(ctx, W, H, l);
  ctx.restore();
  return { x: b.cx - b.w / 2, y: b.cy - b.h / 2, w: b.w, h: b.h };
}

/** The texts showing at `t` (seconds of the recording), each part-way through its animation. */
export function drawTexts(ctx: Ctx, W: number, H: number, texts: TextLayer[], t: number) {
  for (const l of texts) {
    if (t < l.start || t > l.end || !l.text.trim()) continue;
    const d = Math.min(l.animDuration, (l.end - l.start) / 2);
    const kIn = l.in === "none" || d <= 0 ? 1 : clamp01((t - l.start) / d);
    const kOut = l.out === "none" || d <= 0 ? 1 : clamp01((l.end - t) / d);
    let anim: TextAnim = "none";
    let k = 1;
    if (kIn < 1) {
      anim = l.in;
      k = kIn;
    } else if (kOut < 1) {
      anim = l.out;
      k = kOut;
    }
    drawOne(ctx, W, H, l, anim, k);
  }
}

function drawOne(ctx: Ctx, W: number, H: number, l: TextLayer, anim: TextAnim, k: number) {
  ctx.save();
  const b = layout(ctx, W, H, l);
  const e = easeOut(k);
  let dx = 0;
  let dy = 0;
  let scale = 1;
  let alpha = 1;
  let chars = Infinity;
  if (anim === "type") chars = Math.round(k * l.text.replace(/\n/g, "").length);
  else if (anim !== "none") alpha = anim === "pop" ? clamp01(k * 3) : e;
  if (anim === "left") dx = -(1 - e) * W * 0.12;
  if (anim === "right") dx = (1 - e) * W * 0.12;
  if (anim === "top") dy = -(1 - e) * H * 0.1;
  if (anim === "bottom") dy = (1 - e) * H * 0.1;
  if (anim === "pop") scale = 0.4 + 0.6 * backOut(k);
  if (anim === "blur" && k < 1) ctx.filter = `blur(${((1 - e) * b.px * 0.35).toFixed(2)}px)`;

  ctx.globalAlpha *= alpha;
  ctx.translate(b.cx + dx, b.cy + dy);
  ctx.scale(scale, scale);

  const shadow = () => {
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = b.px * 0.3;
    ctx.shadowOffsetY = b.px * 0.06;
  };
  if (l.background?.on) {
    ctx.save();
    if (l.shadow) shadow();
    ctx.fillStyle = l.background.color;
    ctx.beginPath();
    ctx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, Math.min(b.h / 2, b.px * 0.35));
    ctx.fill();
    ctx.restore();
  } else if (l.shadow) shadow();

  ctx.fillStyle = l.color;
  ctx.textBaseline = "middle";
  ctx.textAlign = l.align;
  const inner = b.w - b.padX * 2;
  const x = l.align === "left" ? -inner / 2 : l.align === "right" ? inner / 2 : 0;
  let left = chars;
  b.lines.forEach((line, i) => {
    if (left <= 0) return;
    const shown = left >= line.length ? line : line.slice(0, left);
    left -= line.length;
    const y = -b.h / 2 + b.padY + b.lineH * (i + 0.5) + b.px * 0.04;
    ctx.fillText(shown, x, y);
  });
  ctx.restore();
}

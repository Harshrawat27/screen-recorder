// Lines the noted mouse positions up with the cursor in the recorded picture.
//
// The extension notes where the mouse is in page pixels and works out where that is in the
// picture from the window's size and place. For a window or a whole screen that can be off by a
// few pixels (a menu bar, a display that isn't the main one, borders), and the editor's bigger
// cursor would then sit next to the recorded one instead of on it. The recorded cursor is ours
// (overlay.js draws it), so its shape is known: this looks for it in a few still moments of the
// recording, near where it should be, and returns how far off the notes are.

import type { Input, StudioRecording } from "@/lib/studio/project";

// The cursors the extension draws on the page, at their page size (see overlay.js).
const SHAPES: Record<string, { d: string; hot: [number, number]; fill: string; line: string; width: number; size: [number, number] }> = {
  a: { d: "M1 1 L1 17.5 L5 13.8 L8 20 L11 18.6 L8.1 12.4 L13.5 12.4 Z", hot: [1, 1], fill: "#111", line: "#fff", width: 1.3, size: [15, 21] },
  h: {
    d: "M6 1.5c-.8 0-1.5.7-1.5 1.5v7.3L3.3 9.2c-.6-.6-1.6-.6-2.1 0-.5.5-.5 1.3-.1 1.9l3.6 5c.9 1.2 2.3 1.9 3.8 1.9h2.6c2.4 0 4.4-2 4.4-4.4V9.3c0-.8-.7-1.5-1.5-1.5s-1.3.6-1.3.6V8c0-.8-.7-1.5-1.5-1.5-.6 0-1.2.4-1.4.9-.2-.6-.8-1-1.4-1-.8 0-1.5.7-1.5 1.5V3c0-.8-.7-1.5-1.5-1.5Z",
    hot: [6, 1.5],
    fill: "#fff",
    line: "#111",
    width: 1.2,
    size: [17, 19],
  },
};

const SEARCH = 48; // page pixels around where the cursor should be
const SAMPLES = 14;

type Template = { w: number; h: number; hx: number; hy: number; luma: Float32Array; mask: Uint8Array; count: number };

function template(shape: string, unitPx: number): Template {
  const s = SHAPES[shape] ?? SHAPES.a;
  const pad = 2;
  const w = Math.ceil(s.size[0] * unitPx) + pad * 2;
  const h = Math.ceil(s.size[1] * unitPx) + pad * 2;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  ctx.translate(pad, pad);
  ctx.scale(unitPx, unitPx);
  const path = new Path2D(s.d);
  ctx.fillStyle = s.fill;
  ctx.fill(path);
  ctx.strokeStyle = s.line;
  ctx.lineWidth = s.width;
  ctx.lineJoin = "round";
  ctx.stroke(path);
  const data = ctx.getImageData(0, 0, w, h).data;
  const luma = new Float32Array(w * h);
  const mask = new Uint8Array(w * h);
  let count = 0;
  for (let i = 0; i < w * h; i++) {
    luma[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    if (data[i * 4 + 3] > 230) {
      mask[i] = 1;
      count++;
    }
  }
  return { w, h, hx: pad + s.hot[0] * unitPx, hy: pad + s.hot[1] * unitPx, luma, mask, count };
}

/** Moments when the cursor stood still for a bit (so it's sharp in the picture), spread out. */
function stillMoments(input: Input) {
  const moves = input.moves.filter((m) => m.s === "a" || m.s === "h");
  const still: { t: number; x: number; y: number; s: string }[] = [];
  for (let i = 0; i < moves.length; i++) {
    const next = input.moves.find((m) => m.t > moves[i].t);
    const gap = (next?.t ?? moves[i].t + 1) - moves[i].t;
    if (gap >= 0.2) still.push({ t: moves[i].t + Math.min(0.1, gap / 2), x: moves[i].x, y: moves[i].y, s: moves[i].s! });
  }
  if (still.length <= SAMPLES) return still;
  const step = still.length / SAMPLES;
  return Array.from({ length: SAMPLES }, (_, i) => still[Math.floor(i * step)]);
}

/**
 * How far (as a share of the picture's width and height) the cursor in the picture is from where
 * the notes put it; null when it can't be told.
 */
export async function findCursorOffset(recording: StudioRecording, input: Input, signal?: AbortSignal): Promise<{ x: number; y: number } | null> {
  if (!input.unit) return null;
  const moments = stillMoments(input);
  if (moments.length < 3) return null;
  const mb = await import("mediabunny");
  const source = new mb.Input({ source: new mb.BlobSource(recording.files.screen), formats: mb.ALL_FORMATS });
  try {
    const track = await source.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return null;
    const W = track.displayWidth;
    const H = track.displayHeight;
    const unitPx = input.unit * W;
    const first = await track.getFirstTimestamp();
    const sink = new mb.VideoSampleSink(track);
    const templates: Record<string, Template> = {};
    const R = Math.round(SEARCH * unitPx);
    const found: { dx: number; dy: number; score: number }[] = [];
    for (const m of moments) {
      if (signal?.aborted) return null;
      const sample = await sink.getSample(m.t + first);
      if (!sample) continue;
      const tpl = (templates[m.s] ??= template(m.s, unitPx));
      // The part of the picture to search: around where the cursor's tip should be.
      const px = m.x * W;
      const py = m.y * H;
      const x0 = Math.max(0, Math.round(px - tpl.hx - R));
      const y0 = Math.max(0, Math.round(py - tpl.hy - R));
      const x1 = Math.min(W, Math.round(px - tpl.hx + R + tpl.w));
      const y1 = Math.min(H, Math.round(py - tpl.hy + R + tpl.h));
      const rw = x1 - x0;
      const rh = y1 - y0;
      if (rw < tpl.w || rh < tpl.h) {
        sample.close();
        continue;
      }
      const canvas = new OffscreenCanvas(rw, rh);
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(sample.toCanvasImageSource(), x0, y0, rw, rh, 0, 0, rw, rh);
      sample.close();
      const img = ctx.getImageData(0, 0, rw, rh).data;
      const luma = new Float32Array(rw * rh);
      for (let i = 0; i < rw * rh; i++) luma[i] = 0.299 * img[i * 4] + 0.587 * img[i * 4 + 1] + 0.114 * img[i * 4 + 2];
      const cost = (ox: number, oy: number, every: number) => {
        let sum = 0;
        let n = 0;
        for (let y = 0; y < tpl.h; y += every) {
          const row = (oy + y) * rw + ox;
          const trow = y * tpl.w;
          for (let x = 0; x < tpl.w; x += every) {
            if (!tpl.mask[trow + x]) continue;
            sum += Math.abs(luma[row + x] - tpl.luma[trow + x]);
            n++;
          }
        }
        return n ? sum / n : Infinity;
      };
      // Coarse, then fine around the best.
      const step = Math.max(1, Math.round(unitPx));
      let best = { ox: 0, oy: 0, c: Infinity };
      for (let oy = 0; oy + tpl.h <= rh; oy += step)
        for (let ox = 0; ox + tpl.w <= rw; ox += step) {
          const c = cost(ox, oy, 2);
          if (c < best.c) best = { ox, oy, c };
        }
      const coarse = best;
      best = { ...coarse, c: Infinity };
      for (let oy = Math.max(0, coarse.oy - step); oy <= Math.min(rh - tpl.h, coarse.oy + step); oy++)
        for (let ox = Math.max(0, coarse.ox - step); ox <= Math.min(rw - tpl.w, coarse.ox + step); ox++) {
          const c = cost(ox, oy, 1);
          if (c < best.c) best = { ox, oy, c };
        }
      // A clear match only: the cursor is dark with a light edge, so a good fit differs little.
      if (best.c < 45) found.push({ dx: x0 + best.ox + tpl.hx - px, dy: y0 + best.oy + tpl.hy - py, score: best.c });
    }
    if (found.length < 3) return null;
    const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
    const dx = median(found.map((f) => f.dx));
    const dy = median(found.map((f) => f.dy));
    // Most of the moments must agree, or it's a guess.
    const agree = found.filter((f) => Math.abs(f.dx - dx) <= 2 * unitPx && Math.abs(f.dy - dy) <= 2 * unitPx).length;
    if (agree < Math.max(3, found.length * 0.6)) return null;
    return { x: dx / W, y: dy / H };
  } finally {
    source.dispose();
  }
}

// ---- Following the cursor frame by frame --------------------------------------------------------
//
// Even lined up, the notes and the picture aren't made at exactly the same moment, so in a fast
// move, or as the mouse starts or stops, the small recorded cursor can show next to the bigger
// one for a frame or two. Wherever the mouse was moving, the recorded cursor is looked for in
// each frame (near where the notes put it), and the bigger one is drawn exactly there.

/** A luma image (or template) made `k` times smaller, by averaging. */
function shrink(luma: Float32Array, w: number, h: number, k: number, mask?: Uint8Array) {
  const sw = Math.floor(w / k);
  const sh = Math.floor(h / k);
  const out = new Float32Array(sw * sh);
  const outMask = mask ? new Uint8Array(sw * sh) : undefined;
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      let sum = 0;
      let on = 0;
      for (let yy = 0; yy < k; yy++)
        for (let xx = 0; xx < k; xx++) {
          const i = (y * k + yy) * w + x * k + xx;
          sum += luma[i];
          if (mask?.[i]) on++;
        }
      out[y * sw + x] = sum / (k * k);
      if (outMask) outMask[y * sw + x] = on === k * k ? 1 : 0;
    }
  return { luma: out, w: sw, h: sh, mask: outMask };
}

function cost(luma: Float32Array, rw: number, tpl: { w: number; h: number; luma: Float32Array; mask: Uint8Array }, ox: number, oy: number) {
  let sum = 0;
  let n = 0;
  for (let y = 0; y < tpl.h; y++) {
    const row = (oy + y) * rw + ox;
    const trow = y * tpl.w;
    for (let x = 0; x < tpl.w; x++) {
      if (!tpl.mask[trow + x]) continue;
      sum += Math.abs(luma[row + x] - tpl.luma[trow + x]);
      n++;
    }
  }
  return n ? sum / n : Infinity;
}

/** Best spot for `tpl` in a luma image: on a smaller copy first, then exactly around it. */
function match(luma: Float32Array, rw: number, rh: number, tpl: Template, step: number) {
  void step;
  const k = Math.max(1, Math.min(4, Math.floor(Math.min(tpl.w, tpl.h) / 6)));
  const small = shrink(luma, rw, rh, k);
  const smallTpl = shrink(tpl.luma, tpl.w, tpl.h, k, tpl.mask);
  const t2 = { w: smallTpl.w, h: smallTpl.h, luma: smallTpl.luma, mask: smallTpl.mask! };
  // A template with too few solid pixels when shrunk: search at full size instead.
  const solid = t2.mask.reduce((a, b) => a + b, 0);
  let cx = 0;
  let cy = 0;
  let span = 0;
  if (k > 1 && solid >= 6) {
    let best = { x: 0, y: 0, c: Infinity };
    for (let y = 0; y + t2.h <= small.h; y++)
      for (let x = 0; x + t2.w <= small.w; x++) {
        const c = cost(small.luma, small.w, t2, x, y);
        if (c < best.c) best = { x, y, c };
      }
    cx = best.x * k;
    cy = best.y * k;
    span = k + 1;
  } else {
    span = Math.max(rw, rh);
  }
  let best = { ox: 0, oy: 0, c: Infinity };
  for (let oy = Math.max(0, cy - span); oy <= Math.min(rh - tpl.h, cy + span); oy++)
    for (let ox = Math.max(0, cx - span); ox <= Math.min(rw - tpl.w, cx + span); ox++) {
      const c = cost(luma, rw, tpl, ox, oy);
      if (c < best.c) best = { ox, oy, c };
    }
  return best;
}

export type Tracked = { fixes: Map<number, { x: number; y: number; s: number }>; lag: number | null };

/**
 * Finds the recorded cursor in every frame around a move. `input` must already be lined up
 * (findCursorOffset). Returns the spots found (frame number at 60 a second → spot and shape) and
 * how late the notes are compared with the picture, in seconds (null if it can't be told).
 */
export async function trackCursor(
  recording: StudioRecording,
  input: Input,
  signal?: AbortSignal,
  onProgress?: (share: number) => void,
): Promise<Tracked> {
  const empty: Tracked = { fixes: new Map(), lag: null };
  if (!input.unit || input.moves.length < 2) return empty;
  const FPS = 60;
  const duration = recording.project.durationSec;
  const frames = Math.ceil(duration * FPS) + 1;
  // Where the notes put the cursor in each frame (the last note before it), and its shape.
  const px = new Float32Array(frames);
  const py = new Float32Array(frames);
  const ps = new Uint8Array(frames);
  const has = new Uint8Array(frames);
  const moves = input.moves;
  let mi = -1;
  for (let f = 0; f < frames; f++) {
    const t = f / FPS;
    while (mi + 1 < moves.length && moves[mi + 1].t <= t) mi++;
    if (mi < 0) continue;
    px[f] = moves[mi].x;
    py[f] = moves[mi].y;
    ps[f] = moves[mi].s === "h" ? 1 : moves[mi].s === "t" ? 2 : 0;
    has[f] = 1;
  }
  // Frames near any movement (6 before and after), where the two can drift apart.
  const near: number[] = [];
  const reach = new Float32Array(frames); // how far the cursor goes around this frame (page px)
  for (let f = 0; f < frames; f++) {
    if (!has[f]) continue;
    let far = 0;
    for (let g = Math.max(0, f - 6); g <= Math.min(frames - 1, f + 6); g++) {
      if (!has[g]) continue;
      far = Math.max(far, Math.hypot(px[g] - px[f], (py[g] - py[f]) * (recording.project.height ?? 1080) / (recording.project.width ?? 1920)) / input.unit);
    }
    if (far > 0.5) {
      near.push(f);
      reach[f] = far;
    }
  }
  if (!near.length) return empty;
  const mb = await import("mediabunny");
  const source = new mb.Input({ source: new mb.BlobSource(recording.files.screen), formats: mb.ALL_FORMATS });
  const fixes = new Map<number, { x: number; y: number; s: number }>();
  const lags: number[] = [];
  try {
    const track = await source.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return empty;
    const W = track.displayWidth;
    const H = track.displayHeight;
    const unitPx = input.unit * W;
    const first = await track.getFirstTimestamp();
    const templates: Template[] = ["a", "h"].map((k) => template(k, unitPx));
    const step = Math.max(1, Math.round(unitPx));
    const canvas = new OffscreenCanvas(8, 8);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const sink = new mb.VideoSampleSink(track);
    let done = 0;
    for await (const sample of sink.samplesAtTimestamps(near.map((f) => f / FPS + first))) {
      const f = near[done++];
      if (signal?.aborted) {
        sample?.close();
        break;
      }
      if (!sample) continue;
      if (done % 30 === 0) onProgress?.(done / near.length);
      // The text cursor isn't looked for (it's thin); the arrow and the hand are.
      if (ps[f] === 2) {
        sample.close();
        continue;
      }
      const R = Math.round((Math.min(140, reach[f] + 10) + 4) * unitPx);
      const cx = px[f] * W;
      const cy = py[f] * H;
      const box = Math.max(...templates.map((t) => Math.max(t.w, t.h)));
      const x0 = Math.max(0, Math.round(cx - R - box));
      const y0 = Math.max(0, Math.round(cy - R - box));
      const x1 = Math.min(W, Math.round(cx + R + box));
      const y1 = Math.min(H, Math.round(cy + R + box));
      const rw = x1 - x0;
      const rh = y1 - y0;
      if (rw < box || rh < box) {
        sample.close();
        continue;
      }
      canvas.width = rw;
      canvas.height = rh;
      ctx.drawImage(sample.toCanvasImageSource(), x0, y0, rw, rh, 0, 0, rw, rh);
      sample.close();
      const img = ctx.getImageData(0, 0, rw, rh).data;
      const luma = new Float32Array(rw * rh);
      for (let i = 0; i < rw * rh; i++) luma[i] = 0.299 * img[i * 4] + 0.587 * img[i * 4 + 1] + 0.114 * img[i * 4 + 2];
      // The shape the notes say first; the other one if that doesn't fit (it changed in between).
      let best: { x: number; y: number; s: number; c: number } | null = null;
      for (const s of ps[f] === 1 ? [1, 0] : [0, 1]) {
        const tpl = templates[s];
        const m = match(luma, rw, rh, tpl, step);
        if (m.c < (best?.c ?? Infinity)) best = { x: (x0 + m.ox + tpl.hx) / W, y: (y0 + m.oy + tpl.hy) / H, s, c: m.c };
        if (m.c < 25) break;
      }
      if (best && best.c < 45) {
        fixes.set(f, { x: best.x, y: best.y, s: best.s });
        // How late the notes are: the moment in the notes where the cursor was where it's seen.
        if (lags.length < 400 && reach[f] > 6) {
          let bestLag = 0;
          let bestD = Infinity;
          for (let k = -12; k <= 12; k++) {
            const g = f - k;
            if (g < 0 || g >= frames || !has[g]) continue;
            const d = Math.hypot(px[g] - best.x, py[g] - best.y);
            if (d < bestD) {
              bestD = d;
              bestLag = k / FPS;
            }
          }
          lags.push(bestLag);
        }
      }
    }
  } finally {
    source.dispose();
  }
  const lag = lags.length >= 8 ? [...lags].sort((a, b) => a - b)[Math.floor(lags.length / 2)] : null;
  return { fixes, lag };
}

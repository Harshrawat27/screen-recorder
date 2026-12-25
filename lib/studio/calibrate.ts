// Lines the noted mouse positions up with the cursor in the recorded picture.
//
// The extension notes where the mouse is in page pixels and works out where that is in the
// picture from the window's size and place. For a window or a whole screen that can be off by a
// few pixels (a menu bar, a display that isn't the main one, borders), and the editor's bigger
// cursor would then sit next to the recorded one instead of on it. The recorded cursor is ours
// (overlay.js draws it), so its shape is known: this looks for it in a few still moments of the
// recording, near where it should be, and returns how far off the notes are.
//
// Looking through a long recording is a lot of work, so none of this runs on the page's own
// thread, where it would make the preview stutter: see lib/studio/cursor-finder.ts.

import type { VideoSample } from "mediabunny";
import { FPS, type Input, type StudioProject } from "@/lib/studio/project";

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
const CLEAR = 45; // a clear match differs less than this per pixel: the cursor is dark with a light edge, or the other way around

type Mask = { w: number; h: number; luma: Float32Array; mask: Uint8Array };
type Template = Mask & { hx: number; hy: number };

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
  for (let i = 0; i < w * h; i++) {
    luma[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    if (data[i * 4 + 3] > 230) mask[i] = 1;
  }
  return { w, h, hx: pad + s.hot[0] * unitPx, hy: pad + s.hot[1] * unitPx, luma, mask };
}

type Picture = { luma: Float32Array; w: number; h: number };

/**
 * Reads the brightness (0 to 255) of a part of a frame, on even pixels. It's taken straight from
 * the decoded frame where the browser gives it, which is much cheaper than drawing the frame on a
 * canvas and reading that back. The picture is only good until the next one is read.
 */
function pictureReader() {
  let bytes = new Uint8Array(0);
  let luma = new Float32Array(0);
  let canvas: OffscreenCanvas | null = null;
  return async (sample: VideoSample, x: number, y: number, w: number, h: number): Promise<Picture> => {
    if (luma.length < w * h) luma = new Float32Array(w * h);
    const see = sample.visibleRect;
    const plain = see.width === sample.displayWidth && see.height === sample.displayHeight && see.left % 2 === 0 && see.top % 2 === 0;
    if (plain && /^(NV12|I420A?)$/.test(sample.format ?? "")) {
      const frame = sample.toVideoFrame();
      try {
        const rect = { x: see.left + x, y: see.top + y, width: w, height: h };
        const size = frame.allocationSize({ rect });
        if (bytes.length < size) bytes = new Uint8Array(size);
        const [plane] = await frame.copyTo(bytes, { rect });
        // Brightness comes first, before the colours. Video usually keeps it between 16 and 235.
        const full = frame.colorSpace?.fullRange === true;
        for (let r = 0; r < h; r++) {
          const from = plane.offset + r * plane.stride;
          if (full) for (let c = 0; c < w; c++) luma[r * w + c] = bytes[from + c];
          else for (let c = 0; c < w; c++) luma[r * w + c] = (bytes[from + c] - 16) * (255 / 219);
        }
        return { luma, w, h };
      } catch {
        // This kind of frame can't be read directly here: use a canvas.
      } finally {
        frame.close();
      }
    }
    canvas ??= new OffscreenCanvas(w, h);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(sample.toCanvasImageSource(), x, y, w, h, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) luma[i] = 0.299 * img[i * 4] + 0.587 * img[i * 4 + 1] + 0.114 * img[i * 4 + 2];
    return { luma, w, h };
  };
}

/** The part of a W×H picture between two corners, on even pixels and inside the picture. */
function evenBox(x0: number, y0: number, x1: number, y1: number, W: number, H: number) {
  const x = Math.max(0, Math.floor(x0 / 2) * 2);
  const y = Math.max(0, Math.floor(y0 / 2) * 2);
  return { x, y, w: Math.floor((Math.min(W, x1) - x) / 2) * 2, h: Math.floor((Math.min(H, y1) - y) / 2) * 2 };
}

/** A cursor's solid pixels, as steps from its top left corner in a picture `width` pixels wide. */
function solidPixels(tpl: Mask, width: number, every = 1) {
  const steps: number[] = [];
  const values: number[] = [];
  for (let y = 0; y < tpl.h; y += every)
    for (let x = 0; x < tpl.w; x += every) {
      if (!tpl.mask[y * tpl.w + x]) continue;
      steps.push(y * width + x);
      values.push(tpl.luma[y * tpl.w + x]);
    }
  return { steps: Int32Array.from(steps), values: Float32Array.from(values) };
}

/**
 * The spot (top left corner) where the cursor differs least from the picture, and by how much per
 * pixel. A spot is given up as soon as it's worse than the best one so far, which is most of them.
 */
function bestSpot(pic: Picture, tpl: Mask, area: { x0: number; y0: number; x1: number; y1: number; step: number }, every = 1) {
  const { steps, values } = solidPixels(tpl, pic.w, every);
  const n = steps.length;
  let best = Infinity;
  let bx = 0;
  let by = 0;
  for (let y = area.y0; y <= area.y1; y += area.step)
    for (let x = area.x0; x <= area.x1; x += area.step) {
      const at = y * pic.w + x;
      let sum = 0;
      for (let i = 0; i < n && sum < best; i++) sum += Math.abs(pic.luma[at + steps[i]] - values[i]);
      if (sum < best) {
        best = sum;
        bx = x;
        by = y;
      }
    }
  return { x: bx, y: by, c: n ? best / n : Infinity };
}

/** Moments when the cursor stood still for a bit (so it's sharp in the picture), spread out. */
function stillMoments(input: Input) {
  const still: { t: number; x: number; y: number; s: string }[] = [];
  let next = 0;
  for (const m of input.moves) {
    if (m.s !== "a" && m.s !== "h") continue;
    while (next < input.moves.length && input.moves[next].t <= m.t) next++;
    const gap = (input.moves[next]?.t ?? m.t + 1) - m.t;
    if (gap >= 0.2) still.push({ t: m.t + Math.min(0.1, gap / 2), x: m.x, y: m.y, s: m.s });
  }
  if (still.length <= SAMPLES) return still;
  const step = still.length / SAMPLES;
  return Array.from({ length: SAMPLES }, (_, i) => still[Math.floor(i * step)]);
}

/**
 * How far (as a share of the picture's width and height) the cursor in the picture is from where
 * the notes put it; null when it can't be told.
 */
export async function findCursorOffset(file: Blob, input: Input, signal?: AbortSignal): Promise<{ x: number; y: number } | null> {
  if (!input.unit) return null;
  const moments = stillMoments(input);
  if (moments.length < 3) return null;
  const mb = await import("mediabunny");
  const source = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await source.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return null;
    const W = track.displayWidth;
    const H = track.displayHeight;
    const unitPx = input.unit * W;
    const first = await track.getFirstTimestamp();
    const sink = new mb.VideoSampleSink(track);
    const read = pictureReader();
    const templates: Record<string, Template> = {};
    const R = Math.round(SEARCH * unitPx);
    const found: { dx: number; dy: number }[] = [];
    for (const m of moments) {
      if (signal?.aborted) return null;
      const sample = await sink.getSample(m.t + first);
      if (!sample) continue;
      const tpl = (templates[m.s] ??= template(m.s, unitPx));
      // The part of the picture to search: around where the cursor's tip should be.
      const px = m.x * W;
      const py = m.y * H;
      const box = evenBox(px - tpl.hx - R, py - tpl.hy - R, px - tpl.hx + R + tpl.w, py - tpl.hy + R + tpl.h, W, H);
      if (box.w < tpl.w || box.h < tpl.h) {
        sample.close();
        continue;
      }
      const pic = await read(sample, box.x, box.y, box.w, box.h);
      sample.close();
      // Coarse, then fine around the best.
      const step = Math.max(1, Math.round(unitPx));
      const right = box.w - tpl.w;
      const bottom = box.h - tpl.h;
      const near = bestSpot(pic, tpl, { x0: 0, y0: 0, x1: right, y1: bottom, step }, 2);
      const best = bestSpot(pic, tpl, { x0: Math.max(0, near.x - step), y0: Math.max(0, near.y - step), x1: Math.min(right, near.x + step), y1: Math.min(bottom, near.y + step), step: 1 });
      if (best.c < CLEAR) found.push({ dx: box.x + best.x + tpl.hx - px, dy: box.y + best.y + tpl.hy - py });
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

//
// It goes on while the video plays, so it starts at the playhead (what's seen next comes first)
// and hands over what it found every moment, and it works lightly or waits when asked to.

/** A picture (or a cursor) made `k` times smaller, by averaging. `dx`, `dy`: where it starts. */
function shrink(luma: Float32Array, w: number, h: number, k: number, dx = 0, dy = 0) {
  const sw = Math.floor((w - dx) / k);
  const sh = Math.floor((h - dy) / k);
  const out = new Float32Array(sw * sh);
  for (let y = 0; y < sh * k; y++) {
    const row = Math.floor(y / k) * sw;
    const from = (y + dy) * w + dx;
    for (let x = 0; x < sw * k; x++) out[row + Math.floor(x / k)] += luma[from + x];
  }
  for (let i = 0; i < out.length; i++) out[i] /= k * k;
  return { luma: out, w: sw, h: sh };
}

/** A cursor with a smaller copy of itself, to look for it quickly. */
type Quick = Template & { k: number; small: Mask | null };
function quick(tpl: Template): Quick {
  const k = Math.max(1, Math.min(4, Math.floor(Math.min(tpl.w, tpl.h) / 6)));
  if (k === 1) return { ...tpl, k, small: null };
  const { luma, w, h } = shrink(tpl.luma, tpl.w, tpl.h, k);
  const mask = new Uint8Array(w * h);
  let solid = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let on = 0;
      for (let yy = 0; yy < k; yy++) for (let xx = 0; xx < k; xx++) on += tpl.mask[(y * k + yy) * tpl.w + x * k + xx];
      if (on === k * k) {
        mask[y * w + x] = 1;
        solid++;
      }
    }
  // Too few solid pixels left when shrunk: search at full size instead.
  return { ...tpl, k, small: solid >= 6 ? { luma, w, h, mask } : null };
}

/**
 * Best spot for a cursor in a picture: on a smaller copy first, then exactly around it. How the
 * thin lines of a cursor come out in the smaller copy depends on where its pixels fall, so when
 * nothing fits, it's tried again half a step further.
 */
function match(pic: Picture, tpl: Quick) {
  const right = pic.w - tpl.w;
  const bottom = pic.h - tpl.h;
  if (!tpl.small) return bestSpot(pic, tpl, { x0: 0, y0: 0, x1: right, y1: bottom, step: 1 });
  const span = tpl.k + 1;
  const half = tpl.k >> 1;
  let best = { x: 0, y: 0, c: Infinity };
  for (const [dx, dy] of [[0, 0], [half, half], [half, 0], [0, half]]) {
    const small = shrink(pic.luma, pic.w, pic.h, tpl.k, dx, dy);
    const near = bestSpot(small, tpl.small, { x0: 0, y0: 0, x1: small.w - tpl.small.w, y1: small.h - tpl.small.h, step: 1 });
    const cx = near.x * tpl.k + dx;
    const cy = near.y * tpl.k + dy;
    const spot = bestSpot(pic, tpl, { x0: Math.max(0, cx - span), y0: Math.max(0, cy - span), x1: Math.min(right, cx + span), y1: Math.min(bottom, cy + span), step: 1 });
    if (spot.c < best.c) best = spot;
    if (best.c < CLEAR) break;
  }
  return best;
}

/** How hard to work: as fast as it can, lightly (the video is playing), or not at all for now. */
export type Pace = "full" | "light" | "hold";
export type Control = {
  signal: AbortSignal;
  pace: () => Pace;
  /** The playhead, in seconds. */
  at: () => number;
  /** Resolves when the pace changes (or the work is called off). */
  changed: () => Promise<void>;
};
/** Where the recorded cursor was seen: the frame (60 a second), its spot, and its shape. */
export type Spots = { frames: Int32Array; x: Float32Array; y: Float32Array; s: Uint8Array };

const REPORT_MS = 300; // how often what was found is handed over
const LAGS = 60; // fast frames that are enough to tell how late the notes are
const FAST = 24; // what's fast: this many page pixels within 0.1 seconds
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Finds the recorded cursor in every frame around a move. `input` must already be lined up
 * (findCursorOffset). Reports the spots as it goes (with the share of the work done) and, once,
 * how late the notes are compared with the picture, in seconds.
 */
export async function trackCursor(
  file: Blob,
  project: Pick<StudioProject, "durationSec" | "width" | "height">,
  input: Input,
  control: Control,
  report: { spots: (spots: Spots, share: number) => void; lag: (seconds: number) => void },
): Promise<void> {
  if (!input.unit || input.moves.length < 2) return;
  const frames = Math.ceil(project.durationSec * FPS) + 1;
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
  const shape = (project.height ?? 1080) / (project.width ?? 1920);
  for (let f = 0; f < frames; f++) {
    if (!has[f]) continue;
    let far = 0;
    for (let g = Math.max(0, f - 6); g <= Math.min(frames - 1, f + 6); g++) {
      if (!has[g]) continue;
      far = Math.max(far, Math.hypot(px[g] - px[f], (py[g] - py[f]) * shape) / input.unit);
    }
    if (far > 0.5) {
      reach[f] = far;
      // The text cursor isn't looked for (it's thin); the arrow and the hand are.
      if (ps[f] !== 2) near.push(f);
    }
  }
  if (!near.length) return;

  // What's still to do. `next(i)`: the first frame left from the i-th on (a finished frame points
  // past the finished ones after it, so this never walks through all of them).
  const jump = Int32Array.from({ length: near.length + 1 }, (_, i) => i);
  let left = near.length;
  const next = (i: number) => {
    let end = i;
    while (jump[end] !== end) end = jump[end];
    while (jump[i] !== end) {
      const to = jump[i];
      jump[i] = end;
      i = to;
    }
    return end < near.length ? end : -1;
  };
  const finish = (i: number) => {
    jump[i] = i + 1;
    left--;
  };
  /** The first frame left just after the playhead (after the end: from the start again). */
  const wanted = () => {
    const from = control.at() * FPS;
    let lo = 0;
    let hi = near.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (near[mid] < from) lo = mid + 1;
      else hi = mid;
    }
    const ahead = next(lo);
    return ahead >= 0 ? ahead : next(0);
  };

  let batch: { f: number; x: number; y: number; s: number }[] = [];
  let reported = performance.now();
  const flush = () => {
    reported = performance.now();
    const spots = {
      frames: Int32Array.from(batch, (b) => b.f),
      x: Float32Array.from(batch, (b) => b.x),
      y: Float32Array.from(batch, (b) => b.y),
      s: Uint8Array.from(batch, (b) => b.s),
    };
    batch = [];
    report.spots(spots, 1 - left / near.length);
  };
  // Fast moves tell it best: a pixel is a small part of a frame's movement.
  const lags = { fast: [] as number[], any: [] as number[] };
  let lagTold = false;
  const tellLag = (from: number[]) => {
    lagTold = true;
    report.lag([...from].sort((a, b) => a - b)[Math.floor(from.length / 2)]);
  };

  const mb = await import("mediabunny");
  const source = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await source.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return;
    const W = track.displayWidth;
    const H = track.displayHeight;
    const unitPx = input.unit * W;
    const first = await track.getFirstTimestamp();
    const templates = ["a", "h"].map((k) => quick(template(k, unitPx)));
    const box = Math.max(...templates.map((t) => Math.max(t.w, t.h)));
    const sink = new mb.VideoSampleSink(track);
    const read = pictureReader();

    /** Looks for the cursor in one frame. */
    const look = async (f: number, sample: VideoSample) => {
      const R = Math.round((Math.min(140, reach[f] + 10) + 4) * unitPx) + box;
      const cx = px[f] * W;
      const cy = py[f] * H;
      const area = evenBox(cx - R, cy - R, cx + R, cy + R, W, H);
      if (area.w < box || area.h < box) return;
      const pic = await read(sample, area.x, area.y, area.w, area.h);
      // The shape the notes say first; the other one if that doesn't fit (it changed in between).
      let best: { x: number; y: number; s: number; c: number } | null = null;
      for (const s of ps[f] === 1 ? [1, 0] : [0, 1]) {
        const tpl = templates[s];
        const m = match(pic, tpl);
        if (m.c < (best?.c ?? Infinity)) best = { x: (area.x + m.x + tpl.hx) / W, y: (area.y + m.y + tpl.hy) / H, s, c: m.c };
        if (m.c < 25) break;
      }
      if (!best || best.c >= CLEAR) return;
      batch.push({ f, x: best.x, y: best.y, s: best.s });
      // How late the notes are: the moment in the notes where the cursor was where it's seen.
      if (lagTold || reach[f] <= 6) return;
      let lag = 0;
      let closest = Infinity;
      for (let k = -12; k <= 12; k++) {
        const g = f - k;
        if (g < 0 || g >= frames || !has[g]) continue;
        const d = Math.hypot(px[g] - best.x, py[g] - best.y);
        if (d < closest) {
          closest = d;
          lag = k / FPS;
        }
      }
      if (lags.any.length < 400) lags.any.push(lag);
      if (reach[f] > FAST && lags.fast.push(lag) >= LAGS) tellLag(lags.fast);
    };

    while (left && !control.signal.aborted) {
      if (control.pace() === "hold") {
        if (batch.length) flush();
        await control.changed();
        continue;
      }
      // One run through the video from the first frame wanted, until something else is.
      let i = wanted();
      const times = (function* (from: number) {
        for (let k = from; k < near.length && jump[k] === k; k++) yield near[k] / FPS + first;
      })(i);
      const before = left;
      for await (const sample of sink.samplesAtTimestamps(times)) {
        const started = performance.now();
        if (sample) {
          if (!control.signal.aborted) await look(near[i], sample);
          sample.close();
        }
        finish(i++);
        if (performance.now() - reported > REPORT_MS) flush();
        if (control.signal.aborted || control.pace() === "hold") break;
        // Fallen behind the playhead, or it was moved: go where it is.
        const want = wanted();
        if (want >= 0 && want !== i && (i >= near.length || Math.abs(near[want] - near[i]) > FPS)) break;
        if (control.pace() === "light") await pause(Math.max(4, (performance.now() - started) * 2));
      }
      if (left === before) finish(i); // nothing came for this frame: don't ask for it again
    }
    if (control.signal.aborted) return;
    if (!lagTold && lags.any.length >= 8) tellLag(lags.fast.length >= 8 ? lags.fast : lags.any);
    flush();
  } finally {
    source.dispose();
  }
}

// The pet: an illustrated golden retriever puppy that sits on top of a Studio video. It turns its
// head toward the cursor (nine drawn poses), blinks, makes an innocent face now and then, wags its
// tail, and dozes off when the cursor stays still. Only some accounts have it (lib/pet-access.ts);
// the editor loads this file for them alone, so nobody else downloads it or pays for it.
//
// The pictures live in public/pet. Each video frame just places a few of them, which is cheap
// enough for playback and export. The animation is worked out from the video's time, so playback
// and the exported file move the same way.

import type { PetSettings } from "@/lib/studio/project";
import { setPetDrawer } from "@/lib/studio/render";

/** The drawing's own space (the pictures are placed in it as in the original artwork). */
const VB_W = 1199;
const VB_H = 1492;
/** The point between the eyes that the poses are chosen from. */
const HEAD = { x: 606, y: 424 };

type Rect = [x: number, y: number, w: number, h: number];
/** Each pose: the head picture (open eyes and shut eyes share it) and its two eyelid pictures. */
const POSES: Record<string, { o: Rect; l1: Rect; l2: Rect }> = {
  "00": { o: [328, 187, 593, 589], l1: [430, 321, 238, 71], l2: [421, 310, 251, 82] },
  "01": { o: [278, 184, 660, 593], l1: [436, 312, 304, 71], l2: [431, 296, 313, 87] },
  "02": { o: [293, 187, 578, 590], l1: [517, 290, 226, 106], l2: [512, 280, 240, 116] },
  "10": { o: [306, 182, 607, 594], l1: [379, 376, 198, 67], l2: [378, 366, 203, 77] },
  "11": { o: [270, 182, 671, 595], l1: [443, 381, 311, 76], l2: [438, 363, 319, 94] },
  "12": { o: [292, 181, 603, 596], l1: [614, 371, 122, 53], l2: [608, 353, 133, 71] },
  "20": { o: [296, 197, 591, 579], l1: [377, 482, 245, 57], l2: [373, 465, 253, 74] },
  "21": { o: [265, 195, 666, 582], l1: [455, 497, 311, 66], l2: [449, 486, 322, 77] },
  "22": { o: [309, 193, 595, 583], l1: [591, 448, 246, 71], l2: [585, 432, 253, 87] },
};
const TAIL: Rect = [881, 840, 290, 400];
const BODY: Rect = [224, 653, 721, 729];
/** The tail turns about this point. */
const TAIL_PIVOT = { x: 905, y: 1170 };

type Img = ImageBitmap;
type Art = {
  tail: Img;
  body: Img;
  shadow: HTMLCanvasElement | OffscreenCanvas;
  heads: Record<string, { o: Img; c: Img; l1: Img; l2: Img }>;
};

async function picture(name: string): Promise<Img> {
  const res = await fetch(`/pet/${name}.webp`);
  if (!res.ok) throw new Error(`pet picture ${name}: ${res.status}`);
  return createImageBitmap(await res.blob());
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** The soft ground shadow (an ellipse 800 x 68, blurred), drawn once at half size. */
function makeShadow() {
  const c = makeCanvas(460, 94);
  const g = c.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  // Drawn off the canvas so only its blurred shadow lands on it (works in every browser).
  g.shadowColor = "#1d2a12";
  g.shadowBlur = 14;
  g.shadowOffsetX = 1000;
  g.fillStyle = "#1d2a12";
  g.beginPath();
  g.ellipse(230 - 1000, 47, 200, 17, 0, 0, Math.PI * 2);
  g.fill();
  return c;
}

let loading: Promise<void> | null = null;

/** Loads the pictures once, then lets the renderer draw the pet. */
export function loadPet(): Promise<void> {
  loading ??= (async () => {
    const keys = Object.keys(POSES);
    const [tail, body, ...heads] = await Promise.all([
      picture("tail"),
      picture("body"),
      ...keys.flatMap((k) => ["o", "c", "l1", "l2"].map((s) => picture(`h${k}${s}`))),
    ]);
    const art: Art = { tail, body, shadow: makeShadow(), heads: {} };
    keys.forEach((k, i) => {
      const [o, c, l1, l2] = heads.slice(i * 4, i * 4 + 4);
      art.heads[k] = { o, c, l1, l2 };
    });
    setPetDrawer((ctx, box, t, look) => drawPet(ctx, art, box, t, look));
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Box = { cx: number; cy: number; h: number };
type Look = { x: number; y: number } | null;

// ---- Timing, as in the original artwork ----------------------------------------------------

/** How long the cursor must point somewhere new before the head starts to turn, and per step. */
const TURN_DELAY = 0.3;
const TURN_STEP = 0.3;
/** Cross-fade between two poses. */
const FADE = 0.3;
const FADE_KEEP = 0.34;
/** The little bounce on every new pose. */
const SHAKE = 0.34;
/** Seconds without the cursor moving before it dozes off. */
const SLEEP_AFTER = 9;

const easeInOut = (k: number) => k * k * (3 - 2 * k);
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);

/** Same "random" numbers at every playback, so the export matches the preview. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Blinks: the first at 2.2 s, then every 2.6–6 s, a quarter of them twice. Each is 0.14 s. */
const blinks: number[] = [];
const blinkRand = rng(17);
function blinkAt(t: number) {
  if (!blinks.length) blinks.push(2.2);
  while (blinks[blinks.length - 1] < t + 1) {
    const last = blinks[blinks.length - 1];
    if (blinkRand() < 0.25) blinks.push(last + 0.32);
    blinks.push(blinks[blinks.length - 1] + 2.6 + blinkRand() * 3.4);
  }
  return blinks.some((b) => t >= b && t < b + 0.14);
}

/** Innocent faces: every 5–10 s, half the time, the lids come down and stay 1.2–2 s. */
const faces: { at: number; hold: number }[] = [];
const faceRand = rng(91);
function lidsAt(t: number): 0 | 1 | 2 {
  if (!faces.length) faces.push({ at: 3.5, hold: faceRand() < 0.5 ? 1.2 + faceRand() * 0.8 : 0 });
  while (faces[faces.length - 1].at < t + 1) {
    const last = faces[faces.length - 1];
    const on = faceRand() < 0.5;
    const hold = 1.2 + faceRand() * 0.8;
    faces.push({ at: last.at + 5 + faceRand() * 5, hold: on ? hold : 0 });
  }
  for (const f of faces) {
    if (!f.hold || t < f.at) continue;
    const k = t - f.at;
    if (k < 0.07) return 1;
    if (k < 0.07 + f.hold) return 2;
    if (k < 0.14 + f.hold) return 1;
  }
  return 0;
}

/** The puppy's moment-to-moment state, carried from one frame to the next. */
type Sim = {
  t: number;
  cur: string;
  want: string;
  wantSince: number;
  lastStep: number;
  prev: string | null;
  changedAt: number;
  blinkUntil: number;
  movedAt: number;
  lastLook: Look;
  sleepy: boolean;
  shut: number;
  lid1: number;
  lid2: number;
  wag: number;
};

/** One state per canvas, so the preview and an export running at once don't disturb each other. */
const sims = new WeakMap<object, Sim>();

function fresh(t: number, pose: string): Sim {
  return {
    t,
    cur: pose,
    want: pose,
    wantSince: t,
    lastStep: -1e9,
    prev: null,
    changedAt: -1e9,
    blinkUntil: -1e9,
    movedAt: t,
    lastLook: null,
    sleepy: false,
    shut: 0,
    lid1: 0,
    lid2: 0,
    wag: (t / 1.1) % 1,
  };
}

/** Which pose points at the cursor: three columns (left, middle, right) by three rows. */
function poseFor(look: Look, head: { x: number; y: number }, dead: number) {
  if (!look) return "11";
  const dx = look.x - head.x;
  const dy = look.y - head.y;
  const d = Math.hypot(dx, dy);
  if (d < dead) return "11";
  const c = dx > d * 0.42 ? 2 : dx < -d * 0.42 ? 0 : 1;
  const r = dy > d * 0.5 ? 2 : dy < -d * 0.5 ? 0 : 1;
  return `${r}${c}`;
}

const approach = (v: number, to: number, step: number) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

/** Moves the state on to time `t` in small steps. A jump back or far ahead starts it afresh. */
function advance(sim: Sim, t: number, look: Look, head: { x: number; y: number }, dead: number): Sim {
  if (t < sim.t - 1e-6 || t - sim.t > 1) return fresh(t, poseFor(look, head, dead));
  const moved = !!look !== !!sim.lastLook || (look && sim.lastLook && Math.hypot(look.x - sim.lastLook.x, look.y - sim.lastLook.y) > 0.5);
  sim.lastLook = look;
  let now = sim.t;
  while (now < t - 1e-9) {
    const dt = Math.min(1 / 120, t - now);
    now += dt;
    if (moved) sim.movedAt = now;
    sim.sleepy = now - sim.movedAt > SLEEP_AFTER;

    // Head: step one pose at a time toward where the cursor is.
    const d = sim.sleepy ? "21" : poseFor(look, head, dead);
    if (d !== sim.want) {
      sim.want = d;
      sim.wantSince = now;
    }
    if (sim.want !== sim.cur && now - sim.wantSince > TURN_DELAY && now - sim.lastStep > TURN_STEP) {
      const r = +sim.cur[0];
      const c = +sim.cur[1];
      const next = `${r + Math.sign(+sim.want[0] - r)}${c + Math.sign(+sim.want[1] - c)}`;
      sim.prev = sim.cur;
      sim.cur = next;
      sim.changedAt = now;
      sim.lastStep = now;
      if (!sim.sleepy) sim.blinkUntil = now + 0.23;
    }

    // Eyes: blink, the innocent face, or asleep.
    const shutTo = sim.sleepy || now < sim.blinkUntil || blinkAt(now) ? 1 : 0;
    sim.shut = approach(sim.shut, shutTo, dt / (sim.sleepy ? 0.9 : 0.07));
    const lids = sim.sleepy ? 0 : lidsAt(now);
    sim.lid1 = approach(sim.lid1, lids ? 1 : 0, dt / 0.06);
    sim.lid2 = approach(sim.lid2, lids === 2 ? 1 : 0, dt / 0.06);

    // Tail: one wag every 1.1 s, slow when asleep.
    sim.wag = (sim.wag + dt / (sim.sleepy ? 3.6 : 1.1)) % 1;
  }
  sim.t = t;
  return sim;
}

/** The bounce on a new pose: where the whole puppy is moved (in drawing units) `k` of the way in. */
function shakeAt(k: number): [number, number, number] {
  const keys: [number, number, number, number][] = [
    [0, 0, 0, 1],
    [0.28, 0, -15, 0.96],
    [0.52, 4, 0, 0.98],
    [0.72, -3, -4, 0.99],
    [1, 0, 0, 1],
  ];
  for (let i = 1; i < keys.length; i++) {
    const [k1, x1, y1, s1] = keys[i];
    const [k0, x0, y0, s0] = keys[i - 1];
    if (k <= k1) {
      const e = easeOut((k - k0) / (k1 - k0));
      return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, s0 + (s1 - s0) * e];
    }
  }
  return [0, 0, 1];
}

let scratch: HTMLCanvasElement | OffscreenCanvas | null = null;

/** Draws one pose (head, lids, shut eyes) at `alpha`, as one picture so the cross-fade is clean. */
function drawHead(ctx: Ctx, art: Art, key: string, sim: Sim, alpha: number) {
  const pose = POSES[key];
  const img = art.heads[key];
  const parts = (g: Ctx, ox: number, oy: number, k: number) => {
    const put = (im: Img, [x, y, w, h]: Rect, a: number) => {
      if (a <= 0) return;
      g.globalAlpha = a;
      g.drawImage(im, (x - ox) * k, (y - oy) * k, w * k, h * k);
    };
    put(img.o, pose.o, 1);
    put(img.l1, pose.l1, sim.lid1);
    put(img.l2, pose.l2, sim.lid2);
    put(img.c, pose.o, sim.shut);
    g.globalAlpha = 1;
  };
  if (alpha >= 1) {
    parts(ctx, 0, 0, 1);
    return;
  }
  // Fading in: draw the pose on its own first, then lay it down see-through.
  const [x, y, w, h] = pose.o;
  const m = ctx.getTransform();
  const k = Math.min(1, Math.max(0.05, Math.hypot(m.a, m.b)));
  const pw = Math.max(1, Math.ceil(w * k));
  const ph = Math.max(1, Math.ceil(h * k));
  if (!scratch) scratch = makeCanvas(pw, ph);
  if (scratch.width < pw || scratch.height < ph) {
    scratch.width = Math.max(scratch.width, pw);
    scratch.height = Math.max(scratch.height, ph);
  }
  const g = scratch.getContext("2d") as Ctx;
  g.clearRect(0, 0, pw, ph);
  parts(g, x, y, k);
  ctx.globalAlpha = alpha;
  ctx.drawImage(scratch, 0, 0, pw, ph, x, y, w, h);
  ctx.globalAlpha = 1;
}

/**
 * Draws the pet in `box` (its middle and height in canvas pixels). `look` is where the cursor is
 * on the canvas (or null), which the head turns toward.
 */
function drawPet(ctx: Ctx, art: Art, box: Box, t: number, look: Look) {
  const s = box.h / VB_H;
  const left = box.cx - (VB_W / 2) * s;
  const top = box.cy - (VB_H / 2) * s;
  const head = { x: left + HEAD.x * s, y: top + HEAD.y * s };
  const dead = box.h * 0.2;

  const key = ctx.canvas as object;
  const sim = advance(sims.get(key) ?? fresh(t, poseFor(look, head, dead)), t, look, head, dead);
  sims.set(key, sim);

  const since = t - sim.changedAt;
  const [sx, sy, ss] = since >= 0 && since < SHAKE ? shakeAt(since / SHAKE) : [0, 0, 1];
  const p = sim.wag;
  const wag = -7 + 16 * easeInOut(p < 0.5 ? p * 2 : 2 - p * 2);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(left, top);
  ctx.scale(s, s);

  // Ground shadow.
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.translate(590, 1384);
  ctx.scale(ss, ss);
  ctx.drawImage(art.shadow, -460, -94, 920, 188);
  ctx.restore();

  ctx.translate(sx, sy);

  ctx.save();
  ctx.translate(TAIL_PIVOT.x, TAIL_PIVOT.y);
  ctx.rotate((wag * Math.PI) / 180);
  ctx.translate(-TAIL_PIVOT.x, -TAIL_PIVOT.y);
  ctx.drawImage(art.tail, ...TAIL);
  ctx.restore();

  ctx.drawImage(art.body, ...BODY);

  if (sim.prev && since >= 0 && since < FADE_KEEP) drawHead(ctx, art, sim.prev, sim, 1);
  const fade = since >= 0 && since < FADE ? easeInOut(since / FADE) : 1;
  drawHead(ctx, art, sim.cur, sim, fade);

  ctx.restore();
}

export const DEFAULT_PET: PetSettings = { show: true, x: 0.86, y: 0.76, size: 220 };

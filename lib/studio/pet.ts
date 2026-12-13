// The pet: a cartoon golden retriever puppy that sits on top of a Studio video and turns its
// head and eyes toward the cursor, blinks and wags. Only some accounts have it (lib/pet-access.ts);
// the editor loads this file for them alone, so nobody else downloads it or pays for it.
//
// The drawing is split into layers (tail, body, ears, head, face, eyes...) that are turned into
// images once. Each video frame then just places those images, moved a little for where the
// puppy looks, which is cheap enough for playback and export.

import type { PetSettings } from "@/lib/studio/project";
import { setPetDrawer } from "@/lib/studio/render";

const VB_W = 400;
const VB_H = 450;
/** Pixels each layer is drawn at (sharp up to about this height on screen). */
const RES_H = 700;

const STYLE = `<style>.ol{stroke:#8f5424;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}</style>`;
const DEFS = `<defs>
<radialGradient id="gHead" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#f9d08c"/><stop offset=".6" stop-color="#e9a750"/><stop offset="1" stop-color="#c8812f"/></radialGradient>
<radialGradient id="gBody" cx=".5" cy=".22" r=".85"><stop offset="0" stop-color="#f4c47c"/><stop offset=".6" stop-color="#e09a47"/><stop offset="1" stop-color="#b8722b"/></radialGradient>
<linearGradient id="gEar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d2893a"/><stop offset="1" stop-color="#a5601f"/></linearGradient>
<radialGradient id="gCream" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="#fff6e4"/><stop offset=".7" stop-color="#f9e0b5"/><stop offset="1" stop-color="#ebc68e"/></radialGradient>
<radialGradient id="gNose" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#6a4530"/><stop offset=".55" stop-color="#2a170e"/><stop offset="1" stop-color="#120804"/></radialGradient>
<radialGradient id="gIris" cx=".5" cy=".58" r=".6"><stop offset=".35" stop-color="#1c0c05"/><stop offset=".7" stop-color="#5a2e12"/><stop offset=".93" stop-color="#8f5221"/><stop offset="1" stop-color="#3a1a08"/></radialGradient>
<linearGradient id="gLid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".42" stop-color="#000" stop-opacity="0"/></linearGradient>
<radialGradient id="gBlush"><stop offset="0" stop-color="#ff8c8c"/><stop offset="1" stop-color="#ff8c8c" stop-opacity="0"/></radialGradient>
<linearGradient id="gTail" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#c47c32"/><stop offset=".6" stop-color="#e6a754"/><stop offset="1" stop-color="#f7d498"/></linearGradient>
<filter id="bl6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="bl3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>`;

const EAR = `<path class="ol" fill="url(#gEar)" d="M140 112 C100 108 72 150 66 205 C62 240 66 268 78 286 C82 293 88 291 90 284 C94 295 103 297 106 288 C111 297 121 295 122 284 C132 270 140 240 146 205 C150 170 154 130 140 112Z"/>
<path d="M96 160 q-12 44 -8 98 M114 156 q-8 50 -2 112" fill="none" stroke="#7d4617" stroke-width="2.4" stroke-linecap="round" opacity=".45"/>
<path d="M104 140 q-12 30 -12 62" fill="none" stroke="#ecb46a" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>`;

const LAYERS = {
  tail: `<path class="ol" fill="url(#gTail)" d="M262 404 C300 400 326 372 334 332 C338 310 352 298 363 311 C376 326 368 360 354 384 C340 408 306 424 272 424Z"/>
<path d="M352 318 q10 6 12 18 M346 346 q10 6 10 18 M334 372 q10 4 10 16 M314 396 q10 4 8 14" fill="none" stroke="#fbe0ae" stroke-width="2.2" stroke-linecap="round"/>`,
  body: `<path class="ol" fill="url(#gBody)" d="M140 262 C118 290 110 320 108 350 C88 366 82 400 96 424 C106 440 140 443 200 443 C260 443 294 440 304 424 C318 400 312 366 292 350 C290 320 282 290 260 262Z"/>
<path d="M112 354 C130 364 140 386 134 414 M288 354 C270 364 260 386 266 414" fill="none" stroke="#a9682a" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
<path d="M118 300 q-4 8 -2 16 M124 290 q-6 10 -4 20 M282 300 q4 8 2 16 M276 290 q6 10 4 20" fill="none" stroke="#b8732e" stroke-width="2" stroke-linecap="round" opacity=".6"/>
<path class="ol" fill="url(#gCream)" d="M78 434 C78 420 124 418 126 432 C128 444 80 446 78 434Z"/>
<path class="ol" fill="url(#gCream)" d="M322 434 C322 420 276 418 274 432 C272 444 320 446 322 434Z"/>
<path fill="url(#gCream)" d="M146 264 C170 258 230 258 254 264 C252 288 246 300 240 312 C250 318 242 330 234 328 C238 342 226 350 218 342 C218 360 208 368 200 380 C192 368 182 360 182 342 C174 350 162 342 166 328 C158 330 150 318 160 312 C154 300 148 288 146 264Z"/>
<path d="M180 292 q6 10 4 22 M200 290 q4 12 0 26 M220 292 q-6 10 -4 22 M190 330 q5 8 3 16 M210 330 q-5 8 -3 16" fill="none" stroke="#e5bf86" stroke-width="2.2" stroke-linecap="round"/>
<path class="ol" fill="url(#gBody)" d="M159 330 C157 316 196 314 195 328 C197 360 192 392 192 418 C192 430 162 430 162 418 C162 392 157 360 159 330Z"/>
<path class="ol" fill="url(#gBody)" d="M205 328 C204 314 243 316 241 330 C243 360 238 392 238 418 C238 430 208 430 208 418 C208 392 203 360 205 328Z"/>
<path d="M164 350 q-4 14 -2 30 M236 350 q4 14 2 30" fill="none" stroke="#b8732e" stroke-width="2" stroke-linecap="round" opacity=".55"/>
<path class="ol" fill="url(#gCream)" d="M150 424 C150 409 203 409 203 424 C203 440 150 440 150 424Z"/>
<path class="ol" fill="url(#gCream)" d="M197 424 C197 409 250 409 250 424 C250 440 197 440 197 424Z"/>
<path d="M166 426v10M177 424v13M188 426v10M212 426v10M223 424v13M234 426v10" stroke="#b98a52" stroke-width="2.2" stroke-linecap="round"/>
<ellipse cx="200" cy="288" rx="72" ry="15" fill="#7d4517" opacity=".32" filter="url(#bl6)"/>`,
  ears: `<g>${EAR}</g><g transform="matrix(-1 0 0 1 400 0)">${EAR}</g>`,
  head: `<path class="ol" fill="url(#gHead)" d="M200 88 C256 88 296 122 300 170 C302 190 300 206 296 218 C305 222 307 232 299 237 C303 245 297 253 288 251 C276 273 244 289 200 289 C156 289 124 273 112 251 C103 253 97 245 101 237 C93 232 95 222 104 218 C100 206 98 190 100 170 C104 122 144 88 200 88Z"/>
<path d="M150 104 q8 -4 16 -2 M232 102 q10 0 18 4 M128 130 q4 -8 10 -12 M272 130 q-4 -8 -10 -12 M116 200 q-6 10 -4 20 M284 200 q6 10 4 20" fill="none" stroke="#b8732e" stroke-width="2" stroke-linecap="round" opacity=".55"/>`,
  tuft: `<path fill="#f3c27a" class="ol" d="M182 96 C184 78 198 72 204 88 C208 74 224 76 220 96 C212 90 206 92 200 100 C194 92 188 92 182 96Z"/>`,
  face1: `<ellipse cx="160" cy="182" rx="30" ry="27" fill="#c47e35" opacity=".28" filter="url(#bl3)"/>
<ellipse cx="240" cy="182" rx="30" ry="27" fill="#c47e35" opacity=".28" filter="url(#bl3)"/>
<path d="M143 144 C149 133 166 131 175 139 M257 144 C251 133 234 131 225 139" fill="none" stroke="#fde3b2" stroke-width="7" stroke-linecap="round"/>`,
  eyeDark: `<circle cx="160" cy="180" r="23" fill="#1a0b04"/><circle cx="240" cy="180" r="23" fill="#1a0b04"/>`,
  iris: `<circle cx="160" cy="180" r="21" fill="url(#gIris)"/><circle cx="160" cy="181" r="11" fill="#0d0502"/>
<circle cx="240" cy="180" r="21" fill="url(#gIris)"/><circle cx="240" cy="181" r="11" fill="#0d0502"/>`,
  eyeTop: `<circle cx="160" cy="180" r="21.5" fill="url(#gLid)"/><circle cx="240" cy="180" r="21.5" fill="url(#gLid)"/>
<ellipse cx="152" cy="171" rx="7.5" ry="6.5" fill="#fff"/><circle cx="168" cy="189" r="3.2" fill="#fff"/><path d="M146 193 q14 8 28 0" stroke="#fff" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>
<ellipse cx="232" cy="171" rx="7.5" ry="6.5" fill="#fff"/><circle cx="248" cy="189" r="3.2" fill="#fff"/><path d="M226 193 q14 8 28 0" stroke="#fff" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>`,
  shut: `<path d="M140 182 q20 14 40 0 M220 182 q20 14 40 0" fill="none" stroke="#3a1f0e" stroke-width="4" stroke-linecap="round"/>`,
  face2: `<ellipse cx="128" cy="228" rx="22" ry="13" fill="url(#gBlush)" opacity=".35"/>
<ellipse cx="272" cy="228" rx="22" ry="13" fill="url(#gBlush)" opacity=".35"/>
<ellipse cx="200" cy="268" rx="26" ry="14" fill="#e6bf86"/>
<path fill="url(#gCream)" d="M200 206 C230 206 252 222 252 242 C252 262 230 270 212 264 C206 262 194 262 188 264 C170 270 148 262 148 242 C148 222 170 206 200 206Z"/>
<g fill="#c39462"><circle cx="171" cy="240" r="1.7"/><circle cx="164" cy="247" r="1.7"/><circle cx="175" cy="250" r="1.7"/><circle cx="229" cy="240" r="1.7"/><circle cx="236" cy="247" r="1.7"/><circle cx="225" cy="250" r="1.7"/></g>
<path fill="url(#gNose)" d="M180 224 C180 210 220 210 220 224 C220 238 208 246 200 248 C192 246 180 238 180 224Z"/>
<path d="M190 230 q4 -3 6 1 M210 230 q-4 -3 -6 1" stroke="#0a0402" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<ellipse cx="192" cy="218" rx="7.5" ry="3.3" fill="#fff" opacity=".55"/>
<path d="M200 248v7M200 255c-5 9-16 9-22 2M200 255c5 9 16 9 22 2" fill="none" stroke="#3a2418" stroke-width="3" stroke-linecap="round"/>`,
};

type Layer = keyof typeof LAYERS;
type Art = Record<Layer, ImageBitmap>;

async function rasterize(body: string): Promise<ImageBitmap> {
  const w = Math.round((RES_H * VB_W) / VB_H);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${RES_H}" viewBox="0 0 ${VB_W} ${VB_H}">${STYLE}${DEFS}${body}</svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  return createImageBitmap(img);
}

let loading: Promise<void> | null = null;

/** Turns the layers into images once, then lets the renderer draw the pet. */
export function loadPet(): Promise<void> {
  loading ??= (async () => {
    const keys = Object.keys(LAYERS) as Layer[];
    const images = await Promise.all(keys.map((k) => rasterize(LAYERS[k])));
    const art = Object.fromEntries(keys.map((k, i) => [k, images[i]])) as Art;
    setPetDrawer((ctx, box, t, look) => drawPet(ctx, art, box, t, look));
  })();
  return loading;
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** Blinks every few seconds (sometimes twice), the same at every playback and in the export. */
function blinking(t: number) {
  const a = t % 4.3;
  const b = t % 13.1;
  return a < 0.13 || (b > 0.32 && b < 0.45);
}

/**
 * Draws the pet in `box` (its middle and height in canvas pixels). `look` is where the cursor is
 * on the canvas (or null), which the head and eyes turn toward.
 */
function drawPet(ctx: Ctx, art: Art, box: { cx: number; cy: number; h: number }, t: number, look: { x: number; y: number } | null) {
  const s = box.h / VB_H;
  // Where it looks: -1..1 across, from the middle of its face toward the cursor.
  const faceX = box.cx;
  const faceY = box.cy + (180 - VB_H / 2) * s;
  const span = Math.max(box.h * 2.2, 200);
  const hx = look ? clamp((look.x - faceX) / span) : 0;
  const hy = look ? clamp((look.y - faceY) / span) : 0;
  const put = (layer: Layer) => ctx.drawImage(art[layer], 0, 0, VB_W, VB_H);

  ctx.save();
  ctx.translate(box.cx, box.cy);
  ctx.scale(s, s);
  ctx.translate(-VB_W / 2, -VB_H / 2);

  // Tail: wags about once a second.
  ctx.save();
  ctx.translate(270, 410);
  ctx.rotate(((1 - 13 * Math.cos(t * 2 * Math.PI)) * Math.PI) / 180);
  ctx.translate(-270, -410);
  put("tail");
  ctx.restore();

  put("body");

  // Head: moves and tilts toward the cursor; the face, tuft and ears move a little more or less.
  ctx.save();
  ctx.translate(hx * 7, hy * 5);
  ctx.translate(200, 285);
  ctx.rotate((hx * 5 * Math.PI) / 180);
  ctx.translate(-200, -285);
  ctx.save();
  ctx.translate(-hx * 4, -hy * 2);
  put("ears");
  ctx.restore();
  put("head");
  ctx.save();
  ctx.translate(hx * 8, hy * 3);
  put("tuft");
  ctx.restore();
  ctx.save();
  ctx.translate(hx * 12, hy * 8);
  put("face1");
  if (blinking(t)) put("shut");
  else {
    put("eyeDark");
    ctx.save();
    ctx.beginPath();
    ctx.arc(160, 180, 21.5, 0, Math.PI * 2);
    ctx.arc(240, 180, 21.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(hx * 5, hy * 5);
    put("iris");
    ctx.restore();
    put("eyeTop");
  }
  put("face2");
  ctx.restore();
  ctx.restore();

  ctx.restore();
}

export const DEFAULT_PET: PetSettings = { show: true, x: 0.86, y: 0.76, size: 220 };

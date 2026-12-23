// A small animated GIF encoder for the email preview (lib/email-preview.ts). One palette for the
// whole GIF, and pixels that haven't changed since the last frame are left transparent, which
// keeps screen recordings small.

export type GifFrame = { rgba: Uint8ClampedArray; delayMs: number };

const COLORS = 255; // index 255 is "unchanged"
const CLEAR = 255;
const key15 = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

/** Median cut over a 15-bit histogram: the colours that cover these frames best. */
function makePalette(frames: GifFrame[]): number[][] {
  const count = new Uint32Array(32768);
  for (const { rgba } of frames) for (let i = 0; i < rgba.length; i += 8) count[key15(rgba[i], rgba[i + 1], rgba[i + 2])]++;
  const used: number[] = [];
  for (let k = 0; k < count.length; k++) if (count[k]) used.push(k);
  const channel = (k: number, c: number) => (k >> (10 - c * 5)) & 31;
  type Box = { keys: number[]; total: number; axis: number; range: number };
  const box = (keys: number[]): Box => {
    let axis = 0;
    let range = -1;
    let total = 0;
    for (const k of keys) total += count[k];
    for (let c = 0; c < 3; c++) {
      let lo = 31;
      let hi = 0;
      for (const k of keys) {
        const v = channel(k, c);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      if (hi - lo > range) [axis, range] = [c, hi - lo];
    }
    return { keys, total, axis, range };
  };
  const boxes = [box(used)];
  while (boxes.length < COLORS) {
    let pick = -1;
    let best = 0;
    boxes.forEach((b, i) => {
      const score = b.keys.length > 1 ? b.range * Math.sqrt(b.total) : 0;
      if (score > best) [pick, best] = [i, score];
    });
    if (pick < 0) break;
    const { keys, total, axis } = boxes[pick];
    keys.sort((a, b) => channel(a, axis) - channel(b, axis));
    let sum = 0;
    let cut = 1;
    for (; cut < keys.length; cut++) {
      sum += count[keys[cut - 1]];
      if (sum >= total / 2) break;
    }
    cut = Math.min(cut, keys.length - 1);
    boxes.splice(pick, 1, box(keys.slice(0, cut)), box(keys.slice(cut)));
  }
  const wide = (v: number) => (v << 3) | (v >> 2);
  return boxes.map(({ keys, total }) => {
    const sum = [0, 0, 0];
    for (const k of keys) for (let c = 0; c < 3; c++) sum[c] += wide(channel(k, c)) * count[k];
    return sum.map((v) => Math.round(v / Math.max(1, total)));
  });
}

/** GIF's LZW, 8-bit codes, in blocks of up to 255 bytes. */
function lzw(pixels: Uint8Array, out: number[]) {
  const CLEAR_CODE = 256;
  const END = 257;
  out.push(8);
  let block: number[] = [];
  let bits = 0;
  let held = 0;
  let size = 9;
  const flush = () => {
    out.push(block.length);
    for (const b of block) out.push(b);
    block = [];
  };
  const write = (code: number) => {
    held |= code << bits;
    bits += size;
    while (bits >= 8) {
      block.push(held & 255);
      held >>>= 8;
      bits -= 8;
      if (block.length === 255) flush();
    }
  };
  let table = new Map<number, number>();
  let next = 258;
  write(CLEAR_CODE);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const k = (prefix << 8) | pixels[i];
    const found = table.get(k);
    if (found !== undefined) {
      prefix = found;
      continue;
    }
    write(prefix);
    if (next < 4096) {
      if (next === 1 << size && size < 12) size++;
      table.set(k, next++);
    } else {
      write(CLEAR_CODE);
      table = new Map();
      next = 258;
      size = 9;
    }
    prefix = pixels[i];
  }
  write(prefix);
  if (next === 1 << size && size < 12) size++;
  write(END);
  if (bits > 0) block.push(held & 255);
  if (block.length) flush();
  out.push(0);
}

export function encodeGif(width: number, height: number, frames: GifFrame[]): Uint8Array<ArrayBuffer> {
  const palette = makePalette(frames);
  const cache = new Int16Array(32768).fill(-1);
  const nearest = (r: number, g: number, b: number) => {
    const k = key15(r, g, b);
    if (cache[k] >= 0) return cache[k];
    let best = 0;
    let distance = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const [pr, pg, pb] = palette[i];
      const d = (pr - r) ** 2 * 3 + (pg - g) ** 2 * 6 + (pb - b) ** 2;
      if (d < distance) [best, distance] = [i, d];
    }
    return (cache[k] = best);
  };

  const parts: Uint8Array[] = [];
  const u16 = (v: number) => [v & 255, (v >> 8) & 255];
  const head = [...new TextEncoder().encode("GIF89a"), ...u16(width), ...u16(height), 0xf7, 0, 0];
  for (let i = 0; i < 256; i++) head.push(...(palette[i] ?? [0, 0, 0]));
  head.push(0x21, 0xff, 11, ...new TextEncoder().encode("NETSCAPE2.0"), 3, 1, 0, 0, 0); // loop forever
  parts.push(Uint8Array.from(head));

  const shown = new Uint8ClampedArray(width * height * 4);
  frames.forEach(({ rgba, delayMs }, n) => {
    const pixels = new Uint8Array(width * height);
    for (let p = 0, i = 0; p < pixels.length; p++, i += 4) {
      const [r, g, b] = [rgba[i], rgba[i + 1], rgba[i + 2]];
      if (n > 0 && Math.abs(r - shown[i]) + Math.abs(g - shown[i + 1]) + Math.abs(b - shown[i + 2]) < 24) {
        pixels[p] = CLEAR;
        continue;
      }
      pixels[p] = nearest(r, g, b);
      shown[i] = r;
      shown[i + 1] = g;
      shown[i + 2] = b;
    }
    // Keep the last picture and draw only what changed on top of it.
    const out = [0x21, 0xf9, 4, n > 0 ? 0x05 : 0x04, ...u16(Math.round(delayMs / 10)), n > 0 ? CLEAR : 0, 0];
    out.push(0x2c, 0, 0, 0, 0, ...u16(width), ...u16(height), 0);
    lzw(pixels, out);
    parts.push(Uint8Array.from(out));
  });
  parts.push(Uint8Array.of(0x3b));

  const file = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) {
    file.set(p, at);
    at += p.length;
  }
  return file;
}

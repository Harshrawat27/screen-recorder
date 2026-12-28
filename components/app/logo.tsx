"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
import { TONES, toneOf } from "@/lib/page-theme";

// Choosing an organization's logo: in the "New organization" popup and in General settings. And the
// logo of a video page, in "Customize page".

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SIDE = 256;
/** On a video page a wide logo has to stay sharp (lib/page-look.ts). */
const PAGE_SIDE = 512;
/** What the server takes (lib/organizations.ts), with room to spare. */
const MAX_BYTES = 280 * 1024;

const encode = (canvas: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));

const UNREADABLE = "We couldn’t open that picture. Try another one.";
type Area = { x: number; y: number; width: number; height: number };

async function openPicture(file: Blob) {
  if (!TYPES.includes(file.type)) throw new Error("Use a PNG, JPG or WebP.");
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new Error(UNREADABLE);
  return picture;
}

/** `area` of a picture on a canvas, at most `side` px on its longer side. */
function drawn(picture: ImageBitmap, area: Area, side: number) {
  const scale = Math.min(1, side / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(area.width * scale));
  canvas.height = Math.max(1, Math.round(area.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error(UNREADABLE);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

/** Makes a picture small enough to show on every page: at most 256 px on its longer side, all of it kept. */
export const shrinkLogo = async (file: File): Promise<Blob> => (await shrink(await openPicture(file), null, MAX_SIDE)).blob;

async function shrink(picture: ImageBitmap, area: Area | null, longest: number): Promise<{ blob: Blob; canvas: HTMLCanvasElement }> {
  let side = longest;
  for (;;) {
    const { canvas } = drawn(picture, area ?? { x: 0, y: 0, width: picture.width, height: picture.height }, side);
    // Safari can't write WebP and answers with a PNG instead, which is fine too.
    const small = await encode(canvas, "image/webp", 0.92);
    if (small && small.size <= MAX_BYTES) return { blob: small, canvas };
    if (side <= 64) throw new Error("We couldn’t use that picture. Try another one.");
    side /= 2;
  }
}

export type NewLogo = { blob: Blob; width: number; height: number; tones: number[] | null };

/**
 * A logo for a video page: at most 512 px, without the empty edge many see-through logos have, which
 * would make them tiny there. For a see-through one also how light its ink is, so it gets a plate
 * where it would get lost (lib/page-theme.ts).
 */
export async function pageLogo(file: Blob): Promise<NewLogo> {
  const picture = await openPicture(file);
  const whole = { x: 0, y: 0, width: picture.width, height: picture.height };
  const look = drawn(picture, whole, PAGE_SIDE);
  const { width, height } = look.canvas;
  const { data } = look.context.getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) throw new Error("That picture is empty. Try another one.");
  const part = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };

  const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const ink = new Array<number>(TONES).fill(0);
  let solid = 0;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      solid++;
      ink[toneOf(0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2]))]++;
    }
  }
  // Round corners aren't see-through: a third of it has to be. Such a mark has its own background.
  const clear = 1 - solid / (part.width * part.height) > 0.33;

  const scale = picture.width / width;
  const area = { x: part.x * scale, y: part.y * scale, width: part.width * scale, height: part.height * scale };
  const { blob, canvas } = await shrink(picture, area, PAGE_SIDE);
  return { blob, width: canvas.width, height: canvas.height, tones: clear && solid ? ink.map((n) => Math.round((n / solid) * 100)) : null };
}

/** The hidden file field behind a button. `pick()` opens it. */
export function useLogoFile(onPick: (file: File) => void) {
  const field = useRef<HTMLInputElement>(null);
  return {
    pick: () => field.current?.click(),
    field: (
      <input
        ref={field}
        type="file"
        accept={TYPES.join(",")}
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    ),
  };
}

/**
 * Takes a picture dropped anywhere in a popup. The library behind takes dropped videos and shows
 * so as soon as a file is over the page, so nothing of the drag may reach it from here.
 */
export function useLogoDrop(onPick: (file: File) => void) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const take = (e: React.DragEvent, now: number) => {
    e.preventDefault();
    e.stopPropagation();
    depth.current = Math.max(0, now);
    setOver(depth.current > 0);
  };
  return {
    over,
    area: {
      onDragEnter: (e: React.DragEvent) => take(e, depth.current + 1),
      onDragLeave: (e: React.DragEvent) => take(e, depth.current - 1),
      onDragOver: (e: React.DragEvent) => e.preventDefault(),
      onDrop: (e: React.DragEvent) => {
        take(e, 0);
        const file = e.dataTransfer.files[0];
        if (file) onPick(file);
      },
    },
  };
}

/** The dashed place to drop a logo. `over`: a file is being held over the popup. */
export function LogoDrop({ onPick, over }: { onPick: (file: File) => void; over: boolean }) {
  const { pick, field } = useLogoFile(onPick);
  return (
    <div className={`flex flex-col items-center rounded-card border-[1.5px] border-dashed px-5 py-6 text-center ${over ? "border-text bg-sunken" : "border-control"}`}>
      <Icon name="image" size={20} className="text-muted" />
      <span className="mb-3 mt-2.5 font-medium">Drop a logo here</span>
      <button type="button" onClick={pick} className={btn("secondary", "sm")}>
        Choose a file
      </button>
      {field}
    </div>
  );
}

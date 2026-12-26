"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";

// Choosing an organization's logo: in the "New organization" popup and in General settings.

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SIDE = 256;
/** What the server takes (lib/organizations.ts), with room to spare. */
const MAX_BYTES = 280 * 1024;

const encode = (canvas: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));

/** Makes a picture small enough to show on every page: at most 256 px on its longer side, all of it kept. */
export async function shrinkLogo(file: File): Promise<Blob> {
  if (!TYPES.includes(file.type)) throw new Error("Use a PNG, JPG or WebP.");
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new Error("We couldn’t open that picture. Try another one.");
  let side = MAX_SIDE;
  for (;;) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("We couldn’t open that picture. Try another one.");
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    // Safari can't write WebP and answers with a PNG instead, which is fine too.
    const small = await encode(canvas, "image/webp", 0.92);
    if (small && small.size <= MAX_BYTES) return small;
    if (side <= 64) throw new Error("We couldn’t use that picture. Try another one.");
    side /= 2;
  }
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

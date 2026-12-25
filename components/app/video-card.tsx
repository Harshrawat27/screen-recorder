"use client";

import { VideoThumb } from "@/components/video-thumb";

// The picture first: a video in a grid is its picture, its name and one quiet line. No box around
// it. Used by the library, Recent, Watch later and On this device.

export const videoGrid = "grid grid-cols-[repeat(auto-fill,minmax(min(248px,100%),1fr))] gap-x-5 gap-y-7";

/** Buttons that sit on a picture. */
export const onPicture = "inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] bg-[rgb(14_14_14/0.82)] text-small font-medium text-white transition-colors duration-75 hover:bg-black data-popup-open:bg-black";
/** Where they sit: the top right, on hover; always on touch screens. */
export const pictureActions =
  "absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity duration-75 group-hover:opacity-100 group-focus-within:opacity-100 has-[[data-popup-open]]:opacity-100 [@media(hover:none)]:opacity-100";

const label = "absolute rounded-[6px] bg-[rgb(14_14_14/0.82)] px-1.5 py-0.5 text-xs font-medium text-white";

export function Picture({ src, length, tag, className = "", children }: { src: string | null; length?: string | null; tag?: React.ReactNode; className?: string; children?: React.ReactNode }) {
  return (
    <span className={`relative block aspect-video overflow-hidden rounded-card bg-stage ${className}`}>
      {src && <VideoThumb src={src} />}
      {children}
      {/* A hairline, so a white picture still has an edge. */}
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/8 dark:ring-white/10" />
      {tag && <span className={`${label} left-2 top-2`}>{tag}</span>}
      {length && <span className={`${label} tabular bottom-2 right-2`}>{length}</span>}
    </span>
  );
}

export const cardTitle = "mt-2.5 block truncate font-semibold hover:underline hover:underline-offset-2";
export const cardMeta = "tabular mt-0.5 flex items-center gap-3 truncate text-small text-faint";

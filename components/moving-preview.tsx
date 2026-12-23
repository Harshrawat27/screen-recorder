"use client";

import SilentLoop from "@/components/silent-loop";

// Before anyone presses play, the share page shows a few silent seconds of the video on a loop
// instead of a still picture. It's the real video (sharp at any size), in its own player on top of
// the main one, so views, comments and captions only react to the real play.

export function MovingPreview({ src, start, end, onPlay }: { src: string; start: number; end: number; onPlay: () => void }) {
  return (
    <button type="button" onClick={onPlay} aria-label="Play the video" className="group absolute inset-0 size-full cursor-pointer">
      <SilentLoop src={src} start={start} end={end} />
      <span className="absolute left-1/2 top-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/80 text-white transition-transform group-hover:scale-105 motion-reduce:transition-none">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="ml-1 size-8">
          <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" />
        </svg>
      </span>
    </button>
  );
}

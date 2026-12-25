"use client";

import { Icon } from "@/components/app/icon";
import SilentLoop from "@/components/silent-loop";

// Before anyone presses play, the share page shows a few silent seconds of the video on a loop
// instead of a still picture. It's the real video (sharp at any size), in its own player on top of
// the main one, so views, comments and captions only react to the real play.

export function MovingPreview({ src, start, end, onPlay }: { src: string; start: number; end: number; onPlay: () => void }) {
  return (
    <button type="button" onClick={onPlay} aria-label="Play the video" className="group absolute inset-0 size-full cursor-pointer">
      <SilentLoop src={src} start={start} end={end} />
      <span className="absolute left-1/2 top-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[rgb(14_14_14/0.82)] text-white transition-colors group-hover:bg-black">
        <Icon name="play" size={28} className="ml-[3px] fill-current" />
      </span>
    </button>
  );
}

"use client";

import Hls from "hls.js";
import { useEffect, useRef, useState } from "react";

// Before anyone presses play, the share page shows a few silent seconds of the video on a loop
// instead of a still picture. It's the real video (sharp at any size), in its own player on top of
// the main one, so views, comments and captions only react to the real play.

export function MovingPreview({ src, start, end, onPlay }: { src: string; start: number; end: number; onPlay: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    // Less motion, or saving data: the still picture and the play button are enough.
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const loop = () => {
      if (video.currentTime >= end || video.ended) {
        video.currentTime = start;
        void video.play().catch(() => {});
      }
    };
    const shown = () => setMoving(true);
    video.addEventListener("timeupdate", loop);
    video.addEventListener("ended", loop);
    video.addEventListener("playing", shown);
    let hls: Hls | null = null;
    const begin = () => {
      if (!hls) video.currentTime = start;
      void video.play().catch(() => {});
    };
    if (Hls.isSupported()) {
      hls = new Hls({ startPosition: start, maxBufferLength: end - start, maxMaxBufferLength: end - start + 5 });
      hls.on(Hls.Events.MANIFEST_PARSED, begin);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        setMoving(false); // back to the still picture
        hls?.destroy();
      });
      hls.loadSource(src);
      hls.attachMedia(video);
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.addEventListener("loadedmetadata", begin);
      video.src = src;
    }
    return () => {
      video.removeEventListener("timeupdate", loop);
      video.removeEventListener("ended", loop);
      video.removeEventListener("playing", shown);
      video.removeEventListener("loadedmetadata", begin);
      if (hls) hls.destroy();
      else {
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [src, start, end]);

  return (
    <button type="button" onClick={onPlay} aria-label="Play the video" className="group absolute inset-0 size-full cursor-pointer">
      <video
        ref={ref}
        muted
        playsInline
        preload="auto"
        tabIndex={-1}
        aria-hidden
        className={`pointer-events-none absolute inset-0 size-full bg-stage transition-opacity duration-300 ${moving ? "opacity-100" : "opacity-0"}`}
      />
      <span className="absolute left-1/2 top-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/80 text-white transition-transform group-hover:scale-105 motion-reduce:transition-none">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="ml-1 size-8">
          <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" />
        </svg>
      </span>
    </button>
  );
}

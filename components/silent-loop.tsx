"use client";

import Hls from "hls.js";
import { useEffect, useRef, useState } from "react";

// A few silent seconds of a video on a loop: the moving preview on share pages and when pointing
// at a card in the library. It's a player of its own, so it never counts as a view. Invisible until
// it moves; if it can't play, whatever is behind it simply stays.

export default function SilentLoop({ src, start, end, onMoving }: { src: string; start: number; end: number; onMoving?: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [moving, setMoving] = useState(false);
  const onMovingRef = useRef(onMoving);
  useEffect(() => {
    onMovingRef.current = onMoving;
  });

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
    const shown = () => {
      setMoving(true);
      onMovingRef.current?.();
    };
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
    <video
      ref={ref}
      muted
      playsInline
      preload="auto"
      tabIndex={-1}
      aria-hidden
      className={`pointer-events-none absolute inset-0 size-full bg-stage transition-opacity duration-300 ${moving ? "opacity-100" : "opacity-0"}`}
    />
  );
}

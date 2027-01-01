"use client";

import { useEffect, useRef, useState } from "react";

/** True once the element is close to the screen (and from then on), so a clip only loads when someone is about to see it. */
export function useNear(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "1000px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [ref]);
  return near;
}

/** A silent looping clip that loads when it's near the screen and plays while it's on it. */
export function NearClip({ src, still, label, className }: { src: string; still: string; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const near = useNear(ref);
  useEffect(() => {
    const video = ref.current;
    if (!video || !near) return;
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    seen.observe(video);
    return () => seen.disconnect();
  }, [near]);
  return <video ref={ref} src={near ? src : undefined} poster={still} muted loop playsInline preload="auto" disablePictureInPicture aria-label={label} className={className} />;
}

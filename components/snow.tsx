"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// Light snow over the whole site for the holidays. Turns itself off after SNOW_UNTIL. It never
// catches clicks, stops while the tab is hidden, and doesn't run for people who ask for less
// motion. Only on the website: not on shared videos, folders and embeds (those are our customers' pages), and
// not in the app (dashboard, editors, sign in, setup).

const SNOW_UNTIL = Date.parse("2027-01-07T00:00:00+05:30");
const SKIP = [/^\/v\//, /^\/f\//, /^\/embed\//, /^\/studio/, /^\/editor/, /^\/record/, /^\/dashboard/, /^\/onboarding/, /^\/login/, /^\/join/, /^\/auth/, /^\/extension\/connect/, /^\/mac\/(connect|thanks)/, /^\/appsumo/, /^\/v$/];

type Flake = { x: number; y: number; r: number; speed: number; drift: number; phase: number; alpha: number };

export function Snow() {
  const pathname = usePathname() ?? "/";
  const ref = useRef<HTMLCanvasElement | null>(null);
  const off = SKIP.some((re) => re.test(pathname));

  useEffect(() => {
    if (off || Date.now() > SNOW_UNTIL) return;
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    const make = (top = false): Flake => ({
      x: Math.random() * w,
      y: top ? -10 : Math.random() * h,
      r: 0.8 + Math.random() * 2.2,
      speed: 0.25 + Math.random() * 0.75,
      drift: 0.2 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55,
    });
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // About one flake per 14,000 px², up to 140: light, never a blizzard.
      const count = Math.min(140, Math.round((w * h) / 14000));
      flakes = Array.from({ length: count }, () => make());
    };
    resize();
    window.addEventListener("resize", resize);

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      // White on the dark theme; a soft blue-grey on the light one, so the flakes still show.
      const dark = document.documentElement.dataset.theme === "dark";
      const color = dark ? "255,255,255" : "148,163,184";
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += 0.01 * dt;
        f.x += Math.sin(f.phase) * f.drift * 0.5 * dt;
        if (f.y > h + 10) Object.assign(f, make(true));
        if (f.x > w + 10) f.x = -10;
        if (f.x < -10) f.x = w + 10;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color},${dark ? f.alpha : f.alpha * 0.8})`;
        ctx.fill();
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const visibility = () => (document.hidden ? cancelAnimationFrame(frame) : start());
    document.addEventListener("visibilitychange", visibility);
    start();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [off]);

  if (off) return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60] size-full motion-reduce:hidden" />;
}

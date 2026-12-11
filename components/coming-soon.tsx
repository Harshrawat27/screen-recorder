"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark, buttonClass } from "@/components/ui";

// The /coming-soon page: blank at first; after DELAY a card pops up with "Coming soon" while two
// party poppers burst confetti from the bottom corners, like after a payment. Pressing the card
// bursts it again.

/** How long the page stays blank before the card and the confetti. */
const DELAY = 10_000;

const COLORS = ["#F35733", "#FFB547", "#3B82F6", "#22C55E", "#A855F7", "#EC4899", "#FACC15"];

type Piece = { x: number; y: number; vx: number; vy: number; r: number; spin: number; w: number; h: number; color: string; life: number; round: boolean };

function useConfetti() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pieces = useRef<Piece[]>([]);
  const frame = useRef(0);

  const run = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    cancelAnimationFrame(frame.current);
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== innerWidth * dpr || canvas.height !== innerHeight * dpr) {
        canvas.width = innerWidth * dpr;
        canvas.height = innerHeight * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      pieces.current = pieces.current.filter((p) => p.life > 0 && p.y < innerHeight + 40);
      for (const p of pieces.current) {
        p.vy += 900 * dt; // gravity
        p.vx *= 1 - 1.6 * dt; // air
        p.vy *= 1 - 0.9 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.spin * dt;
        p.life -= dt;
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 0.6);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        // A flat piece of paper turning over: it gets thin and wide again.
        ctx.scale(1, Math.cos(p.r * 1.7));
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (pieces.current.length) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  /** Two poppers, from the bottom corners, aimed up and inward. */
  const burst = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const make = (fromLeft: boolean) => {
      const x = fromLeft ? 0 : innerWidth;
      const y = innerHeight;
      for (let i = 0; i < 110; i++) {
        const angle = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.7;
        const speed = 700 + Math.random() * 900;
        pieces.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 14,
          w: 6 + Math.random() * 6,
          h: 9 + Math.random() * 8,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          life: 3 + Math.random() * 1.5,
          round: Math.random() < 0.18,
        });
      }
    };
    make(true);
    make(false);
    run();
  }, [run]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return { canvasRef, burst };
}

export function ComingSoon() {
  const { canvasRef, burst } = useConfetti();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const open = setTimeout(() => setShown(true), DELAY);
    const pop = setTimeout(burst, DELAY + 200);
    return () => {
      clearTimeout(open);
      clearTimeout(pop);
    };
  }, [burst]);

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-16">
      {/* Dot grid, fading out towards the edges */}
      <div
        aria-hidden
        className={`absolute inset-0 -z-10 text-text transition-opacity duration-700 ${shown ? "opacity-[0.18]" : "opacity-0"}`}
        style={{
          backgroundImage: "radial-gradient(currentColor 1.2px, transparent 1.3px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 60% 55% at 50% 50%, #000 20%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 60% 55% at 50% 50%, #000 20%, transparent 75%)",
        }}
      />

      <div
        role="dialog"
        aria-labelledby="coming-soon-title"
        aria-hidden={!shown}
        onClick={burst}
        className={`w-full max-w-md cursor-pointer rounded-[28px] border border-line bg-surface px-8 py-10 text-center shadow-pop transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none sm:px-10 sm:py-12 ${
          shown ? "translate-y-0 scale-100 opacity-100" : "translate-y-4 scale-90 opacity-0"
        }`}
      >
        <span className="mx-auto grid size-16 place-items-center rounded-[20px] bg-sunken">
          {/* A party popper */}
          <svg viewBox="0 0 32 32" className="size-9" aria-hidden>
            <path d="M5 27 11.5 10.5l10 10z" fill="#F35733" />
            <path d="M5 27l3.2-8.2 5 5z" fill="#FFB547" />
            <path d="M18 6c.5 2-.6 3.5-2.4 4" stroke="#3B82F6" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M26 14c-2-.4-3.6.6-4 2.4" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <circle cx="22.5" cy="7.5" r="1.6" fill="#A855F7" />
            <circle cx="26.5" cy="11" r="1.3" fill="#EC4899" />
            <circle cx="14" cy="5" r="1.2" fill="#FACC15" />
            <rect x="24" y="19" width="3" height="1.8" rx=".9" transform="rotate(-30 24 19)" fill="#3B82F6" />
          </svg>
        </span>
        <h1 id="coming-soon-title" className="mt-6 text-[44px] leading-none sm:text-[56px]" style={{ letterSpacing: "-0.03em" }}>
          Coming soon
        </h1>
        <p className="mx-auto mt-4 max-w-xs text-muted">We&rsquo;re putting the finishing touches on it. It&rsquo;s almost here.</p>
        <Link href="/" onClick={(e) => e.stopPropagation()} className={buttonClass("primary", "md", "mt-8")}>
          <LogoMark className="size-4" />
          Back to Showthrough
        </Link>
      </div>

      <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-50 size-full" />
    </main>
  );
}

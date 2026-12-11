"use client";

import { useEffect, useState } from "react";
import { MAC_LAUNCH } from "@/lib/pricing";

// Counts down to the Mac app's launch (one fixed moment for everyone, MAC_LAUNCH), then shows
// that it's live. The numbers appear once the page is running in the browser, so the server's
// and the browser's clocks never disagree.

type Labels = { d: string; h: string; m: string; s: string };
const EN: Labels = { d: "days", h: "hours", m: "minutes", s: "seconds" };
const SHORT: Labels = { d: "d", h: "h", m: "m", s: "s" };

function useLeft() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const end = Date.parse(MAC_LAUNCH);
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return left;
}

function parts(ms: number) {
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

const two = (n: number) => String(n).padStart(2, "0");

/** True once the Mac app is out (false on the server and before the first tick). */
export function useMacLive() {
  const left = useLeft();
  return left === 0;
}

/** The Mac section's big countdown: days, hours, minutes and seconds in boxes. */
export function MacCountdownBig({
  live = "The Mac app is live",
  labels = EN,
  timer = "Time until the Mac app launches",
}: {
  live?: string;
  labels?: Labels;
  timer?: string;
}) {
  const left = useLeft();
  if (left === 0)
    return (
      <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-text px-4 py-2 text-sm font-semibold text-canvas">
        <span className="size-2 rounded-full bg-[#22c55e]" />
        {live}
      </p>
    );
  const p = left === null ? null : parts(left);
  return (
    <div className="mt-8 flex justify-center gap-2.5 sm:gap-3" role="timer" aria-label={timer}>
      {(["d", "h", "m", "s"] as const).map((k) => (
        <div key={k} className="w-[4.6rem] rounded-[16px] border border-line bg-canvas py-3 text-center sm:w-24 sm:py-4">
          <p className="font-display text-[34px] leading-none tabular-nums sm:text-[44px]" style={{ letterSpacing: "-0.02em" }}>
            {p ? (k === "d" ? p.d : two(p[k])) : "–"}
          </p>
          <p className="mt-1.5 text-[12px] text-muted">{labels[k]}</p>
        </div>
      ))}
    </div>
  );
}

/** One line for the pricing cards: "Mac app launches in 6d 23h 59m 59s", then "Mac app is live". */
export function MacCountdownPill({ label, live, units = SHORT }: { label: string; live: string; units?: Labels }) {
  const left = useLeft();
  const p = left ? parts(left) : null;
  return (
    <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-[14px] font-medium shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <span className={`size-2 rounded-full ${left === 0 ? "bg-[#22c55e]" : "bg-[#F35733]"}`} />
      {left === 0 ? (
        live
      ) : (
        <>
          {label}
          <span className="tabular-nums font-semibold">
            {p ? `${p.d}${units.d} ${two(p.h)}${units.h} ${two(p.m)}${units.m} ${two(p.s)}${units.s}` : "–"}
          </span>
        </>
      )}
    </p>
  );
}

/** "Coming soon" until launch, then "Available now". */
export function MacTag({ soon = "Coming soon", available = "Available now" }: { soon?: string; available?: string }) {
  const live = useMacLive();
  return (
    <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-text shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <span className={`size-1.5 rounded-full ${live ? "bg-[#22c55e]" : "bg-[#F35733]"}`} />
      {live ? available : soon}
    </p>
  );
}

"use client";

import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui";
import { INDIA_SALE, INDIVIDUAL_PRICE, TEAM_PRICE } from "@/lib/pricing";
import { getRegion } from "@/lib/region";

// 30% off for visitors in India, until INDIA_SALE.ends: a bar above the navbar and a card above
// the pricing cards. Nothing shows until the server says the visitor is in India, so nobody
// elsewhere ever sees it, not even for a moment. Both disappear on their own when time is up.

const sale = (price: number) => (price * (1 - INDIA_SALE.percent / 100)).toFixed(2);
const two = (n: number) => String(n).padStart(2, "0");

/** Time left in the sale for a visitor in India, or null (not in India, not known yet, or over). */
function useIndiaSale() {
  const [india, setIndia] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    getRegion().then((region) => live && setIndia(region.country === "IN"));
    const end = Date.parse(INDIA_SALE.ends);
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  return india && left ? left : null;
}

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  return `${d}d ${two(Math.floor((s % 86400) / 3600))}h ${two(Math.floor((s % 3600) / 60))}m ${two(s % 60)}s`;
}

function CopyCode({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(INDIA_SALE.code).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      title="Copy the code"
      className={`rounded-[8px] border border-dashed px-2 py-0.5 font-mono font-semibold tracking-wider ${className}`}
    >
      {copied ? "Copied" : INDIA_SALE.code}
    </button>
  );
}

/** The bar above the navbar. Makes room for itself by growing the navbar's space (--promo-h). */
export function IndiaBar() {
  const left = useIndiaSale();
  useEffect(() => {
    const root = document.documentElement;
    if (left) root.style.setProperty("--promo-h", "40px");
    else root.style.removeProperty("--promo-h");
  }, [left]);
  if (!left) return null;
  return (
    <div className="flex h-10 items-center justify-center gap-x-3 overflow-hidden whitespace-nowrap bg-[#F35733] px-3 text-[13px] font-medium text-white sm:text-[14px]">
      <span>🇮🇳 {INDIA_SALE.percent}% off for India</span>
      <CopyCode className="hidden border-white/60 text-[12px] sm:inline-block" />
      <span className="tabular-nums opacity-90">ends in {clock(left)}</span>
      <a href={`/buy?code=${INDIA_SALE.code}`} className="hidden font-semibold underline underline-offset-2 md:inline">
        Get it
      </a>
    </div>
  );
}

/** The card above the pricing cards, with both plans at the sale price. */
export function IndiaPricingBanner() {
  const left = useIndiaSale();
  if (!left) return null;
  return (
    <div className="mx-auto mb-8 max-w-3xl rounded-[20px] border border-[#F35733]/40 bg-[#F35733]/[0.07] p-5 text-center sm:p-6">
      <p className="text-lg font-semibold">🇮🇳 {INDIA_SALE.percent}% off for India</p>
      <p className="mt-1 text-[15px] text-muted">
        Use <CopyCode className="mx-1 border-[#F35733]/50 text-[13px] text-text" /> at checkout. Ends in{" "}
        <span className="tabular-nums font-semibold text-text">{clock(left)}</span>
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <a href={`/buy?code=${INDIA_SALE.code}`} className={buttonClass("primary", "md")}>
          Individual for ${sale(INDIVIDUAL_PRICE)}
        </a>
        <a href={`/buy?plan=team&code=${INDIA_SALE.code}`} className={buttonClass("secondary", "md")}>
          Team for ${sale(TEAM_PRICE)}
        </a>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import {
  INDIVIDUAL_PRICE,
  TEAM_PRICE,
  WAS_PRICE,
  XMAS_SALE,
} from "@/lib/pricing";

// The Christmas sale bar above the navbar, until XMAS_SALE.ends, then gone. Everywhere: the plans'
// Christmas prices (no code). On /mac: 30% off the Mac app with XMAS30, applied by itself on Buy.

const two = (n: number) => String(n).padStart(2, "0");
function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  return `${d}d ${two(Math.floor((s % 86400) / 3600))}h ${two(Math.floor((s % 3600) / 60))}m ${two(s % 60)}s`;
}

// `mac`: the Mac app's page, where the sale is a code (30% off). Everywhere else: the plans' prices.
const COPY: Record<
  Locale,
  {
    plans: string;
    mac: string;
    ends: string;
    seePricing: string;
    get: string;
    copied: string;
    copy: string;
  }
> = {
  en: {
    plans: `Christmas sale: $${INDIVIDUAL_PRICE} and $${TEAM_PRICE}, then $${WAS_PRICE.individual} and $${WAS_PRICE.team}`,
    mac: `Christmas sale: ${XMAS_SALE.percent}% off the Mac app`,
    ends: "ends in",
    seePricing: "See pricing",
    get: "Get it",
    copied: "Copied",
    copy: "Copy the code",
  },
  de: {
    plans: `Weihnachtsangebot: ${INDIVIDUAL_PRICE} $ und ${TEAM_PRICE} $, danach ${WAS_PRICE.individual} $ und ${WAS_PRICE.team} $`,
    mac: `Weihnachtsangebot: ${XMAS_SALE.percent} % Rabatt auf die Mac-App`,
    ends: "endet in",
    seePricing: "Zu den Preisen",
    get: "Sichern",
    copied: "Kopiert",
    copy: "Code kopieren",
  },
  fr: {
    plans: `Offre de Noël : ${INDIVIDUAL_PRICE} $ et ${TEAM_PRICE} $, puis ${WAS_PRICE.individual} $ et ${WAS_PRICE.team} $`,
    mac: `Offre de Noël : -${XMAS_SALE.percent} % sur l’app Mac`,
    ends: "se termine dans",
    seePricing: "Voir les tarifs",
    get: "J’en profite",
    copied: "Copié",
    copy: "Copier le code",
  },
  ja: {
    plans: `クリスマスセール：$${INDIVIDUAL_PRICE}と$${TEAM_PRICE}（その後は$${WAS_PRICE.individual}と$${WAS_PRICE.team}）`,
    mac: `クリスマスセール：Macアプリが${XMAS_SALE.percent}%オフ`,
    ends: "終了まで",
    seePricing: "料金を見る",
    get: "購入する",
    copied: "コピーしました",
    copy: "コードをコピー",
  },
};

/** Time left in the sale, or null once it's over (and before the first tick, so nothing flashes). */
function useLeft() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const end = Date.parse(XMAS_SALE.ends);
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return left ? left : null;
}

/** The bar above the navbar. Makes room for itself by growing the navbar's space (--promo-h). */
export function XmasBar({
  locale = "en",
  mac = false,
}: {
  locale?: Locale;
  mac?: boolean;
}) {
  const left = useLeft();
  const [copied, setCopied] = useState(false);
  const t = COPY[locale] ?? COPY.en;
  useEffect(() => {
    const root = document.documentElement;
    if (left) root.style.setProperty("--promo-h", "40px");
    else root.style.removeProperty("--promo-h");
  }, [left]);
  if (!left) return null;
  return (
    <div className="flex h-10 items-center justify-center gap-x-3 overflow-hidden whitespace-nowrap bg-[#B3202C] px-3 text-[13px] font-medium text-white sm:text-[14px]">
      <span>🎄 {mac ? t.mac : t.plans}</span>
      {mac && (
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(XMAS_SALE.code).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          title={t.copy}
          className="hidden rounded-[8px] border border-dashed border-white/60 px-2 py-0.5 font-mono text-[12px] font-semibold tracking-wider sm:inline-block"
        >
          {copied ? t.copied : XMAS_SALE.code}
        </button>
      )}
      <span className="tabular-nums opacity-90">
        {t.ends} {clock(left)}
      </span>
      <a
        href={mac ? "/buy?plan=mac" : "/pricing"}
        className="hidden font-semibold underline underline-offset-2 md:inline"
      >
        {mac ? t.get : t.seePricing}
      </a>
    </div>
  );
}

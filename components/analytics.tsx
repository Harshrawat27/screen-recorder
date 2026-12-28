"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { PostHog } from "posthog-js";
import { POSTHOG_KEY, POSTHOG_UI, untracked } from "@/lib/analytics";
import { getRegion } from "@/lib/region";
import { type Locale, localePath } from "@/lib/i18n";
import { ui } from "@/lib/i18n/ui";
import { ADS_ID, ADS_LABELS, type AdsConversion } from "@/lib/ads";

// PostHog in the browser, and the cookie banner.
//   Europe (EU, EEA, UK, Switzerland): nothing loads until the visitor chooses Allow.
//   Everyone else: it loads straight away; "Cookie settings" in the footer turns it off.
// The same choice covers the Google Ads tag (lib/ads.ts), which only measures which ads lead to
// signups and purchases: no remarketing, no ad personalisation.
// It never loads on shared video and folder pages (/v/..., /f/...). PostHog's code is fetched only when it's
// about to run, so it doesn't slow the first paint. Typing is hidden in session replays.

const CHOICE = "st_analytics"; // "yes" | "no", saved in this browser
const OPEN_SETTINGS = "showthrough:cookie-settings";

let ph: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;
let userId: string | null = null;

function saved(): "yes" | "no" | null {
  try {
    const v = localStorage.getItem(CHOICE);
    return v === "yes" || v === "no" ? v : null;
  } catch {
    return null;
  }
}

function save(choice: "yes" | "no") {
  try {
    localStorage.setItem(CHOICE, choice);
  } catch {}
}

/* ---------- Google Ads (conversion measurement only) ---------- */

type Gtag = (...args: unknown[]) => void;
let adsReady = false;
const pendingConversions: (() => void)[] = [];

function gtag(..._args: unknown[]) {
  const w = window as unknown as { dataLayer: unknown[]; gtag?: Gtag };
  w.dataLayer = w.dataLayer || [];
  // gtag.js reads the arguments object itself, as Google's snippet does.
  // eslint-disable-next-line prefer-rest-params
  w.dataLayer.push(arguments);
}

function startAds() {
  if (adsReady) return;
  adsReady = true;
  gtag("consent", "default", {
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  gtag("js", new Date());
  gtag("config", ADS_ID, { allow_ad_personalization_signals: false });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ADS_ID}`;
  document.head.appendChild(script);
  for (const send of pendingConversions.splice(0)) send();
}

function stopAds() {
  if (adsReady) gtag("consent", "update", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0].trim();
    if (name.startsWith("_gcl")) {
      document.cookie = `${name}=; Max-Age=0; path=/`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${location.hostname.replace(/^www\./, "")}`;
    }
  }
}

/**
 * Reports a conversion to Google Ads, once per `id` in this browser. Waits for consent: if the
 * visitor hasn't allowed cookies, nothing is sent.
 */
export function reportConversion(kind: AdsConversion, id: string, value?: { amount: number; currency: string }) {
  const label = ADS_LABELS[kind];
  if (!label) return;
  const key = `st_ads_${kind}_${id}`;
  try {
    if (localStorage.getItem(key)) return;
  } catch {}
  const send = () => {
    gtag("event", "conversion", {
      send_to: `${ADS_ID}/${label}`,
      transaction_id: id,
      ...(value ? { value: value.amount, currency: value.currency } : {}),
    });
    try {
      localStorage.setItem(key, "1");
    } catch {}
  };
  if (adsReady) send();
  else pendingConversions.push(send);
}

/** Fires one conversion when the page shows (see the dashboard). */
export function AdsConversionEvent({ kind, id, amount, currency }: { kind: AdsConversion; id: string; amount?: number; currency?: string }) {
  useEffect(() => {
    reportConversion(kind, id, amount !== undefined && currency ? { amount, currency } : undefined);
  }, [kind, id, amount, currency]);
  return null;
}

// Query parameters that carry private data and must never reach PostHog: Dodo's return URL
// (email, license_key), OAuth sign-in callbacks (code, state), AppSumo codes and invite tokens.
const PRIVATE_PARAMS = ["email", "license_key", "code", "state", "token", "key", "access_token", "id_token"];

/** A URL with the private parameters removed. Anything that isn't a URL comes back unchanged. */
function scrubUrl(value: string): string {
  if (!/^https?:\/\//.test(value) || !value.includes("?")) return value;
  try {
    const url = new URL(value);
    let changed = false;
    for (const name of PRIVATE_PARAMS) {
      if (url.searchParams.has(name)) {
        url.searchParams.delete(name);
        changed = true;
      }
    }
    return changed ? url.toString() : value;
  } catch {
    return value;
  }
}

/** Every URL in an event's properties (and the person properties it sets), scrubbed. */
function scrubProps(props: Record<string, unknown> | undefined) {
  if (!props) return;
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === "string") props[k] = scrubUrl(v);
    else if ((k === "$set" || k === "$set_once") && v && typeof v === "object") scrubProps(v as Record<string, unknown>);
  }
}

function start(): Promise<PostHog | null> {
  startAds();
  if (ph) {
    if (ph.has_opted_out_capturing()) ph.opt_in_capturing();
    return Promise.resolve(ph);
  }
  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(POSTHOG_KEY, {
        api_host: "/ingest",
        ui_host: POSTHOG_UI,
        defaults: "2026-01-30",
        person_profiles: "identified_only",
        session_recording: { maskAllInputs: true },
        // A visitor who moves on to a shared video stops being tracked there.
        before_send: (event) => {
          const url = event?.properties?.$current_url;
          if (typeof url === "string" && untracked(new URL(url, location.origin).pathname)) return null;
          if (event) {
            scrubProps(event.properties);
            scrubProps(event.$set as Record<string, unknown> | undefined);
            scrubProps(event.$set_once as Record<string, unknown> | undefined);
          }
          return event;
        },
      });
      if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
      if (userId) posthog.identify(userId);
      ph = posthog;
      return posthog;
    })
    .catch(() => null);
  return loading;
}

/** Starts PostHog once the page has loaded and the browser is idle, so it never competes with the first paint. */
function startWhenIdle() {
  const go = () => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => void start(), { timeout: 4000 });
    else setTimeout(() => void start(), 2000);
  };
  if (document.readyState === "complete") go();
  else window.addEventListener("load", go, { once: true });
}

function stop() {
  stopAds();
  if (ph) {
    ph.opt_out_capturing();
    ph.stopSessionRecording();
  }
  // Remove PostHog's cookie and saved data from this browser.
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0].trim();
    if (name.startsWith("ph_")) {
      document.cookie = `${name}=; Max-Age=0; path=/`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${location.hostname.replace(/^www\./, "")}`;
    }
  }
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("ph_")) localStorage.removeItem(key);
  } catch {}
}

/** Links this browser's visits to a signed-in account (by its internal id, never the email). */
export function AnalyticsIdentify({ id }: { id: string }) {
  useEffect(() => {
    userId = id;
    if (ph && !ph.has_opted_out_capturing()) ph.identify(id);
  }, [id]);
  return null;
}

/** Call on sign-out, so the next person on this computer starts fresh. */
export function resetAnalytics() {
  userId = null;
  ph?.reset();
}

/** "Cookie settings" in the footer: reopens the banner. */
export function CookieSettingsLink({ className, label = "Cookie settings" }: { className?: string; label?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_SETTINGS))}>
      {label}
    </button>
  );
}

export function Analytics({ locale = "en" }: { locale?: Locale } = {}) {
  const t = ui[locale].cookie;
  const pathname = usePathname();
  const [banner, setBanner] = useState(false);
  const skip = untracked(pathname);

  useEffect(() => {
    if (skip) return;
    const choice = saved();
    if (choice === "yes") return void startWhenIdle();
    if (choice === "no") return;
    let live = true;
    getRegion().then((region) => {
      if (!live) return;
      if (region.ask) setBanner(true);
      else startWhenIdle();
    });
    return () => {
      live = false;
    };
  }, [skip]);

  useEffect(() => {
    const open = () => setBanner(true);
    window.addEventListener(OPEN_SETTINGS, open);
    return () => window.removeEventListener(OPEN_SETTINGS, open);
  }, []);

  if (!banner) return null;

  const choose = (choice: "yes" | "no") => {
    save(choice);
    setBanner(false);
    if (choice === "yes" && !skip) start();
    else if (choice === "no") stop();
  };

  return (
    <div
      role="dialog"
      aria-label={t.settings}
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-md overflow-y-auto rounded-card border border-line bg-surface p-4 text-sm shadow-pop sm:left-auto sm:right-5 sm:bottom-5"
    >
      <p className="leading-relaxed text-muted">
        {t.text}{" "}
        <Link href={`${localePath(locale, "/privacy")}#analytics`} className="font-medium text-text underline underline-offset-2">
          {t.privacy}
        </Link>
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => choose("no")}
          className="h-9 rounded-control px-3.5 font-semibold text-muted transition-colors hover:bg-sunken hover:text-text"
        >
          {t.decline}
        </button>
        <button
          type="button"
          onClick={() => choose("yes")}
          className="h-9 rounded-control bg-text px-3.5 font-semibold text-canvas transition-colors hover:bg-text/85"
        >
          {t.allow}
        </button>
      </div>
    </div>
  );
}

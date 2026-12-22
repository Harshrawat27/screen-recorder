"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CheckIcon, buttonClass } from "@/components/ui";
import { INDIVIDUAL_PRICE, MACS, TEAM_PRICE, UPGRADE_PRICE } from "@/lib/pricing";

// The upgrade popup. On the free plan, paid features keep their buttons; using one opens this
// instead, listing everything the paid plan adds. Two ways in:
//   openUpgrade("comments")   from a button that knows it's locked
//   any API answering 402 with { plan: true } (lib/plan-response.ts), caught below
// <UpgradeHost /> is mounted once, in the root layout.

type Feature = "comments" | "folders" | "team" | "notifications" | "cta" | "hideBadge" | "upload" | "screenshotDownload" | "editor" | "ai";

const EVENT = "showthrough:upgrade";

export function openUpgrade(feature?: Feature) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: feature ?? null }));
}

// What the paid plan adds, in the order people care about. Kept in step with lib/plan.ts.
const PERKS: { key: Feature; title: string; body: string }[] = [
  { key: "comments", title: "Comments and reactions", body: "Viewers reply at the exact moment in the video, and you see the views." },
  // AI captions, titles and summaries: paused while they're polished (lib/plan.ts AI_PAUSED).
  // { key: "ai", title: "AI captions, titles and summaries", body: "Written while you record, ready the moment you stop." },
  { key: "notifications", title: "Live notifications", body: "Know the moment someone watches, comments or reacts." },
  { key: "team", title: "Your whole team", body: `With the Team plan ($${TEAM_PRICE}): invite people into one shared library. No per-seat pricing.` },
  { key: "folders", title: "Folders", body: "Keep clients and projects apart." },
  { key: "upload", title: "Upload your own videos", body: "Add MP4s you already have and share them like your recordings." },
  { key: "editor", title: "Edit your videos", body: "Trim the start and end, cut out mistakes and pick the cover." },
  { key: "screenshotDownload", title: "Download your screenshots", body: "Save the marked-up image to your computer as a PNG." },
  { key: "cta", title: "Buttons under your videos", body: "Book a call, open your doc, try your product." },
  { key: "hideBadge", title: "Your share pages, without our name", body: "Turn off “Recorded with Showthrough”." },
];

const HEADLINE: Record<Feature, string> = {
  comments: "Comments and reactions come with the paid plan",
  notifications: "Live notifications come with the paid plan",
  team: "Teams come with the paid plan",
  folders: "Folders come with the paid plan",
  cta: "Buttons under videos come with the paid plan",
  hideBadge: "Hiding our name comes with the paid plan",
  upload: "Uploading videos comes with the paid plan",
  screenshotDownload: "Downloading screenshots comes with the paid plan",
  editor: "Editing videos comes with the paid plan",
  ai: "AI captions and summaries come with the paid plan",
};

export function UpgradeHost() {
  const [open, setOpen] = useState(false);
  const [feature, setFeature] = useState<Feature | null>(null);
  // An Individual buyer adding team members: offer the upgrade to Team, not the plans.
  const [upgrade, setUpgrade] = useState(false);
  // An AppSumo Individual buyer: their upgrade to Team is on AppSumo.
  const [sumo, setSumo] = useState(false);

  useEffect(() => {
    const show = (event: Event) => {
      const raw = (event as CustomEvent).detail as Feature | "upgrade" | "upgrade-appsumo" | null;
      const detail = raw === "upgrade-appsumo" ? "upgrade" : raw;
      setSumo(raw === "upgrade-appsumo");
      setUpgrade(detail === "upgrade");
      setFeature(detail === "upgrade" ? "team" : (detail ?? null));
      setOpen(true);
    };
    window.addEventListener(EVENT, show);

    // Any request to our own API that's refused for the plan opens the popup too, so every
    // paid button on the site leads here without each one having to know.
    const original = window.fetch;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const res = await original(...args);
      if (res.status === 402) {
        res
          .clone()
          .json()
          .then(
            (data: { plan?: boolean; upgrade?: boolean; appsumo?: boolean }) =>
              data?.plan &&
              window.dispatchEvent(new CustomEvent(EVENT, { detail: data.upgrade ? (data.appsumo ? "upgrade-appsumo" : "upgrade") : null })),
          )
          .catch(() => {});
      }
      return res;
    };
    return () => {
      window.removeEventListener(EVENT, show);
      window.fetch = original;
    };
  }, []);

  const first = feature ? PERKS.find((p) => p.key === feature) : null;
  const perks = first ? [first, ...PERKS.filter((p) => p !== first)] : PERKS;

  if (upgrade && sumo) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-text px-2.5 py-0.5 text-xs font-semibold text-canvas">
              <span className="size-1.5 rounded-full bg-[#F35733]" />
              Team plan
            </p>
            <DialogTitle className="mt-3">Upgrade to Team on AppSumo</DialogTitle>
            <DialogDescription>
              Your AppSumo Individual plan is for one person. Upgrade to the Team plan from your AppSumo account, and it unlocks here
              on its own.
            </DialogDescription>
          </DialogHeader>
          <ul className="mt-5 space-y-3.5">
            {["Unlimited team members in one shared library", "Share links on your own domain", `${MACS.mac_appsumo} Mac licenses`].map((text) => (
              <li key={text} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-text text-canvas">
                  <CheckIcon className="size-3" />
                </span>
                <span className="text-[15px] leading-snug">{text}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="https://appsumo.com/account/products/" target="_blank" rel="noreferrer" className={buttonClass("primary", "md", "px-6")}>
              Open AppSumo
            </a>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (upgrade) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-text px-2.5 py-0.5 text-xs font-semibold text-canvas">
              <span className="size-1.5 rounded-full bg-[#F35733]" />
              Team plan
            </p>
            <DialogTitle className="mt-3">Add your team for ${UPGRADE_PRICE}</DialogTitle>
            <DialogDescription>Your Individual plan is for one person. Move to Team once, and keep it for life.</DialogDescription>
          </DialogHeader>
          <ul className="mt-5 space-y-3.5">
            {["Unlimited team members in one shared library", "Share links on your own domain", `${MACS.upgrade} more Mac licenses, ${MACS.team} in all`, "Every future update"].map((text) => (
              <li key={text} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-text text-canvas">
                  <CheckIcon className="size-3" />
                </span>
                <span className="text-[15px] leading-snug">{text}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="/buy?plan=upgrade" className={buttonClass("primary", "md", "px-6")}>
              Upgrade for ${UPGRADE_PRICE}
            </a>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-text px-2.5 py-0.5 text-xs font-semibold text-canvas">
            <span className="size-1.5 rounded-full bg-[#F35733]" />
            Paid plan
          </p>
          <DialogTitle className="mt-3">{feature ? HEADLINE[feature] : "Upgrade to get this"}</DialogTitle>
          <DialogDescription>Pay once and keep it for life. No subscription: ${INDIVIDUAL_PRICE} for you, or ${TEAM_PRICE} for your whole team.</DialogDescription>
        </DialogHeader>
        <ul className="mt-5 space-y-3.5">
          {perks.map((p) => (
            <li key={p.key} className="flex items-start gap-3">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-text text-canvas">
                <CheckIcon className="size-3" />
              </span>
              <span className="text-[15px] leading-snug">
                <span className="font-semibold">{p.title}.</span> <span className="text-muted">{p.body}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm text-muted">Everything you have now stays free: unlimited recording, share links, search, download.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {/* /buy signs in if needed, then goes straight to checkout. */}
          <a href={feature === "team" ? "/buy?plan=team" : "/buy"} className={buttonClass("primary", "md", "px-6")}>
            {feature === "team" ? `Get Team for $${TEAM_PRICE}` : `Upgrade for $${INDIVIDUAL_PRICE}`}
          </a>
          <Link href="/pricing" onClick={() => setOpen(false)} className={buttonClass("secondary", "md", "px-6")}>
            See pricing
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

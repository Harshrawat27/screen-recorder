"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/app/icon";
import { btn, radio } from "@/components/app/ui";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BUSINESS_PRICE, INDIVIDUAL_PRICE, MACS, TEAM_PRICE, UPGRADE_PRICE } from "@/lib/pricing";

// The upgrade popup. On the free plan, paid features keep their buttons; using one opens this
// instead, listing everything the paid plan adds. Two ways in:
//   openUpgrade("comments")   from a button that knows it's locked
//   any API answering 402 with { plan: true } (lib/plan-response.ts), caught below
// <UpgradeHost /> is mounted once, in the root layout.

type Feature = "comments" | "folders" | "team" | "notifications" | "cta" | "hideBadge" | "pageLook" | "upload" | "screenshotDownload" | "editor" | "whoCanWatch" | "folderLock" | "customDomain" | "loomImport" | "ai" | "organizations";

const EVENT = "showthrough:upgrade";

type Detail = {
  feature: Feature | null;
  /** An Individual buyer: the upgrade to Team, not the plans. */
  upgrade?: boolean;
  /** That buyer bought on AppSumo, so the upgrade is there. */
  appsumo?: boolean;
  /** The address to return to after paying, to go on with what they pressed (components/app/ready.tsx). */
  back?: string;
};
const show = (detail: Detail) => window.dispatchEvent(new CustomEvent(EVENT, { detail }));

/** "upgrade": an Individual buyer adding team members. "upgrade-appsumo": the same, bought on AppSumo. */
export function openUpgrade(feature?: Feature | "upgrade" | "upgrade-appsumo", options: Omit<Detail, "feature"> = {}) {
  if (feature === "upgrade" || feature === "upgrade-appsumo") show({ ...options, feature: "team", upgrade: true, appsumo: feature === "upgrade-appsumo" });
  else show({ ...options, feature: feature ?? null });
}

// What the paid plan adds, in the order people care about. Kept in step with lib/plan.ts.
const PERKS: { key: Feature; title: string; body: string }[] = [
  { key: "comments", title: "Comments and reactions", body: "Viewers reply at the exact moment in the video, and you see the views." },
  { key: "ai", title: "Captions, a title, a summary and chapters", body: "Written while you record, ready when you stop." },
  { key: "notifications", title: "Live notifications", body: "Know the moment someone watches, comments or reacts." },
  { key: "team", title: "Your whole team, on the Team plan", body: "Invite people into one shared library. No per-seat pricing." },
  { key: "whoCanWatch", title: "Choose who can watch, on the Team plan", body: "A password on any link, only your team, or people you add." },
  { key: "organizations", title: "Unlimited organizations, on the Business plan", body: "Each with its own logo, people, library and domain." },
  { key: "folders", title: "Folders", body: "Keep clients and projects apart." },
  { key: "upload", title: "Upload your own videos", body: "Add MP4s you already have and share them like your recordings." },
  { key: "editor", title: "Edit your videos", body: "Trim the start and end, cut out mistakes and pick the cover." },
  { key: "screenshotDownload", title: "Download your screenshots", body: "Save the marked-up image to your computer as a PNG." },
  { key: "cta", title: "Buttons under your videos", body: "Book a call, open your doc, try your product." },
  { key: "pageLook", title: "Your own logo and colors", body: "On every page you share, with only the parts you want on it." },
  { key: "hideBadge", title: "Share pages without our name", body: "Turn off “Recorded with Showthrough”." },
];

const HEADLINE: Record<Feature, string> = {
  comments: "Comments and reactions come with a paid plan",
  notifications: "Live notifications come with a paid plan",
  team: "Teams come with a paid plan",
  whoCanWatch: "Choose who can watch",
  folderLock: "Choose who can open a folder",
  folders: "Folders come with a paid plan",
  cta: "Buttons under videos come with a paid plan",
  hideBadge: "Hiding our name comes with a paid plan",
  pageLook: "Your own logo and colors come with a paid plan",
  upload: "Uploading videos comes with a paid plan",
  screenshotDownload: "Downloading screenshots comes with a paid plan",
  editor: "Editing videos comes with a paid plan",
  organizations: "More organizations come with Business",
  customDomain: "Your own domain comes with the Team plan",
  loomImport: "Importing from Loom comes with a paid plan",
  ai: "Captions and summaries come with a paid plan",
};

/** `business`: whether Business can be bought yet (its Dodo product is set). */
export function UpgradeHost({ business }: { business: boolean }) {
  const [open, setOpen] = useState(false);
  const [feature, setFeature] = useState<Feature | null>(null);
  // An Individual buyer adding team members: offer the upgrade to Team, not the plans.
  const [upgrade, setUpgrade] = useState(false);
  // An AppSumo Individual buyer: their upgrade to Team is on AppSumo.
  const [sumo, setSumo] = useState(false);
  const [plan, setPlan] = useState<"individual" | "team" | "business">("individual");
  const [back, setBack] = useState("");
  const buy = (wanted: "individual" | "team" | "upgrade" | "business") => {
    const query = new URLSearchParams({ plan: wanted });
    // From "New organization": only Business goes on with it afterwards.
    const adding = feature === "organizations";
    if (back && (!adding || wanted === "business")) query.set("back", back);
    if (adding && wanted === "business") query.set("new", "1");
    return `/buy?${query}`;
  };

  useEffect(() => {
    const onShow = (event: Event) => {
      const { feature, upgrade = false, appsumo = false, back = "" } = (event as CustomEvent<Detail>).detail;
      setSumo(upgrade && appsumo);
      setUpgrade(upgrade);
      setFeature(feature);
      setBack(back);
      setPlan(feature === "team" || feature === "customDomain" ? "team" : feature === "organizations" ? "business" : "individual");
      setOpen(true);
    };
    window.addEventListener(EVENT, onShow);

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
            (data: { plan?: boolean; upgrade?: boolean; appsumo?: boolean; feature?: Feature }) =>
              data?.plan && show({ feature: data.feature ?? (data.upgrade ? "team" : null), upgrade: data.upgrade, appsumo: data.appsumo }),
          )
          .catch(() => {});
      }
      return res;
    };
    return () => {
      window.removeEventListener(EVENT, onShow);
      window.fetch = original;
    };
  }, []);

  const plans = (
    [
      ["individual", "Individual", "For one person", INDIVIDUAL_PRICE],
      ["team", "Team", "Unlimited people", TEAM_PRICE],
      ["business", "Business", "Unlimited organizations", BUSINESS_PRICE],
    ] as const
  ).filter(([id]) => business || id !== "business");
  const chosen = plans.find(([id]) => id === plan) ?? plans[0];

  const first = feature ? PERKS.find((p) => p.key === feature) : null;
  // Only on the Team plan: that plan, not a choice of two. Individual buyers pay the difference.
  if (feature === "whoCanWatch" || feature === "folderLock") {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{HEADLINE[feature]}</DialogTitle>
            <DialogDescription>Comes with the Team plan.{sumo && " Upgrade from your AppSumo account, and it unlocks here on its own."}</DialogDescription>
          </DialogHeader>
          <Perks list={["A password on any link", "Only your team, or people you add", "Unlimited people, one shared library", "Share links on your own domain"]} />
          {!sumo && <Price amount={upgrade ? UPGRADE_PRICE : TEAM_PRICE} />}
          <DialogFooter>
            <DialogClose className={btn("quiet")}>Cancel</DialogClose>
            {sumo ? (
              <OpenAppSumo />
            ) : (
              <a href={buy(upgrade ? "upgrade" : "team")} className={btn("primary")}>
                {upgrade ? "Upgrade to Team" : "Get Team"}
              </a>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }
  // Individual to Team.
  if (upgrade) {
    const macs = sumo ? `${MACS.mac_appsumo} Mac licenses` : `${MACS.upgrade} more Mac licenses`;
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite your team</DialogTitle>
            <DialogDescription>
              Your Individual plan is for one person.{sumo && " Upgrade from your AppSumo account, and it unlocks here on its own."}
            </DialogDescription>
          </DialogHeader>
          <Perks list={["Unlimited people, one shared library", "Share links on your own domain", macs]} />
          {!sumo && <Price amount={UPGRADE_PRICE} />}
          <DialogFooter>
            <DialogClose className={btn("quiet")}>Cancel</DialogClose>
            {sumo ? (
              <OpenAppSumo />
            ) : (
              <a href={buy("upgrade")} className={btn("primary")}>
                Upgrade to Team
              </a>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent flush className="max-w-[720px]!">
        <div className="overflow-y-auto overscroll-contain sm:flex">
          <div className="min-w-0 flex-1 p-6 sm:p-7">
            <DialogTitle className="pr-10 text-title! sm:pr-0">{feature ? HEADLINE[feature] : "This comes with a paid plan"}</DialogTitle>
            <DialogDescription className="mt-1.5">{first?.body ?? "Pay once and keep it for life."}</DialogDescription>
            <Perks list={PERKS.filter((p) => p !== first && (business || p.key !== "organizations")).map((p) => p.title)} />
            <p className="mt-5 text-pretty text-small text-muted">What you have now stays free: unlimited recording, share links, search and downloads.</p>
          </div>
          <div className="flex flex-col gap-3 bg-ground p-6 sm:w-[296px] sm:shrink-0 sm:pt-16">
            <div role="radiogroup" aria-label="Plan" className="flex flex-col gap-3">
              {plans.map(([id, name, note, price]) => (
                <label key={id} className={`flex cursor-pointer gap-3 rounded-card border bg-surface p-3.5 ${plan === id ? "border-text ring-1 ring-inset ring-text" : "border-line-strong"}`}>
                  <input type="radio" name="plan" checked={plan === id} onChange={() => setPlan(id)} className={`${radio} mt-px`} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{name}</span>
                    <span className="block text-small text-muted">{note}</span>
                  </span>
                  <span className="tabular text-heading font-semibold">${price}</span>
                </label>
              ))}
            </div>
            <p className="text-small text-muted">One payment. Every future update included.</p>
            <div className="mt-auto pt-3">
              {/* /buy signs in if needed, then goes straight to checkout. */}
              <a href={buy(chosen[0])} className={btn("primary", "md", "w-full")}>
                Get {chosen[1]}
              </a>
              <Link href="/pricing" onClick={() => setOpen(false)} className="mt-3 block text-center text-small text-muted underline-offset-2 hover:text-text hover:underline">
                Compare plans
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const Price = ({ amount }: { amount: number }) => (
  <p className="mt-5">
    <b className="tabular text-display font-semibold tracking-[-0.02em]">${amount}</b> <span className="text-muted">once, for life</span>
  </p>
);

const OpenAppSumo = () => (
  <a href="https://appsumo.com/account/products/" target="_blank" rel="noreferrer" className={btn("primary")}>
    Open AppSumo
    <Icon name="arrow-up-right" size={14} />
  </a>
);

const Perks = ({ list }: { list: string[] }) => (
  <ul className="mt-5 flex flex-col gap-2.5">
    {list.map((perk) => (
      <li key={perk} className="flex gap-2.5">
        <Icon name="check" className="mt-0.5 text-muted" />
        {perk}
      </li>
    ))}
  </ul>
);

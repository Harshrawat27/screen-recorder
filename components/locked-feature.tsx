import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { type Lock, PAID_FEATURES, type PaidFeature } from "@/lib/plan";
import { MACS, UPGRADE_PRICE } from "@/lib/pricing";

// What a dashboard page shows in place of a paid feature the account doesn't have.
export function LockedFeature({
  feature,
  lock,
  member = false,
  appsumo = false,
}: {
  feature: PaidFeature;
  lock: Lock;
  member?: boolean;
  /** An AppSumo Individual buyer: the upgrade is on AppSumo. */
  appsumo?: boolean;
}) {
  const label = PAID_FEATURES[feature].label;
  if (lock === "upgrade" && appsumo && !member) {
    return (
      <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">Team plan</p>
        <h2 className="mt-4 text-xl">Add your team</h2>
        <p className="mt-2 text-muted">
          Your AppSumo Individual plan is for one person. Upgrade to the Team plan from your AppSumo account: unlimited team members,
          your own domain and {MACS.mac_appsumo} Mac licenses.
        </p>
        <a href="https://appsumo.com/account/products/" target="_blank" rel="noreferrer" className={buttonClass("primary", "md", "mt-6")}>
          Open AppSumo
        </a>
      </section>
    );
  }
  if (lock === "upgrade") {
    return (
      <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">Team plan</p>
        <h2 className="mt-4 text-xl">{member ? "Your admin is on the Individual plan" : "Add your team"}</h2>
        <p className="mt-2 text-muted">
          {member
            ? "Once they move to the Team plan, team members turn on."
            : `Your Individual plan is for one person. Move to Team for $${UPGRADE_PRICE} once: unlimited team members and ${MACS.upgrade} more Mac licenses.`}
        </p>
        {!member && (
          <a href="/buy?plan=upgrade" className={buttonClass("primary", "md", "mt-6")}>
            Upgrade for ${UPGRADE_PRICE}
          </a>
        )}
      </section>
    );
  }
  return (
    <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
      <p className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">
        <svg viewBox="0 0 16 16" fill="none" aria-hidden className="size-3">
          <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        {lock === "plan" ? "Paid plan" : "Paid update"}
      </p>
      <h2 className="mt-4 text-xl">{lock === "plan" ? `${label}: paid plan` : `${label}: paid update`}</h2>
      <p className="mt-2 text-muted">
        {lock === "plan"
          ? member
            ? "Your team's admin is on the free plan. Once they upgrade, this turns on for the whole team."
            : "You're on the free plan: record and share as much as you like. Upgrading adds this and every other paid feature."
          : "Your purchase includes the updates from before this one. Buying later updates is coming soon."}
      </p>
      {!member && (
        <Link href={lock === "plan" ? "/pricing" : "/support"} className={buttonClass("primary", "md", "mt-6")}>
          {lock === "plan" ? "See pricing" : "Contact support"}
        </Link>
      )}
    </section>
  );
}

import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-ui";
import { CheckIcon, buttonClass } from "@/components/ui";
import { canUpgrade, getAccess, getPurchases } from "@/lib/billing";
import { firstName, getTeamContext } from "@/lib/team";
import { pages } from "@/lib/dashboard-pages";
import { INDIVIDUAL_PRICE, MACS, TEAM_PRICE, UPGRADE_PRICE, tiers } from "@/lib/pricing";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: pages.billing.title, robots: { index: false } };

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

export default async function BillingPage() {
  const { user } = await requireSession();
  const access = await getAccess(user);
  const { paid, purchase, free, viaTeam } = access;
  // Team members are covered by their admin's license.
  if (viaTeam) {
    const team = await getTeamContext(user);
    return (
      <main className="px-5 py-8 sm:px-10 sm:py-10">
        <PageHeader title={pages.billing.title} description={pages.billing.description} />
        <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-xl">Covered by your team</h2>
          <p className="mt-2 text-muted">
            You&rsquo;re on {firstName(team.owner)}&rsquo;s team, and their license covers everyone on it. There&rsquo;s nothing for you to pay.
          </p>
        </section>
      </main>
    );
  }
  const tier = purchase ? tiers.find((t) => t.id === purchase.tier) : null;
  const appsumo = Boolean(purchase?.tier.startsWith("appsumo"));
  const upgraded = (await getPurchases(user.id)).some((p) => p.tier === "upgrade");
  const planName = appsumo ? (purchase?.tier === "appsumo_individual" ? "AppSumo lifetime deal, Individual" : purchase?.tier === "appsumo_team" ? "AppSumo lifetime deal, Team" : "AppSumo lifetime deal") : upgraded ? "Team (upgraded from Individual)" : tier ? `${tier.name}, $${tier.price} once` : "Lifetime";

  return (
    <main className="px-5 py-8 sm:px-10 sm:py-10">
      <PageHeader title={pages.billing.title} description={pages.billing.description} />

      <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
        {paid ? (
          <>
            <h2 className="text-xl">Lifetime license</h2>
            <dl className="mt-4 divide-y divide-line border-t border-line text-[15px]">
              <Row label="Status" value="Active" />
              {free ? (
                <Row label="Plan" value="Complimentary access" />
              ) : (
                purchase && (
                  <>
                    <Row label="Plan" value={planName} />
                    <Row label="Updates" value={tier?.updates ?? "Lifetime updates"} />
                    {!appsumo && <Row label="Paid" value={`${(purchase.amount / 100).toFixed(2)} ${purchase.currency}`} />}
                    <Row
                      label="Date"
                      value={new Date(purchase.created_at).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}
                    />
                  </>
                )
              )}
            </dl>
            {canUpgrade(access) && (
              <div className="mt-6 rounded-control border border-line bg-canvas p-4 sm:p-5">
                <p className="font-semibold">Add your team</p>
                <p className="mt-1 text-[15px] text-muted">
                  Move to Team for ${UPGRADE_PRICE} once: unlimited team members and {MACS.upgrade} more Mac licenses.
                </p>
                <a href="/buy?plan=upgrade" className={buttonClass("primary", "md", "mt-4")}>
                  Upgrade for ${UPGRADE_PRICE}
                </a>
              </div>
            )}
            {!free && (
              <p className="mt-5 text-sm text-faint">
                {appsumo ? "Redeemed with an AppSumo code. Your receipt is in your AppSumo account." : `Your receipt was emailed to ${user.email} by Dodo Payments.`}
              </p>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <h2 className="text-xl">Free plan</h2>
              <span className="rounded-full bg-text px-2.5 py-0.5 text-xs font-semibold text-canvas">Forever</span>
            </div>
            <p className="mt-2 text-muted">
              Unlimited recordings with no time limit, share links, search, Watch later and MP4 downloads. Free forever, no card needed.
            </p>
            <p className="mt-6 text-[15px] font-semibold">Upgrade once, keep it for life. Team adds your whole team.</p>
            <ul className="mt-3 space-y-2 text-[15px] text-muted">
              {[
                "Comments, reactions and view counts",
                "Live notifications",
                "AI captions, titles and summaries",
                "Folders and buttons under your videos",
                "Share pages without “Recorded with Showthrough”",
              ].map((perk) => (
                <li key={perk} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-text text-canvas">
                    <CheckIcon className="size-3" />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              {/* /buy signs in if needed, then goes straight to checkout. */}
              <a href="/buy" className={buttonClass("primary", "md")}>
                Individual, ${INDIVIDUAL_PRICE}
              </a>
              <a href="/buy?plan=team" className={buttonClass("secondary", "md")}>
                Team, ${TEAM_PRICE}
              </a>
              <a href="/pricing" className={buttonClass("secondary", "md")}>
                See pricing
              </a>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

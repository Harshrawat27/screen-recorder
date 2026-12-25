import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/app/icon";
import { Badge, Row, Rows, Section, btn } from "@/components/app/ui";
import { MAC_KEY_TIERS, canUpgrade, getAccess, getPurchases, isSumoIndividual, macClaimFor } from "@/lib/billing";
import { INDIVIDUAL_PRICE, MACS, TEAM_PRICE, UPGRADE_PRICE, tiers } from "@/lib/pricing";
import { requireSession } from "@/lib/session";
import { firstName, getTeamContext, getTeamName, listInvites, listMembers, teamLabel } from "@/lib/team";

export const metadata: Metadata = { title: "Billing", robots: { index: false } };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const PLANS = [
  {
    id: "individual",
    name: "Individual",
    price: INDIVIDUAL_PRICE,
    note: "Every feature, for one person.",
    perks: ["Comments, reactions and views", "Folders", "Trim, cut and blur", "Upload and import from Loom", "Your share pages without our name", `${MACS.individual} Mac licenses`],
  },
  {
    id: "team",
    name: "Team",
    price: TEAM_PRICE,
    note: "Every feature, for everyone.",
    perks: ["Everything in Individual", "Unlimited people, one shared library", "Choose who sees each video", "Share links on your own domain", `${MACS.team} Mac licenses`],
  },
] as const;

export default async function BillingPage() {
  const { user } = await requireSession();
  const access = await getAccess(user);
  const { paid, purchase, free, viaTeam } = access;
  const team = await getTeamContext(user);

  // Team members are covered by their admin's plan.
  if (viaTeam) {
    const name = teamLabel(team.owner, await getTeamName(team.ownerId).catch(() => null));
    return (
      <Section title="Plan">
        <Rows>
          <Row title="Covered by your team" note={team.role === "member" ? `${firstName(team.owner)} pays for ${name}. There’s nothing for you to pay.` : "Your team’s plan covers you. There’s nothing for you to pay."}>
            <Badge tone="ok">Active</Badge>
          </Row>
        </Rows>
      </Section>
    );
  }

  if (!paid) {
    return (
      <>
        <Section title="Plan">
          <Rows>
            <Row title="Free" note="Unlimited recording, share links, search and downloads. Stays free.">
              <Badge>Your plan</Badge>
            </Row>
          </Rows>
        </Section>
        <Section title="Upgrade" note="One payment. Every future update included.">
          <div className="grid gap-3 sm:grid-cols-2">
            {PLANS.map((plan) => (
              <div key={plan.id} className="rounded-card border border-line p-5">
                <h3 className="text-heading">{plan.name}</h3>
                <p className="mt-0.5 text-muted">{plan.note}</p>
                <p className="my-4">
                  <b className="tabular text-display font-semibold tracking-[-0.02em]">${plan.price}</b> <span className="text-muted">once, for life</span>
                </p>
                {/* /buy goes straight to checkout. */}
                <a href={`/buy?plan=${plan.id}`} className={btn(plan.id === "team" ? "primary" : "secondary", "md", "w-full")}>
                  Buy {plan.name}
                </a>
                <ul className="mt-5 flex flex-col gap-2">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex gap-2.5">
                      <Icon name="check" className="mt-0.5 text-muted" />
                      {perk}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      </>
    );
  }

  const purchases = await getPurchases(user.id);
  const tier = purchase ? tiers.find((t) => t.id === purchase.tier) : null;
  const appsumo = Boolean(purchase?.tier.startsWith("appsumo"));
  const upgraded = purchases.some((p) => p.tier === "upgrade");
  const name = free
    ? "Complimentary access"
    : appsumo
      ? `AppSumo lifetime deal${purchase?.tier === "appsumo_individual" ? ", Individual" : purchase?.tier === "appsumo_team" ? ", Team" : ""}`
      : upgraded
        ? "Team, for life"
        : tier && (tier.id === "individual" || tier.id === "team")
          ? `${tier.name}, for life`
          : "Lifetime";
  const claim = macClaimFor(purchases);
  const macs = purchases.filter((p) => MAC_KEY_TIERS.includes(p.tier)).reduce((n, p) => n + (MACS[p.tier as keyof typeof MACS] ?? 0), 0) || (claim ? MACS[claim] : 0);
  const [members, invites] = access.teams ? await Promise.all([listMembers(user.id), listInvites(user.id)]) : [[], []];
  const updates = purchase && purchase.updates_until !== null ? "Every feature up to your last included update." : "Every feature, every future update. Nothing to renew.";

  return (
    <>
      <Section title="Plan">
        <Rows>
          <Row title={name} note={updates}>
            <Badge tone="ok">Active</Badge>
          </Row>
          {!free && purchase && (
            <Row title="Bought" note={new Date(purchase.created_at).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}>
              {!appsumo && <span className="tabular font-semibold">{new Intl.NumberFormat("en-US", { style: "currency", currency: purchase.currency }).format(purchase.amount / 100)}</span>}
            </Row>
          )}
          {!free && (
            <Row title="Receipt" note={appsumo ? "In your AppSumo account." : `Sent to ${user.email} by Dodo Payments.`}>
              {appsumo && (
                <a href="https://appsumo.com/account/products/" target="_blank" rel="noreferrer" className={btn("secondary")}>
                  Open AppSumo
                  <Icon name="arrow-up-right" size={14} />
                </a>
              )}
            </Row>
          )}
        </Rows>
      </Section>
      <Section title="Included">
        <Rows>
          <Row title="People" note={access.teams ? "Invite as many as you like." : "Your plan is for one person."}>
            <span className="text-muted">
              {access.teams ? `${plural(members.length + 1, "person", "people")}${invites.length ? `, ${invites.length} invited` : ""}` : "Just you"}
            </span>
          </Row>
          {macs > 0 && (
            <Row title="Mac licenses" note={`The Mac app on ${plural(macs, "Mac")}.`}>
              <Link href="/dashboard/mac" replace scroll={false} className={btn("quiet")}>
                See your key
              </Link>
            </Row>
          )}
        </Rows>
      </Section>
      {(canUpgrade(access) || isSumoIndividual(access)) && (
        <Section title="Add your team">
          <Rows>
            <Row title="Team" note={`Unlimited people, one shared library, your own domain and ${isSumoIndividual(access) ? MACS.mac_appsumo : `${MACS.upgrade} more`} Mac licenses.`}>
              {isSumoIndividual(access) ? (
                <a href="https://appsumo.com/account/products/" target="_blank" rel="noreferrer" className={btn("primary")}>
                  Upgrade on AppSumo
                  <Icon name="arrow-up-right" size={14} />
                </a>
              ) : (
                <a href="/buy?plan=upgrade" className={btn("primary")}>
                  Upgrade for ${UPGRADE_PRICE}
                </a>
              )}
            </Row>
          </Rows>
        </Section>
      )}
    </>
  );
}

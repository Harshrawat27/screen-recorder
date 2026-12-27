import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/app/icon";
import { NewOrganizationButton, UpgradeToBusiness } from "@/components/app/organizations";
import { Badge, OrgMark, Row, Rows, Section, btn } from "@/components/app/ui";
import { MAC_KEY_TIERS, canUpgrade, getAccess, getPurchases, isSumoIndividual, macClaimFor, macLicenses, onSale, type Purchase } from "@/lib/billing";
import { newOrganization } from "@/lib/new-organization";
import { BUSINESS_PRICE, BUSINESS_TIERS, INDIVIDUAL_PRICE, MACS, TEAM_PRICE, UPGRADE_PRICE, tiers } from "@/lib/pricing";
import { requireSession } from "@/lib/session";
import { type Invite, type Member, firstName, getTeamContext, getTeamName, listInvites, listMembers, teamChoices, teamLabel } from "@/lib/team";

export const metadata: Metadata = { title: "Billing", robots: { index: false } };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const PLANS = [
  {
    id: "individual",
    name: "Individual",
    price: INDIVIDUAL_PRICE,
    note: "Every feature, for one person.",
    perks: ["Comments, reactions and views", "Captions, summaries and chapters", "Folders", "Trim, cut and blur", "Upload and import from Loom", "Your share pages without our name", `${MACS.individual} Mac licenses`],
  },
  {
    id: "team",
    name: "Team",
    price: TEAM_PRICE,
    note: "Every feature, for everyone.",
    perks: ["Everything in Individual", "Unlimited people, one shared library", "Choose who sees each video", "Share links on your own domain", `${MACS.team} Mac licenses`],
  },
  {
    id: "business",
    name: "Business",
    price: BUSINESS_PRICE,
    note: "Unlimited organizations.",
    perks: ["Everything in Team", "A separate logo for each", "A separate custom domain for each", "Separate people and library for each", `${MACS.business} Mac licenses`],
  },
] as const;

/** "2 of 30 Macs used", asked of Dodo. Nothing while it can't be reached. */
async function MacsUsed({ purchases, macs }: { purchases: Purchase[]; macs: number }) {
  const licenses = await macLicenses(purchases).catch(() => null);
  if (!licenses?.some((l) => l.key)) return null;
  return (
    <span className="text-muted">
      {licenses.reduce((n, l) => n + l.used, 0)} of {macs} Macs used
    </span>
  );
}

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
    const plans = PLANS.filter((plan) => plan.id !== "business" || onSale("business"));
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
          <div className={`grid gap-3 ${plans.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            {plans.map((plan) => (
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
  const business = access.organizations && purchases.find((p) => BUSINESS_TIERS.includes(p.tier));
  // The plan they have now is the newest step they paid for.
  const bought = business || purchase;
  const name = free
    ? "Complimentary access"
    : business
      ? "Business, for life"
      : appsumo
      ? `AppSumo lifetime deal${purchase?.tier === "appsumo_individual" ? ", Individual" : purchase?.tier === "appsumo_team" ? ", Team" : ""}`
      : upgraded
        ? "Team, for life"
        : tier && (tier.id === "individual" || tier.id === "team")
          ? `${tier.name}, for life`
          : "Lifetime";
  const claim = macClaimFor(purchases);
  const keyed = purchases.filter((p) => MAC_KEY_TIERS.includes(p.tier)).reduce((n, p) => n + (MACS[p.tier as keyof typeof MACS] ?? 0), 0);
  // An early buyer who moved to Business has their free key to claim on top of the one they bought.
  const macs = keyed + (claim && (business || !keyed) ? MACS[claim] : 0);
  const [choices, adding] = await Promise.all([teamChoices(user, true), newOrganization(user, team)]);
  // Everyone in every organization of theirs, once each.
  const mine = choices.filter((c) => c.admin);
  const [members, invites] = access.teams
    ? await Promise.all([Promise.all(mine.map((c) => listMembers(c.ownerId))), Promise.all(mine.map((c) => listInvites(c.ownerId)))]).then((all) => all.map((lists) => lists.flat()) as [Member[], Invite[]])
    : [[], []];
  const people = new Set([user.id, ...members.map((m) => m.id)]).size;
  const waiting = new Set(invites.map((i) => i.email.toLowerCase())).size;
  const keys = purchases.filter((p) => MAC_KEY_TIERS.includes(p.tier));
  const oneKey = keys.length === 1 && !claim;
  const updates =
    purchase && purchase.updates_until !== null
      ? "Every feature up to your last included update."
      : business
        ? "Every feature, unlimited organizations, every future update. Nothing to renew."
        : "Every feature, every future update. Nothing to renew.";

  return (
    <>
      <Section title="Plan">
        <Rows>
          <Row title={name} note={updates}>
            <Badge tone="ok">Active</Badge>
          </Row>
          {!free && bought && (
            <Row title="Bought" note={new Date(bought.created_at).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}>
              {!appsumo && <span className="tabular font-semibold">{new Intl.NumberFormat("en-US", { style: "currency", currency: bought.currency }).format(bought.amount / 100)}</span>}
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
          {access.organizations && (
            <Row title="Organizations" note="Add as many as you like.">
              {mine.slice(0, 5).map((c) => (
                <OrgMark key={c.ownerId} name={c.label} logo={c.logo} size="lg" />
              ))}
              {mine.length > 5 && <span className="tabular text-muted">+{mine.length - 5}</span>}
              <NewOrganizationButton />
            </Row>
          )}
          <Row title="People" note={!access.teams ? "Your plan is for one person." : access.organizations && mine.length > 1 ? "Invite as many as you like, in every organization." : "Invite as many as you like."}>
            <span className="text-muted">{access.teams ? `${plural(people, "person", "people")}${waiting ? `, ${waiting} invited` : ""}` : "Just you"}</span>
          </Row>
          {macs > 0 && (
            <Row title="Mac licenses" note={oneKey && macs > 1 ? "One key for all of them." : `The Mac app on ${plural(macs, "Mac")}.`}>
              {keys.length > 0 && (
                <Suspense>
                  <MacsUsed purchases={keys} macs={macs} />
                </Suspense>
              )}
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
      {(adding.step === "price" || adding.step === "write") && (
        <Section title="More organizations">
          <Rows>
            <Row
              left={
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-control bg-sunken text-muted">
                  <Icon name="building-2" size={17} />
                </span>
              }
              title="Business, for life"
              note="Everything in Team, for as many organizations as you like."
            >
              <UpgradeToBusiness state={adding} />
            </Row>
          </Rows>
        </Section>
      )}
    </>
  );
}

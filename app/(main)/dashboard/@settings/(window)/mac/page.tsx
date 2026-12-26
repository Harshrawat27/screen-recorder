import type { Metadata } from "next";
import { Icon, type IconName } from "@/components/app/icon";
import { Badge, Notice, Row, Rows, Section, btn } from "@/components/app/ui";
import { LicenseRow } from "@/components/license-key";
import { MAC_KEY_TIERS, type MacLicense, getPurchases, macClaimFor, macLicenses, syncPayment } from "@/lib/billing";
import { MACS, MAC_DOWNLOAD_URL, MAC_PRICE } from "@/lib/pricing";
import { requireSession } from "@/lib/session";
import { site } from "@/lib/site";
import { getTeamContext } from "@/lib/team";

export const metadata: Metadata = { title: "Apps", robots: { index: false } };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { individual: "Individual", team: "Team", upgrade: "Upgrade to Team", business: "Business", business_from_team: "Upgrade to Business", business_from_individual: "Upgrade to Business", mac: "Mac app", mac_early: "Early buyer", mac_appsumo: "AppSumo", mac_appsumo_ind: "AppSumo", mac_appsumo_up: "AppSumo upgrade" };

const Mark = ({ name }: { name: IconName }) => (
  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-control bg-sunken text-muted">
    <Icon name={name} size={17} />
  </span>
);

// What you record with, and the license keys for the Mac app.
export default async function AppsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user } = await requireSession();
  // Back from checkout (the Mac-only plan): save the payment now, in case the webhook is a few seconds late.
  const params = await searchParams;
  if (typeof params.payment_id === "string") await syncPayment(params.payment_id, user.id).catch((err) => console.error("Could not confirm payment on return", err));
  const [team, all] = await Promise.all([getTeamContext(user), getPurchases(user.id)]);
  const purchases = all.filter((p) => MAC_KEY_TIERS.includes(p.tier));
  // Earlier buyers ($29, old $39, AppSumo) claim a free key here.
  const claim = macClaimFor(all);

  let licenses: MacLicense[] | null = null;
  if (purchases.length) {
    try {
      licenses = await macLicenses(purchases);
    } catch (err) {
      console.error("Could not load license keys from Dodo", err);
    }
  }
  const owns = purchases.length > 0 || Boolean(claim);

  return (
    <>
      {params.error !== undefined && (
        <Notice alert icon="triangle-alert">
          We couldn&rsquo;t open the claim just now. Try again in a minute.
        </Notice>
      )}
      <Section title="Recorders" note="Each one saves to your Cloudflare on its own.">
        <Rows>
          <Row left={<Mark name="puzzle" />} title="Chrome extension" note={team.extensionConnected ? `Recording as ${user.name}.` : "Record any tab, window or your whole screen."}>
            {/* Full page loads, so the extension's helper script runs. */}
            {team.extensionConnected ? (
              <>
                <Badge tone="ok">Connected</Badge>
                <a href="/extension/connect" className={btn("quiet")}>
                  Reconnect
                </a>
              </>
            ) : (
              <>
                <a href={site.chromeStoreUrl} target="_blank" rel="noopener noreferrer" className={btn("quiet")}>
                  Get it
                </a>
                <a href="/extension/connect" className={btn("secondary")}>
                  Connect
                </a>
              </>
            )}
          </Row>
          <Row left={<Mark name="laptop" />} title="Mac app" note={owns ? "macOS 14 or later." : `Comes with every plan, or $${MAC_PRICE} by itself. macOS 14 or later.`}>
            {owns ? (
              <a href={MAC_DOWNLOAD_URL} className={btn("secondary")}>
                <Icon name="download" />
                Download for Mac
              </a>
            ) : (
              <a href="/mac" target="_blank" className={btn("secondary")}>
                See the Mac app
              </a>
            )}
          </Row>
        </Rows>
      </Section>

      {owns && (
        <Section title="Mac licenses" note="Open the app and paste your key. Moving to a new Mac frees one up.">
          <Rows>
            {purchases.map((p) => {
              const license = licenses?.find((l) => l.paymentId === p.payment_id);
              return (
                <LicenseRow
                  key={p.payment_id}
                  name={NAMES[p.tier] ?? "License"}
                  value={license?.key ?? null}
                  used={license?.used ?? 0}
                  limit={license?.limit ?? MACS[p.tier as keyof typeof MACS]}
                  missing={licenses ? `Your key is on its way. Dodo Payments also emails it to ${user.email}.` : `Your key couldn’t load just now. It’s also in the email Dodo Payments sent to ${user.email}.`}
                />
              );
            })}
            {claim && (
              <Row
                left={<Mark name="gift" />}
                title={claim === "mac_appsumo_up" ? `${MACS[claim]} more Macs` : "Your free key"}
                note={
                  claim === "mac_appsumo_up"
                    ? "You upgraded to Team on AppSumo, so this one is on us. Checkout is $0, no card needed."
                    : claim === "mac_early"
                      ? `You bought before plans came with the Mac app, so this key is on us: ${MACS[claim]} Macs. Checkout is $0, no card needed.`
                      : `Your AppSumo deal includes the Mac app: ${MACS[claim]} Macs. Checkout is $0, no card needed.`
                }
              >
                <a href="/mac/claim" className={btn("secondary")}>
                  Get my key
                </a>
              </Row>
            )}
          </Rows>
        </Section>
      )}
    </>
  );
}

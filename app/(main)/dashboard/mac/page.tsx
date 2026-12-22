import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard-ui";
import { LicenseKey } from "@/components/license-key";
import { MAC_KEY_TIERS, type MacLicense, getPurchases, macClaimFor, macLicenses, syncPayment } from "@/lib/billing";
import { pages } from "@/lib/dashboard-pages";
import { MACS, MAC_DOWNLOAD_URL } from "@/lib/pricing";
import { buttonClass } from "@/components/ui";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: pages.mac.title, robots: { index: false } };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { individual: "Individual", team: "Team", upgrade: "Upgrade to Team", mac: "Mac app", mac_early: "Early buyer", mac_appsumo: "AppSumo", mac_appsumo_ind: "AppSumo", mac_appsumo_up: "AppSumo upgrade" };

// The Mac app's license keys. Only accounts that bought Individual, Team or the upgrade see this
// for now; everyone who bought earlier gets keys when the Mac app launches.
export default async function MacLicensesPage({ searchParams }: PageProps<"/dashboard/mac">) {
  const { user } = await requireSession();
  // Back from checkout (the Mac-only plan): save the payment now, in case the webhook is a few seconds late.
  const params = await searchParams;
  if (typeof params.payment_id === "string") await syncPayment(params.payment_id, user.id).catch((err) => console.error("Could not confirm payment on return", err));
  const all = await getPurchases(user.id);
  const purchases = all.filter((p) => MAC_KEY_TIERS.includes(p.tier));
  // Earlier buyers ($29, old $39, AppSumo) claim a free key here.
  const claim = macClaimFor(all);
  if (!purchases.length && !claim) notFound();

  let licenses: MacLicense[] | null = null;
  try {
    licenses = await macLicenses(purchases);
  } catch (err) {
    console.error("Could not load license keys from Dodo", err);
  }
  const total = purchases.reduce((n, p) => n + (MACS[p.tier as keyof typeof MACS] ?? 0), 0) || (claim ? MACS[claim] : 0);

  return (
    <main className="px-5 py-8 sm:px-10 sm:py-10">
      <PageHeader title={pages.mac.title} description={pages.mac.description} />

      <section className="mt-10 max-w-2xl overflow-hidden rounded-panel border border-line bg-surface">
        <div
          className="relative px-6 py-7 sm:px-8"
          style={{ backgroundImage: "radial-gradient(color-mix(in srgb, currentColor 16%, transparent) 1px, transparent 1.2px)", backgroundSize: "16px 16px" }}
        >
          <h2 className="text-xl">Showthrough for Mac</h2>
          <p className="mt-1.5 text-muted">
            Download it, open it and enter your key. It works on {total} {total === 1 ? "Mac" : "Macs"}. Moving to a new Mac frees one up.
          </p>
          <a href={MAC_DOWNLOAD_URL} className={`mt-5 ${buttonClass("primary", "md")}`}>
            Download for Mac
          </a>
          <p className="mt-2 text-sm text-muted">macOS 14 or later.</p>
        </div>
      </section>

      {params.error !== undefined && (
        <p role="status" className="mt-6 max-w-2xl rounded-control border border-line bg-surface px-5 py-4 text-[15px]">
          We couldn&rsquo;t open the claim just now. Try again in a minute.
        </p>
      )}

      {claim && (
        <section className="mt-6 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
          <h3 className="text-lg font-semibold">{claim === "mac_appsumo_up" ? "Your 2 extra Macs" : "Your Mac license is free"}</h3>
          <p className="mt-1.5 text-muted">
            {claim === "mac_appsumo_up"
              ? `You upgraded to Team on AppSumo, so here's a key for ${MACS[claim]} more Macs.`
              : claim === "mac_early"
                ? `You bought Showthrough before plans came with the Mac app, so your key is on us: ${MACS[claim]} Macs.`
                : `Your AppSumo deal includes the Mac app: ${MACS[claim]} Macs.`}{" "}
            It opens a checkout at $0, no card needed.
          </p>
          <a href="/mac/claim" className={`mt-5 ${buttonClass("primary", "md")}`}>
            Get my Mac key
          </a>
        </section>
      )}

      <div className="mt-6 max-w-2xl space-y-4">
        {purchases.map((p) => {
          const license = licenses?.find((l) => l.paymentId === p.payment_id);
          const limit = license?.limit ?? MACS[p.tier as keyof typeof MACS];
          return (
            <section key={p.payment_id} className="rounded-panel border border-line bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-lg font-semibold">{NAMES[p.tier] ?? "License"}</h3>
                <p className="text-sm tabular-nums text-muted">
                  {license?.used ?? 0} of {limit} Macs used
                </p>
              </div>
              <div className="mt-4">
                {license?.key ? (
                  <LicenseKey value={license.key} />
                ) : (
                  <p className="rounded-control border border-dashed border-line px-4 py-3 text-[15px] text-muted">
                    {licenses
                      ? `Your key is on its way. Dodo Payments also emails it to ${user.email}.`
                      : `Your key couldn't load just now. It's also in the email Dodo Payments sent to ${user.email}.`}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}

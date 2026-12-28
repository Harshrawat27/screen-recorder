import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdsConversionEvent } from "@/components/analytics";
import { isNewAccount } from "@/lib/ads";
import { Onboarding } from "@/components/onboarding";
import { getAccess, ownAccess, syncPayment } from "@/lib/billing";
import { listVideos } from "@/lib/cloudflare";
import { markExtensionConnected } from "@/lib/db";
import { mustSetUp, readyForDashboard, setupStep } from "@/lib/onboarding";
import { isAdded } from "@/lib/org-id";
import { requireSession } from "@/lib/session";
import { firstName, getTeamContext, markMemberExtensionConnected, teamChoices } from "@/lib/team";

export const metadata: Metadata = { title: "Get set up", robots: { index: false } };
export const dynamic = "force-dynamic";

// Full-page setup after sign-in (and after paying), or when someone invited to a team presses Record: what Cloudflare is and why, create an account,
// turn on R2, connect it, then link the Chrome extension. Each visit starts at the step that's
// still missing; once everything is in place, it goes to the dashboard.

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user } = await requireSession();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  // Back from checkout: confirm the payment with Dodo right away rather than waiting for the webhook.
  const checkout = one(params.checkout) === "done";
  const paymentId = one(params.payment_id);
  let access = await getAccess(user);
  // Their own purchase: a team member covered by their admin may have just bought a plan of their own.
  if (checkout && paymentId && !(await ownAccess(user)).paid) {
    try {
      if (await syncPayment(paymentId, user.id)) access = await getAccess(user);
    } catch (err) {
      console.error("Could not confirm payment on return", err);
    }
  }
  const redeemed = one(params.redeemed) === "appsumo";
  // Passed on to the dashboard, which shows "Payment received" and reports the purchase.
  const passOn = new URLSearchParams(
    Object.entries(params).flatMap(([k, v]) => (typeof v === "string" && k !== "step" ? [[k, v]] : [])),
  ).toString();
  const dashboard = `/dashboard${passOn ? `?${passOn}` : ""}`;

  const team = await getTeamContext(user);
  if (await readyForDashboard(team)) redirect(dashboard);
  let step = setupStep(team);

  // People who set up before the extension link was noted: if they've recorded, they're set.
  if (step === "extension" && team.workspace) {
    const library = await listVideos(team.workspace.worker_url, team.workspace.upload_key).catch(() => null);
    const mine = library?.videos.filter((v) => team.role === "owner" || v.recordedBy === user.id) ?? [];
    if (mine.length) {
      if (team.role === "member") await markMemberExtensionConnected(user.id, team.ownerId);
      else await markExtensionConnected(team.ownerId);
      redirect(dashboard);
    }
    step = "extension";
  }

  const choices = (await teamChoices(user, true)).map(({ ownerId, label, logo }) => ({ ownerId, label, logo }));
  // An added organization whose Cloudflare was disconnected: there's only that to connect again.
  const added = team.role === "owner" && isAdded(team.ownerId) ? (choices.find((c) => c.ownerId === team.ownerId)?.label ?? null) : null;

  return (
    <>
      {checkout && access.paid && access.purchase && !access.viaTeam && !access.purchase.tier.startsWith("appsumo") && (
        <AdsConversionEvent kind="purchase" id={access.purchase.payment_id} amount={access.purchase.amount / 100} currency={access.purchase.currency} />
      )}
      {/* Google Ads "Sign-up": a brand-new account lands here first, not on the dashboard. */}
      {isNewAccount(user.createdAt) && <AdsConversionEvent kind="signup" id={user.id} />}
      <Onboarding
        start={
          step === "extension"
            ? "extension"
            : step === "waiting-admin"
              ? "waiting-admin"
              : added
                ? "connect"
                : (["account", "r2", "connect"] as const).find((s) => s === one(params.step)) ?? "welcome"
        }
        user={{ name: user.name, email: user.email }}
        notice={
          checkout && access.paid
            ? "Payment received. Thank you! Let's get you set up."
            : checkout
              ? "We're confirming your payment. It usually takes a few seconds; you can carry on with setup."
              : redeemed
                ? "License activated. Welcome, Sumo-ling! Let's get you set up."
                : null
        }
        member={team.role === "member" ? { admin: firstName(team.owner), ownId: user.id } : null}
        accountName={team.workspace?.cf_account_name ?? null}
        // On someone's team (or several): switch to one that's ready instead of setting up.
        org={team.ownerId}
        added={added}
        leave={!(await mustSetUp(user, team))}
        teams={{ choices, current: team.ownerId }}
      />
    </>
  );
}

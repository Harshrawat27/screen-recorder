import { businessOffer, onSale } from "@/lib/billing";
import { type Workspace, getWorkspace } from "@/lib/db";
import { addedOrganizations } from "@/lib/organizations";
import { teamLabel, teamNameNow } from "@/lib/team";

// What happens when someone presses "New organization" (the switcher, General settings, Billing).
// Decided here, on the server, in this order:
//
//   1. no plan yet          the plans, with Business chosen
//   2. UPDATE FIRST         their Cloudflare part is too old for it
//   3. a plan below it      what Business costs them
//   4. they have Business   the popup: name and logo, then where its videos live
//
// The steps are drawn by components/app/organizations.tsx. The server checks the plan again when
// the organization is made (app/api/organizations) and when its Cloudflare is connected.

export type NewOrganization = {
  step: "hidden" | "plans" | "update" | "price" | "write" | "form";
  /** For "price": what they pay, and the Macs that come with it. */
  price?: number;
  macs?: number;
  /** "Same Cloudflare as Fernway": one of their organizations that's connected. */
  same?: { id: string; name: string } | null;
};

/**
 * UPDATE FIRST. Whether the Worker they have now is too old to add an organization. A new
 * organization gets a Worker of its own, the latest one, and nothing changes in the old one, so
 * today no update is needed. When one is, answer true here and open the "Update first" popup where
 * components/app/organizations.tsx says UPDATE FIRST.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the place for it, see above
const needsUpdate = (ws: Workspace | null) => false;

export async function newOrganization(user: { id: string; email: string; name: string }, current: { ownerId: string; role: "owner" | "member"; workspace: Workspace | null }): Promise<NewOrganization> {
  const offer = await businessOffer(user);
  // Until Business can be bought, nobody is offered something they can't get.
  if (offer.kind !== "included" && !onSale(offer.kind === "upgrade" ? offer.plan : "business")) return { step: "hidden" };
  if (offer.kind === "plans") return { step: "plans" };
  if (needsUpdate(current.workspace)) return { step: "update" };
  if (offer.kind === "write") return { step: "write" };
  if (offer.kind === "upgrade") return { step: "price", price: offer.price, macs: offer.macs };
  return { step: "form", same: await connectedOne(user, current) };
}

/** The organization "Same Cloudflare as…" names: the one they're in, or else the first that's connected. */
async function connectedOne(user: { id: string; email: string; name: string }, current: { ownerId: string; role: "owner" | "member"; workspace: Workspace | null }) {
  const label = async (id: string) => teamLabel({ ...user, image: null }, await teamNameNow(id).catch(() => null));
  if (current.role === "owner" && current.workspace) return { id: current.ownerId, name: await label(current.ownerId) };
  if (await getWorkspace(user.id)) return { id: user.id, name: await label(user.id) };
  for (const o of await addedOrganizations(user.id)) if (await getWorkspace(o.id)) return { id: o.id, name: o.name };
  return null;
}

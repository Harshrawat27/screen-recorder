import { type Access, isSumoIndividual } from "@/lib/billing";
import { WORKER_VERSION } from "@/lib/cloudflare";
import { type Workspace, getWorkspaceBySpace } from "@/lib/db";
import { type Lock, PAID_FEATURES, type PaidFeature, lockOf, ownerAccessCache } from "@/lib/plan";
import { firstName, getMembership, getPerson } from "@/lib/team";

// What an organization can use right now: its Worker's version and its owner's plan, next to what
// each paid feature needs. Made on the server and handed to <ReadyProvider> (components/app/ready.tsx),
// which asks for an update or an upgrade when something that needs one is pressed.

export type Standing = {
  space: string | null;
  /** The organization, for its admin's Update. */
  org: string | null;
  /** The version of their Worker. */
  version: number;
  /** For a teammate: the first name of the admin, the only one who can update or upgrade. Null for the admin. */
  admin: string | null;
  paid: boolean;
  /** They bought Individual on AppSumo, so the upgrade to Team is there too. */
  appsumo: boolean;
  needs: Record<PaidFeature, { version: number; lock: Lock | null }>;
};

export function standingOf(ws: Workspace | null, access: Access, admin: string | null): Standing {
  return {
    space: ws?.space ?? null,
    org: ws?.owner_id ?? null,
    version: ws?.worker_version ?? WORKER_VERSION, // nothing connected yet: nothing to update
    admin,
    paid: access.paid,
    appsumo: isSumoIndividual(access),
    needs: Object.fromEntries(
      (Object.keys(PAID_FEATURES) as PaidFeature[]).map((f) => [f, { version: PAID_FEATURES[f].since, lock: lockOf(access, f) }]),
    ) as Standing["needs"],
  };
}

/**
 * The same, straight from the database: each server instance remembers workspaces and plans for up
 * to a minute, and someone who just updated or paid shouldn't be asked to do it again. Null if they
 * aren't in that organization.
 */
export async function freshStanding(space: string, userId: string): Promise<Standing | null> {
  getWorkspaceBySpace.clear(space);
  const ws = await getWorkspaceBySpace(space);
  if (!ws) return null;
  const mine = ws.admin_id === userId;
  if (!mine && !(await getMembership(userId, ws.owner_id))) return null;
  ownerAccessCache.clear(ws.owner_id);
  const [access, owner] = await Promise.all([ownerAccessCache(ws.owner_id), mine ? null : getPerson(ws.admin_id)]);
  return standingOf(ws, access, mine ? null : owner ? firstName(owner) : "your admin");
}

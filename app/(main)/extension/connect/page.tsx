import type { Metadata } from "next";
import Link from "next/link";
import { FocusHead, FocusPage } from "@/components/app/focus";
import { btn } from "@/components/app/ui";
import { ExtensionHandoff } from "@/components/extension-handoff";
import { MEDIA_URL } from "@/lib/config";
import { ownPlaceName } from "@/lib/mac-handoff";
import { isAdded } from "@/lib/org-id";
import { ownedIds } from "@/lib/organizations";
import { getMemberships, getTeamContext, getTeamName, memberKey, teamLabel } from "@/lib/team";
import { getWorkspace } from "@/lib/db";
import { shareBase } from "@/lib/custom-domain";
import { requestOrigin } from "@/lib/origin";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Connect the extension", robots: { index: false } };

export default async function ExtensionConnectPage({ searchParams }: { searchParams: Promise<{ after?: string; from?: string }> }) {
  // Straight after joining a team: connect quietly, then carry on to the dashboard.
  const params = await searchParams;
  const afterJoin = params.after === "join";
  // The last onboarding step: "Connected", then the dashboard.
  const onboarding = params.from === "onboarding";
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  const workspace = team.workspace;
  const origin = await requestOrigin();
  // Admins' extensions use the workspace key. A team member's extension gets its own key, which
  // can only upload their recordings (and stops working if they're removed from the team).
  let uploadKey = workspace?.upload_key ?? "";
  let keyError = false;
  if (workspace && team.role === "member") {
    uploadKey = await memberKey(workspace, user.id).catch((err) => {
      console.error("Could not create the member's extension key", err);
      keyError = true;
      return "";
    });
  }

  // Every organization of theirs and every team they're still on: the extension keeps its
  // connections to these, and forgets the ones they've left.
  const [mine, memberships] = await Promise.all([ownedIds(user.id), getMemberships(user.id)]);
  const teams = (await Promise.all([...mine, ...memberships.map((m) => m.owner_id)].map((id) => getWorkspace(id)))).flatMap((ws) => (ws ? [ws.space] : []));

  return (
    <FocusPage foot={false}>
      {workspace && keyError ? (
        <>
          <FocusHead icon="refresh-cw" title="Your team’s storage needs an update">
            Ask your admin to press Update in their library, then come back here.
          </FocusHead>
          <Link href="/dashboard" className={btn("primary", "lg", "mt-7 w-full")}>
            Go to the library
          </Link>
        </>
      ) : workspace ? (
        <ExtensionHandoff
          org={team.ownerId}
          afterJoin={afterJoin}
          onboarding={onboarding}
          config={{
            version: 1,
            email: user.email,
            userId: user.id,
            space: workspace.space,
            uploadUrl: workspace.worker_url,
            uploadKey,
            // Which organization this connection records into, for the extension's "Save to" picker.
            // It tells whether that's theirs by its admin's account, so that's what it's sent.
            ownerId: team.adminId,
            teamName:
              team.role === "member" || isAdded(team.ownerId)
                ? teamLabel(team.owner, await getTeamName(team.ownerId).catch(() => null))
                : await ownPlaceName(user.id, mine.length > 1),
            mediaBase: `${MEDIA_URL}/${workspace.space}`,
            playerBase: shareBase(workspace, origin),
            teams,
          }}
        />
      ) : (
        <>
          <FocusHead icon="cloud" title="Connect Cloudflare first">
            {team.role === "member"
              ? "Your team’s admin hasn’t connected it yet. Once they do, come back here."
              : "The extension needs to know where to save your videos. Connect it from your library, then come back."}
          </FocusHead>
          <Link href="/dashboard" className={btn("primary", "lg", "mt-7 w-full")}>
            Go to your library
          </Link>
        </>
      )}
    </FocusPage>
  );
}

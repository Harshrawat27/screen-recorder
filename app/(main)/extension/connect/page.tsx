import type { Metadata } from "next";
import Link from "next/link";
import { FocusHead, FocusPage } from "@/components/app/focus";
import { btn } from "@/components/app/ui";
import { ExtensionHandoff } from "@/components/extension-handoff";
import { MEDIA_URL } from "@/lib/config";
import { getMemberships, getTeamContext, getTeamName, listMembers, memberKey, teamLabel } from "@/lib/team";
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

  // Every team they're still on, so the extension can forget the ones they've left.
  const ownerIds = [user.id, ...(await getMemberships(user.id)).map((m) => m.owner_id)];
  const teams = (await Promise.all(ownerIds.map((id) => getWorkspace(id)))).flatMap((ws) => (ws ? [ws.space] : []));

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
          afterJoin={afterJoin}
          onboarding={onboarding}
          config={{
            version: 1,
            email: user.email,
            userId: user.id,
            space: workspace.space,
            uploadUrl: workspace.worker_url,
            uploadKey,
            // Which team this connection records into, for the extension's "Save to" picker.
            ownerId: team.ownerId,
            teamName: team.role === "member" ? teamLabel(team.owner, await getTeamName(team.ownerId).catch(() => null)) : (await listMembers(user.id)).length ? "Your team" : "Personal",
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

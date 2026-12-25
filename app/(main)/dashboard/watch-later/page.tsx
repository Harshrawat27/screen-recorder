import type { Metadata } from "next";
import { Page } from "@/components/app/page";
import { TopBar } from "@/components/app/top-bar";
import { Empty } from "@/components/app/ui";
import { LibraryActions } from "@/components/library-ui";
import { SavedVideos } from "@/components/saved-videos";
import { pages } from "@/lib/dashboard-pages";
import { getPersonal, personalEnabled, resolveVideos } from "@/lib/personal";
import { requireSession } from "@/lib/session";
import { firstName, getTeamContext } from "@/lib/team";

export const metadata: Metadata = { title: pages.watchLater.title, robots: { index: false } };

export default async function WatchLaterPage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  const workspace = team.workspace;
  return (
    <>
      <TopBar title={pages.watchLater.title}>
        <LibraryActions />
      </TopBar>
      <Page>
        {personalEnabled(workspace) ? (
          // eslint-disable-next-line react-hooks/purity -- a server component: runs once per request
          <SavedVideos videos={await resolveVideos(await getPersonal(workspace, user.id, "watch_later"))} kind="watch_later" now={Date.now()} />
        ) : (
          <Empty icon="bookmark" title={workspace ? "Update to turn this on" : "Connect Cloudflare first"}>
            {!workspace
              ? "This list is kept in your own Cloudflare."
              : team.role === "member"
                ? `This list is kept in your team’s Cloudflare. Ask ${firstName(team.owner)} to press Update.`
                : "This list is kept in your own Cloudflare. Press Update in the sidebar to add it."}
          </Empty>
        )}
      </Page>
    </>
  );
}

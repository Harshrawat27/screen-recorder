import type { Metadata } from "next";
import { Page } from "@/components/app/page";
import { TopBar } from "@/components/app/top-bar";
import { LibraryActions } from "@/components/library-ui";
import { OfflineVideos } from "@/components/local-studio";
import { pages } from "@/lib/dashboard-pages";

export const metadata: Metadata = { title: pages.offline.title, robots: { index: false } };

// Studio recordings kept by the extension in this browser. Opens even before Cloudflare is
// connected (see the dashboard layout); saving one to a share link needs Cloudflare.
export default function OfflinePage() {
  return (
    <>
      <TopBar title={pages.offline.title}>
        <LibraryActions />
      </TopBar>
      <Page>
        <OfflineVideos />
      </Page>
    </>
  );
}

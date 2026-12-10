import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-ui";
import { OfflineVideos } from "@/components/local-studio";
import { pages } from "@/lib/dashboard-pages";

export const metadata: Metadata = { title: pages.offline.title, robots: { index: false } };

// Studio recordings kept by the extension in this browser. Opens even before Cloudflare is
// connected (see the dashboard layout); saving one to a share link needs Cloudflare.
export default function OfflinePage() {
  return (
    <main className="px-5 py-8 sm:px-10 sm:py-10">
      <PageHeader title={pages.offline.title} description={pages.offline.description} />
      <div className="mt-8">
        <OfflineVideos />
      </div>
    </main>
  );
}

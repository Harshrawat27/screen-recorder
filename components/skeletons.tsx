import { Page } from "@/components/app/page";
import { TopBar } from "@/components/app/top-bar";
import { videoGrid } from "@/components/app/video-card";
import { type DashboardPage, pages } from "@/lib/dashboard-pages";
import "./skeleton.css";

// Loading screens for the dashboard. The page's name is real (it never changes); only what waits
// for data is a placeholder, shaped like what it stands in for.

export function Block({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton rounded-[6px] ${className}`} />;
}

/** Same grid as the real videos, so cards land exactly where the placeholders were. */
export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={videoGrid}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <Block className="aspect-video w-full rounded-card!" />
          <Block className="mt-3 h-4 w-3/4" />
          <Block className="mt-2 h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

/** Any page that lists videos. `tools`: it has a row of tabs and buttons above them. */
export function VideoPageSkeleton({ page, tools = false }: { page: DashboardPage | null; tools?: boolean }) {
  return (
    <>
      <TopBar title={page ? pages[page].title : ""} />
      <Page busy>
        {tools && (
          <div className="mb-6 flex h-9 items-center justify-between">
            <Block className="h-4 w-40" />
            <Block className="h-7 w-44 rounded-control!" />
          </div>
        )}
        <VideoGridSkeleton />
      </Page>
    </>
  );
}

/** One section of the settings window. */
export function SettingsSkeleton() {
  return (
    <div aria-busy="true">
      <Block className="h-5 w-28" />
      <div className="mt-3 divide-y divide-line border-t border-line">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex h-[72px] items-center justify-between gap-4">
            <div>
              <Block className="h-4 w-32" />
              <Block className="mt-2 h-3 w-52" />
            </div>
            <Block className="h-9 w-24 rounded-control!" />
          </div>
        ))}
      </div>
    </div>
  );
}

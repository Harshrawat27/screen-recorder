"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/app/icon";
import { Toaster, toast } from "@/components/app/toast";
import { iconBtn } from "@/components/app/ui";
import { Picture } from "@/components/app/video-card";
import { PageLogo } from "@/components/page-logo";
import { SharedMenu, useOpened } from "@/components/shared-with-me";
import { setTheme, useTheme } from "@/components/theme-toggle";
import type { PageColors, PageLogo as Logo } from "@/lib/page-theme";
import type { SharedItem } from "@/lib/shared-folders";
import { site } from "@/lib/site";

// What a folder's link opens (app/(main)/f): its logo, its name and its videos, in the folder's own
// colors. No view counts, and nothing to change here.

export type SharedVideo = { id: string; title: string; href: string; thumb: string | null; length: string | null };

export function SharedFolder({
  space,
  id,
  name,
  logo,
  colors,
  videos,
  badge,
  known,
  mine,
}: {
  space: string;
  id: string;
  name: string;
  logo: Logo | null;
  colors: PageColors | null;
  videos: SharedVideo[];
  /** "Recorded with Showthrough", as on the video pages. */
  badge: boolean;
  /** Signed in with a confirmed email: its owner sees that they opened it, if they were added. */
  known: boolean;
  /** Shared with this person, who can keep it in their dashboard or leave. */
  mine: Pick<SharedItem, "by" | "offList"> | null;
}) {
  const router = useRouter();
  useOpened(space, id, known, () => toast("Saved in your dashboard", { label: "Show", run: () => router.push(`/dashboard/shared/${space}/${id}`) }));
  const theme = useTheme();
  const other = theme === "dark" ? "Light colors" : "Dark colors";
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1088px] flex-col px-4 sm:px-6">
      <header className="flex items-center gap-4 pb-8 pt-14 max-sm:gap-3 max-sm:pb-6 max-sm:pt-6">
        {logo && (
          <>
            <PageLogo logo={logo} colors={colors} box={{ width: 200, height: 56 }} className="shrink-0 max-sm:hidden" />
            <PageLogo logo={logo} colors={colors} box={{ width: 120, height: 44 }} className="shrink-0 sm:hidden" />
          </>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="line-clamp-2 text-display break-words max-sm:text-title">{name}</h1>
          <p className="text-muted">
            {videos.length} video{videos.length === 1 ? "" : "s"}
          </p>
        </div>
        {/* A page with its own colors has them for everyone. */}
        {!colors && (
          <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={other} title={other} className={iconBtn()}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
          </button>
        )}
        {mine && (
          <SharedMenu
            page
            item={{ space, id, name, ...mine }}
            onLeft={() => {
              toast(`You left ${name}`, { label: "OK", run: () => {} });
              router.push("/dashboard/shared");
            }}
          />
        )}
      </header>
      <main className="flex-1 pb-12">
        {videos.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-x-6 gap-y-8">
            {videos.map((video) => (
              <li key={video.id} className="min-w-0">
                <Link href={video.href} prefetch={false} className="group block rounded-card">
                  <Picture src={video.thumb} length={video.length} />
                  <span className="mt-2.5 line-clamp-2 break-words font-semibold group-hover:underline group-hover:underline-offset-2">{video.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-16 text-center text-muted">There’s nothing in this folder yet.</p>
        )}
      </main>
      {badge && (
        <footer className="pb-8 text-small text-faint">
          Recorded with{" "}
          <Link href="/" className="font-medium text-muted underline decoration-line-strong underline-offset-4 hover:text-text">
            {site.name}
          </Link>
          . Stored in the sender&rsquo;s own cloud.
        </footer>
      )}
      <Toaster />
    </div>
  );
}

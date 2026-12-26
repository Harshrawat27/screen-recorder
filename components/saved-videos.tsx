"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/app/icon";
import { Empty } from "@/components/app/ui";
import { Picture, cardMeta, cardTitle, onPicture, pictureActions, videoGrid } from "@/components/app/video-card";
import type { SavedVideo } from "@/lib/personal";

// The Recent and Watch later grids. Videos can be anyone's, so cards only link to the share page;
// Watch later cards can also be removed.

const DAY = 864e5;

/** Groups by the day they were watched, in the viewer's own time. */
function byDay(videos: SavedVideo[], now: number, zone: string | undefined) {
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: zone });
  const today = day(now);
  const yesterday = day(now - DAY);
  const name = (ms: number) => (day(ms) === today ? "Today" : day(ms) === yesterday ? "Yesterday" : now - ms < 7 * DAY ? "Earlier this week" : "Before that");
  const groups: { title: string; videos: SavedVideo[] }[] = [];
  for (const video of videos) {
    const title = name(video.at);
    if (groups.at(-1)?.title === title) groups.at(-1)!.videos.push(video);
    else groups.push({ title, videos: [video] });
  }
  return groups;
}

const PrivateTag = () => (
  <span className="flex items-center gap-1.5">
    <Icon name="lock" size={12} />
    Private
  </span>
);

export function SavedVideos({ videos, kind, now }: { videos: SavedVideo[]; kind: "recent" | "watch_later"; now: number }) {
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  const [failed, setFailed] = useState<string | null>(null);
  // The server doesn't know the viewer's time zone: UTC first, theirs as soon as the page runs.
  const [zone, setZone] = useState<string | undefined>("UTC");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows it
  useEffect(() => setZone(undefined), []);
  const shown = videos.filter((v) => !removed.has(`${v.space}/${v.id}`));

  async function remove(video: SavedVideo) {
    const key = `${video.space}/${video.id}`;
    setRemoved((prev) => new Set(prev).add(key));
    setFailed(null);
    const res = await fetch("/api/watch-later", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ space: video.space, videoId: video.id }),
    }).catch(() => null);
    if (!res?.ok) {
      setRemoved((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      setFailed("Couldn’t remove that video. Please try again.");
    }
  }

  const when = (ms: number) => {
    const at = new Date(ms);
    const time = at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone });
    if (now - ms < 7 * DAY) return `${at.toLocaleDateString("en-US", { weekday: "short", timeZone: zone })} ${time}`;
    return at.toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: zone });
  };

  if (!shown.length) return kind === "recent" ? <NothingWatched /> : <NothingSaved />;
  const groups = kind === "recent" ? byDay(shown, now, zone) : [{ title: "", videos: shown }];
  return (
    <>
      {failed && (
        <p role="alert" className="mb-4 text-small text-danger">
          {failed}
        </p>
      )}
      {groups.map((group, i) => (
        <section key={group.title} className={i ? "mt-8" : ""}>
          {group.title && <h2 className="mb-3.5 text-heading">{group.title}</h2>}
          <div className={videoGrid}>
            {group.videos.map((video) => (
              <article key={`${video.space}/${video.id}`} className="group relative min-w-0">
                <a href={video.href} target="_blank" className="block rounded-card">
                  <Picture src={video.thumb} length={video.length} tag={!video.thumb && <PrivateTag />} />
                  <span className={cardTitle}>{video.title}</span>
                  <span className={cardMeta}>{when(video.at)}</span>
                </a>
                {kind === "watch_later" && (
                  <div className={pictureActions}>
                    <button type="button" onClick={() => remove(video)} aria-label={`Remove “${video.title}” from Watch later`} title="Remove from Watch later" className={`${onPicture} w-7`}>
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

export const NothingWatched = () => (
  <Empty icon="clock" title="Nothing watched yet">
    Videos you watch, yours or someone else&rsquo;s, show up here. The last 25 are kept.
  </Empty>
);
export const NothingSaved = () => (
  <Empty icon="bookmark" title="Nothing saved">
    Press Save on any video someone sends you and it waits here.
  </Empty>
);

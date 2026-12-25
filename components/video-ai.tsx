"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { clock } from "@/components/app/player-controls";
import "./video-ai.css";

// Captions, title, summary and chapters, written by the sender's own Cloudflare (Workers AI)
// while they record. Right after Stop the share page opens while the last part is still being
// written: whoever recorded it sees it come together; viewers see the result once it's there.

export type VideoAi = {
  status: "none" | "working" | "done" | "failed" | "quota";
  stage: string | null;
  title: string | null;
  summary: string | null;
  chapters: { at: number; title: string }[];
  captions: string | null;
  transcript: string | null;
  language: string | null;
  empty: boolean;
};
export type Line = { start: number; end: number; text: string };

const POLL_MS = 2000;
const GIVE_UP_MS = 5 * 60 * 1000;
// A recording that just finished may not have its ai.json for a moment: keep asking this long.
const FRESH_MS = 20_000;

/** ai.json for a video, asked again every 2 seconds while it's being written. */
export function useVideoAi(space: string, id: string, on: boolean, fresh: boolean) {
  const [ai, setAi] = useState<VideoAi | null>(null);
  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    let timer: number | undefined;
    const opened = Date.now();
    const load = () => {
      fetch(`/api/v/${space}/${id}/ai`, { cache: "no-store" })
        .then((res) => (res.ok ? (res.json() as Promise<VideoAi>) : null))
        .catch(() => null)
        .then((data) => {
          if (cancelled) return;
          if (data) setAi(data);
          const age = Date.now() - opened;
          const again = data?.status === "working" ? age < GIVE_UP_MS : (!data || data.status === "none") && fresh && age < FRESH_MS;
          if (again) timer = window.setTimeout(load, POLL_MS);
        });
    };
    load();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [space, id, on, fresh]);
  return ai;
}

/** The transcript's lines, once there is one. */
export function useTranscript(url: string | null) {
  const [lines, setLines] = useState<Line[] | null>(null);
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    fetch(url)
      .then((res) => (res.ok ? (res.json() as Promise<Line[]>) : null))
      .catch(() => null)
      .then((data) => !cancelled && setLines(Array.isArray(data) ? data : []));
    return () => {
      cancelled = true;
    };
  }, [url]);
  return url ? lines : null;
}

const stepIcon = {
  waiting: <span className="mx-[5px] size-1.5 rounded-full bg-line-strong" />,
  active: <Icon name="loader-circle" className="animate-spin" />,
  done: <Icon name="check" className="ai-pop text-success" />,
};

/** What whoever recorded it sees while captions, the title and the summary are written. */
export function AiWorking({ ai }: { ai: VideoAi }) {
  const summaryStage = ai.stage === "summary";
  const steps = [
    ["Captions", summaryStage ? "done" : "active"],
    ["Title", ai.title ? "done" : summaryStage ? "active" : "waiting"],
    ["Summary", summaryStage ? "active" : "waiting"],
  ] as const;
  return (
    <section aria-live="polite" className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-card border border-line bg-ground px-4 py-3">
      <p>
        <span className="font-medium">Writing captions, a title and a summary.</span> <span className="text-muted">Ready in a few seconds.</span>
      </p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {steps.map(([label, state]) => (
          <li key={label} className={`flex items-center gap-1.5 text-small ${state === "waiting" ? "text-faint" : "text-text"}`}>
            {stepIcon[state]}
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The summary and chapters under the video. */
export function AiSummary({ ai, onSeek }: { ai: VideoAi; onSeek: (sec: number) => void }) {
  if (!ai.summary && !ai.chapters.length) return null;
  return (
    <section className="ai-reveal mt-6 border-t border-line pt-5">
      <h2 className="text-heading">Summary</h2>
      {ai.summary && <p className="mt-1.5 max-w-[75ch] text-pretty">{ai.summary}</p>}
      {ai.chapters.length > 0 && (
        <ol className="-mx-2 mt-3 grid gap-x-4 sm:grid-cols-2">
          {ai.chapters.map((c) => (
            <li key={`${c.at}-${c.title}`}>
              <button type="button" onClick={() => onSeek(c.at)} className="flex w-full cursor-pointer items-baseline gap-3 rounded-control px-2 py-1.5 text-left transition-colors duration-75 hover:bg-sunken">
                <span className="tabular w-8 shrink-0 text-small text-faint">{clock(c.at)}</span>
                <span className="min-w-0 truncate">{c.title}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Problems, for whoever recorded it only. */
export function AiProblem({ ai }: { ai: VideoAi }) {
  return (
    <p className="mt-6 rounded-card border border-line bg-ground px-4 py-3 text-muted">
      {ai.status === "quota"
        ? "Cloudflare’s free AI for today is used up, so this video has no captions or summary."
        : "Captions and the summary couldn’t be written for this video."}
    </p>
  );
}

/** The transcript in the side panel: the line being spoken is highlighted; a click jumps there. */
export function Transcript({
  lines,
  video,
  onSeek,
}: {
  lines: Line[] | null;
  video: React.RefObject<HTMLVideoElement | null>;
  onSeek: (sec: number) => void;
}) {
  const [now, setNow] = useState(0);
  const listRef = useRef<HTMLOListElement | null>(null);
  const follow = useRef(true);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const tick = () => setNow(el.currentTime);
    tick();
    el.addEventListener("timeupdate", tick);
    el.addEventListener("seeked", tick);
    return () => {
      el.removeEventListener("timeupdate", tick);
      el.removeEventListener("seeked", tick);
    };
  }, [video]);
  const current = lines ? lines.findLastIndex((l) => l.start <= now + 0.15) : -1;
  // Keep the spoken line in view, unless the reader scrolled away on purpose.
  useEffect(() => {
    if (!follow.current || current < 0 || !listRef.current) return;
    listRef.current.querySelector<HTMLElement>(`[data-line="${current}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [current]);

  if (!lines) {
    return (
      <div aria-hidden className="space-y-4 py-5">
        {[0.9, 0.7, 0.85, 0.6].map((w, i) => (
          <span key={i} className="ai-shimmer block h-3 rounded" style={{ width: `${w * 100}%` }} />
        ))}
      </div>
    );
  }
  if (!lines.length) return <p className="py-12 text-center text-muted">Nothing was said in this video.</p>;
  return (
    <ol
      ref={listRef}
      onWheel={() => (follow.current = false)}
      onTouchMove={() => (follow.current = false)}
      className="-mx-2 flex-1 py-2.5 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
    >
      {lines.map((l, i) => (
        <li key={i} data-line={i}>
          <button
            type="button"
            onClick={() => {
              follow.current = true;
              onSeek(l.start);
            }}
            aria-current={i === current || undefined}
            className="flex w-full cursor-pointer gap-3 rounded-control p-2 text-left transition-colors duration-75 hover:bg-sunken aria-[current]:bg-sunken"
          >
            <span className="tabular w-8 shrink-0 text-small text-faint">{clock(l.start)}</span>
            <span className="min-w-0 text-pretty">{l.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

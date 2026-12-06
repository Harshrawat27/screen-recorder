"use client";

import { useEffect, useRef, useState } from "react";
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

const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
};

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

function Sparkle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M12 2.5c.5 3.9 1.4 5.9 2.9 7.2 1.4 1.2 3.3 1.8 6.6 2.3-3.3.5-5.2 1.1-6.6 2.3-1.5 1.3-2.4 3.3-2.9 7.2-.5-3.9-1.4-5.9-2.9-7.2C7.7 13.1 5.8 12.5 2.5 12c3.3-.5 5.2-1.1 6.6-2.3C10.6 8.4 11.5 6.4 12 2.5z"
        fill="currentColor"
      />
    </svg>
  );
}

function Step({ label, state }: { label: string; state: "waiting" | "active" | "done" }) {
  return (
    <li className={`flex items-center gap-2 text-sm transition-colors ${state === "waiting" ? "text-faint" : "text-text"}`}>
      <span className="grid size-5 place-items-center">
        {state === "done" ? (
          <svg viewBox="0 0 20 20" aria-hidden className="ai-pop size-5 text-[#f35733]">
            <circle cx="10" cy="10" r="9" fill="currentColor" />
            <path d="M6 10.4l2.6 2.6L14.2 7.4" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : state === "active" ? (
          <span className="size-4 animate-spin rounded-full border-2 border-line-strong border-t-[#f35733]" />
        ) : (
          <span className="size-2 rounded-full bg-line-strong" />
        )}
      </span>
      <span className={state === "active" ? "font-semibold" : ""}>{label}</span>
    </li>
  );
}

/** What whoever recorded it sees while captions, the title and the summary are written. */
export function AiWorking({ ai }: { ai: VideoAi }) {
  const summaryStage = ai.stage === "summary";
  const captions = summaryStage ? "done" : "active";
  const title = ai.title ? "done" : summaryStage ? "active" : "waiting";
  const summary = summaryStage ? "active" : "waiting";
  return (
    <section className="ai-card mt-6 rounded-panel p-[1.5px]" aria-live="polite">
      <div className="rounded-[calc(var(--radius-panel)-1.5px)] bg-surface p-5">
        <div className="flex items-center gap-3">
          <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-sunken">
            <Sparkle className="ai-twinkle size-5 text-[#f35733]" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">Writing captions, title and summary</p>
            <p className="text-sm text-muted">On your own Cloudflare. Ready in a few seconds.</p>
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
          <Step label="Captions" state={captions} />
          <Step label="Title" state={title} />
          <Step label="Summary" state={summary} />
        </ul>
        <div aria-hidden className="mt-4 space-y-2">
          {[0.92, 0.78, 0.55].map((w, i) => (
            <span key={i} className="ai-shimmer block h-3 rounded" style={{ width: `${w * 100}%`, animationDelay: `${i * 120}ms` }} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** The summary and chapters under the video. */
export function AiSummary({ ai, onSeek }: { ai: VideoAi; onSeek: (sec: number) => void }) {
  if (!ai.summary && !ai.chapters.length) return null;
  return (
    <section className="ai-reveal mt-6 rounded-panel border border-line bg-surface p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-muted">
        <Sparkle className="size-4 text-[#f35733]" />
        Summary
      </h2>
      {ai.summary && <p className="mt-2 text-[15px] leading-relaxed">{ai.summary}</p>}
      {ai.chapters.length > 0 && (
        <ol className="mt-4 grid gap-1 border-t border-line pt-3 sm:grid-cols-2">
          {ai.chapters.map((c) => (
            <li key={`${c.at}-${c.title}`}>
              <button
                type="button"
                onClick={() => onSeek(c.at)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sunken"
              >
                <span className="tabular rounded-md bg-sunken px-1.5 py-0.5 text-[13px] font-semibold">{clock(c.at)}</span>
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
    <p className="mt-6 flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-3 text-sm text-muted">
      <Sparkle className="size-4 shrink-0 text-faint" />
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
      <div aria-hidden className="space-y-4 px-5 py-5">
        {[0.9, 0.7, 0.85, 0.6].map((w, i) => (
          <span key={i} className="ai-shimmer block h-3 rounded" style={{ width: `${w * 100}%` }} />
        ))}
      </div>
    );
  }
  if (!lines.length) return <p className="px-5 py-10 text-center text-sm text-muted">Nothing was said in this video.</p>;
  return (
    <ol
      ref={listRef}
      onWheel={() => (follow.current = false)}
      onTouchMove={() => (follow.current = false)}
      className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4"
    >
      {lines.map((l, i) => (
        <li key={i} data-line={i}>
          <button
            type="button"
            onClick={() => {
              follow.current = true;
              onSeek(l.start);
            }}
            className={`flex w-full gap-3 rounded-lg px-2 py-1.5 text-left text-[15px] leading-relaxed transition-colors ${
              i === current ? "bg-sunken" : "hover:bg-sunken/60"
            }`}
          >
            <span className="tabular w-10 shrink-0 pt-0.5 text-[13px] font-semibold text-muted">{clock(l.start)}</span>
            <span className={i === current ? "text-text" : "text-text/80"}>{l.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

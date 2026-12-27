"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/app/icon";
import { useReady } from "@/components/app/ready";
import { clock } from "@/components/app/player-controls";
import { Meter, btn, iconBtn } from "@/components/app/ui";
import { AI_VERSION, type AiMode, type Line, STUCK_MS, type VideoAi, isAutoTitle } from "@/lib/video-ai";
import type { CaptionGrant } from "@/lib/write-captions";
import "./video-ai.css";

// Captions, title, summary and chapters on the share page. The extension has them written while
// recording, so they're there when this page opens; the last words follow in a second or two, and
// the summary after that. Other videos (uploads, edits, the Mac app, older ones) are written from
// here, by whoever may change them: by themselves when they're new, otherwise at the press of a button.

const FRESH_MS = 15_000; // how long to wait for the extension's own to show up
const GIVE_UP_MS = 5 * 60 * 1000;

/** What's known about a video's captions, asked again while they're being written. */
function useStored(space: string, id: string, first: VideoAi | null, on: boolean, fresh: boolean) {
  const [ai, setAi] = useState(first);
  const [round, setRound] = useState(0);
  const latest = useRef(first);
  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    let timer = 0;
    const opened = Date.now();
    const next = () => {
      const age = Date.now() - opened;
      const now = latest.current;
      const again = now?.status === "working" ? age < GIVE_UP_MS : round > 0 ? age < 8000 : (!now || now.status === "none") && fresh && age < FRESH_MS;
      if (again) timer = window.setTimeout(load, age < 15_000 ? 700 : 1500);
    };
    const load = () =>
      fetch(`/api/v/${space}/${id}/ai`, { cache: "no-store" })
        .then((res) => (res.ok ? (res.json() as Promise<VideoAi>) : null))
        .catch(() => null)
        .then((data) => {
          if (cancelled) return;
          if (data) {
            latest.current = data;
            setAi((before) => (before && JSON.stringify({ ...before, idle: 0 }) === JSON.stringify({ ...data, idle: 0 }) && (data.status !== "working" || data.idle < STUCK_MS) ? before : data));
          }
          next();
        });
    // The page came with what there was a moment ago.
    if (latest.current && !round) next();
    else timer = window.setTimeout(load, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [space, id, on, fresh, round]);
  const refresh = useCallback(() => setRound((n) => n + 1), []);
  return { ai, refresh };
}

/** The transcript's lines. Newer ones take the place of older ones without anything disappearing. */
function useLines(url: string | null) {
  const [lines, setLines] = useState<Line[] | null>(null);
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    fetch(url)
      .then((res) => (res.ok ? (res.json() as Promise<Line[]>) : null))
      .catch(() => null)
      .then((data) => !cancelled && Array.isArray(data) && setLines(data));
    return () => {
      cancelled = true;
    };
  }, [url]);
  return url ? lines : null;
}

export type AiHandle = {
  mode: AiMode;
  ai: VideoAi | null;
  lines: Line[] | null;
  /** Written from this page right now: 0 to 1, or null. */
  writing: number | null;
  problem: "quota" | "failed" | null;
  /** The last words are still on their way. */
  coming: boolean;
  /** The summary is being written. */
  summing: boolean;
  /** The written title, for a video that still has its automatic one. */
  title: string | null;
  /** That title is a moment away: show a space for it instead of "Recording, 26 Dec…". */
  titleComing: boolean;
  /** Whether the transcript has a place in the panel. */
  shown: boolean;
  write: () => void;
};

/**
 * Everything about a video's captions. `owner`: whoever may change it. `ready`: the video is
 * finished, so its sound can be read. `src`: its playlist.
 */
export function useVideoAi({
  space,
  id,
  mode,
  first,
  owner,
  fresh,
  ready,
  src,
  title,
}: {
  space: string;
  id: string;
  mode: AiMode;
  first: VideoAi | null;
  owner: boolean;
  fresh: boolean;
  ready: boolean;
  src: string;
  title: string | null;
}): AiHandle {
  const on = mode === "on";
  const { ai, refresh } = useStored(space, id, first, on, fresh && owner);
  const lines = useLines(on ? (ai?.transcript ?? null) : null);
  const [writing, setWriting] = useState<number | null>(null);
  const [problem, setProblem] = useState<AiHandle["problem"]>(null);
  const [waited, setWaited] = useState(false);
  const run = useRef<AbortController | null>(null);
  useEffect(() => () => run.current?.abort(), []);

  const api = `/api/v/${space}/${id}/ai`;
  const post = useCallback(
    (action: string) => fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) }),
    [api],
  );

  const write = useCallback(async () => {
    if (run.current) return;
    const abort = (run.current = new AbortController());
    setProblem(null);
    setWriting(0);
    try {
      const res = await post("write");
      if (res.status === 402) return; // the upgrade popup opens by itself
      if (!res.ok) throw new Error();
      const grant = (await res.json()) as CaptionGrant;
      const { writeCaptions } = await import("@/lib/write-captions");
      await writeCaptions({ grant, source: src, title, signal: abort.signal, onProgress: (done) => !abort.signal.aborted && setWriting(done) });
      refresh();
    } catch (err) {
      if (!abort.signal.aborted) setProblem((err as { kind?: string }).kind === "quota" ? "quota" : "failed");
    } finally {
      run.current = null;
      if (!abort.signal.aborted) setWriting(null);
    }
  }, [post, refresh, src, title]);

  // Whoever was writing them stopped halfway: the browser was closed, say.
  const stuck = ai?.status === "working" && ai.idle > STUCK_MS && writing === null;
  const nothing = !ai || ai.status === "none";
  useEffect(() => {
    if (!fresh) return;
    const timer = window.setTimeout(() => setWaited(true), FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [fresh]);
  // By itself, once: a new video whose recorder doesn't write captions, or one that was just edited.
  const started = useRef(false);
  const auto = on && owner && ready && writing === null && (ai?.status === "wanted" || (stuck && ai?.stage !== "summary") || (fresh && waited && nothing));
  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
    void write();
  }, [auto, write]);
  // The summary didn't come: ask once more.
  const asked = useRef(false);
  const again = on && owner && ((ai?.status === "done" && ai.again) || (stuck && ai?.stage === "summary"));
  useEffect(() => {
    if (!again || asked.current) return;
    asked.current = true;
    post("summary").then(refresh, () => {});
  }, [again, post, refresh]);

  const working = ai?.status === "working" && !stuck;
  const coming = working && ai.stage === "captions";
  // Nothing yet, but the recording ended a moment ago: it's on its way.
  const expected = on && owner && fresh && nothing && !waited;
  return {
    mode,
    ai: on ? ai : null,
    lines,
    writing,
    problem: problem ?? (ai?.status === "quota" ? "quota" : ai?.status === "failed" ? "failed" : null),
    coming,
    summing: working && !ai.summary && (ai.stage === "summary" || Boolean(ai.transcript)),
    title: on && isAutoTitle(title) ? (ai?.title ?? null) : null,
    titleComing: on && owner && fresh && isAutoTitle(title) && !ai?.title && (expected || working),
    shown: owner ? mode !== "none" : on && Boolean(ai?.transcript),
    write,
  };
}

/** The chapter being played. */
export const chapterAt = (chapters: VideoAi["chapters"], sec: number) => chapters.findLastIndex((c) => c.at <= sec + 0.2);

/** Where a video is, as React state: four times a second while it plays. */
export function useTime(video: React.RefObject<HTMLVideoElement | null>, on: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const el = video.current;
    if (!el || !on) return;
    const tick = () => setNow(el.currentTime);
    tick();
    el.addEventListener("timeupdate", tick);
    el.addEventListener("seeked", tick);
    return () => {
      el.removeEventListener("timeupdate", tick);
      el.removeEventListener("seeked", tick);
    };
  }, [video, on]);
  return now;
}

const Bars = ({ widths }: { widths: number[] }) => (
  <span aria-hidden className="block space-y-2.5">
    {widths.map((w, i) => (
      <span key={i} className="ai-shimmer block h-3 rounded-[6px]" style={{ width: `${w}%` }} />
    ))}
  </span>
);

/** The summary and the chapters, under the video. */
export function AiSummary({ ai, summing, video, onSeek }: { ai: VideoAi; summing: boolean; video: React.RefObject<HTMLVideoElement | null>; onSeek: (sec: number) => void }) {
  const { summary, chapters } = ai;
  const now = useTime(video, chapters.length > 0);
  const on = chapterAt(chapters, now);
  if (!summary && !chapters.length && !summing) return null;
  return (
    <section className={`mt-6 border-t border-line pt-5 ${chapters.length ? "grid gap-x-10 gap-y-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
      {(summary || summing) && (
        <div aria-busy={!summary}>
          <h2 className="text-heading">Summary</h2>
          {summary ? (
            <p className="ai-reveal mt-1.5 max-w-[68ch] text-pretty">{summary}</p>
          ) : (
            <div className="mt-3 max-w-[620px]">
              <span className="sr-only">Writing the summary</span>
              <Bars widths={[96, 88, 54]} />
            </div>
          )}
        </div>
      )}
      {chapters.length > 0 && (
        <div className="ai-reveal">
          <h2 className="text-heading">Chapters</h2>
          <ol className="-ml-2 mt-1">
            {chapters.map((c, i) => (
              <li key={`${c.at}-${c.title}`}>
                <button
                  type="button"
                  onClick={() => onSeek(c.at)}
                  aria-current={i === on || undefined}
                  className="flex w-full cursor-pointer items-baseline gap-3 rounded-control px-2 py-1.5 text-left transition-colors duration-75 hover:bg-sunken aria-[current]:bg-sunken"
                >
                  <span className="tabular w-8 shrink-0 text-small text-faint">{clock(c.at)}</span>
                  <span className="min-w-0 truncate">{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/** A state of the transcript, in the middle of the panel. */
function Middle({ icon, title, note, children }: { icon: IconName; title: string; note?: string; children?: React.ReactNode }) {
  return (
    <div className="grid flex-1 place-items-center py-14 text-center lg:pb-20">
      <div className="max-w-[264px]">
        <Icon name={icon} size={22} className="mx-auto mb-3 text-faint" />
        <p className="font-semibold text-pretty">{title}</p>
        {note && <p className="mt-1 text-pretty text-muted">{note}</p>}
        {children && <div className="mt-4">{children}</div>}
      </div>
    </div>
  );
}

/** When Cloudflare's free amount starts again: midnight UTC, on this person's clock. */
const startsAgain = () => {
  const next = new Date();
  next.setUTCHours(24, 0, 0, 0);
  return next.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

/** The Transcript tab: the lines, or why there are none and what to do about it. */
export function Transcript({ handle, video, onSeek }: { handle: AiHandle; video: React.RefObject<HTMLVideoElement | null>; onSeek: (sec: number) => void }) {
  const { mode, ai, lines, writing, problem, coming, write } = handle;
  const { ready } = useReady();
  const start = () => ready("ai", write, { as: "captions:write" });

  if (mode === "plan")
    return (
      <Middle icon="captions" title="Captions, a title and a summary" note="Written for every video you record.">
        <button type="button" onClick={start} className={btn("secondary")}>
          See plans
        </button>
      </Middle>
    );
  if (mode === "update")
    return (
      <Middle icon="captions" title={`Captions need version ${AI_VERSION}`}>
        <button type="button" onClick={start} className={btn("secondary")}>
          Update
          <Icon name="arrow-up-right" size={14} />
        </button>
      </Middle>
    );
  if (lines?.length) return <Lines lines={lines} more={coming || writing !== null} video={video} onSeek={onSeek} />;
  if (writing !== null)
    return (
      <Middle icon="captions" title="Listening to your video" note="Keep this page open.">
        <Meter value={writing * 100} label="Listening" calm className="mx-auto w-[180px]" />
      </Middle>
    );
  if (problem)
    return (
      <Middle
        icon={problem === "quota" ? "clock" : "circle-alert"}
        title={problem === "quota" ? "Cloudflare’s free AI is used up for today" : "The captions didn’t finish"}
        note={problem === "quota" ? `It starts again at ${startsAgain()}.` : undefined}
      >
        <button type="button" onClick={start} className={btn("secondary")}>
          Try again
        </button>
      </Middle>
    );
  if (ai?.status === "done" && ai.empty) return <Middle icon="mic-off" title="Nothing was said in this video" />;
  // On its way: just recorded, or the lines themselves are being fetched.
  if (ai?.status === "working" || ai?.status === "wanted" || ai?.transcript || handle.titleComing)
    return (
      <div className="py-5">
        <span className="sr-only">Writing the captions</span>
        <Bars widths={[90, 70, 85, 60]} />
      </div>
    );
  return (
    <Middle icon="captions" title="No captions yet">
      <button type="button" onClick={start} className={btn("secondary")}>
        Write captions
      </button>
    </Middle>
  );
}

/** The word being looked for, marked. */
function Marked({ text, word }: { text: string; word: string }) {
  const at = word ? text.toLowerCase().indexOf(word) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="ai-mark">{text.slice(at, at + word.length)}</mark>
      <Marked text={text.slice(at + word.length)} word={word} />
    </>
  );
}

/** The line being spoken is marked, and stays in view; pressing one goes there. */
function Lines({ lines, more, video, onSeek }: { lines: Line[]; more: boolean; video: React.RefObject<HTMLVideoElement | null>; onSeek: (sec: number) => void }) {
  const now = useTime(video, true);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const listRef = useRef<HTMLOListElement | null>(null);
  const follow = useRef(true);
  const word = query.trim().toLowerCase();
  const found = useMemo(() => lines.map((line, i) => ({ line, i })).filter(({ line }) => !word || line.text.toLowerCase().includes(word)), [lines, word]);
  const current = now > 0 ? lines.findLastIndex((l) => l.start <= now + 0.15) : -1;
  // Keep the spoken line in view, unless the reader scrolled away on purpose or is looking for a word.
  // Only the list scrolls: on a phone it's part of the page, and that stays where it is.
  useEffect(() => {
    const list = listRef.current;
    if (!follow.current || word || current < 0 || !list || list.scrollHeight <= list.clientHeight + 1) return;
    const row = list.querySelector<HTMLElement>(`[data-line="${current}"]`);
    if (!row) return;
    const top = row.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight - 24) {
      list.scrollTo({ top: Math.max(0, top - list.clientHeight / 3), behavior: "smooth" });
    }
  }, [current, word]);

  async function copy() {
    await navigator.clipboard.writeText(lines.map((l) => `${clock(l.start)}  ${l.text}`).join("\n")).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <div className="flex items-center gap-1 pb-1.5 pt-3">
        <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-control bg-sunken px-2.5 text-faint focus-within:ring-1 focus-within:ring-text max-sm:h-11">
          <Icon name="search" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="Find a word"
            aria-label="Find a word"
            className="min-w-0 flex-1 bg-transparent text-text outline-none! placeholder:text-faint max-sm:text-base [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        <button type="button" onClick={copy} aria-label={copied ? "Copied" : "Copy the transcript"} title={copied ? "Copied" : "Copy the transcript"} className={iconBtn()}>
          <Icon name={copied ? "check" : "copy"} size={18} />
        </button>
      </div>
      <ol
        ref={listRef}
        onWheel={() => (follow.current = false)}
        onTouchMove={() => (follow.current = false)}
        className="relative -mx-2 flex-1 pb-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
      >
        {found.map(({ line, i }) => (
          <li key={i} data-line={i}>
            <button
              type="button"
              onClick={() => {
                follow.current = true;
                onSeek(line.start);
              }}
              aria-current={i === current || undefined}
              className="flex w-full cursor-pointer items-baseline gap-3 rounded-control p-2 text-left transition-colors duration-75 hover:bg-sunken aria-[current]:bg-sunken"
            >
              <span className="tabular min-w-8 shrink-0 text-small text-faint">{clock(line.start)}</span>
              <span className="min-w-0 break-words text-pretty">
                <Marked text={line.text} word={word} />
              </span>
            </button>
          </li>
        ))}
        {more && !word && (
          <li className="py-2 pl-[52px] pr-2">
            <span className="sr-only">The last words are on their way</span>
            <Bars widths={[92, 60]} />
          </li>
        )}
        {word && !found.length && <li className="py-12 text-center text-muted">Nobody says “{query.trim()}”.</li>}
      </ol>
    </>
  );
}

"use client";

import Hls from "hls.js";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/app/icon";
import { type Chapter, type Mark, PlayerControls } from "@/components/app/player-controls";
import { Light, btn } from "@/components/app/ui";
import { MovingPreview } from "@/components/moving-preview";
import { type CaptionLine, captionLines } from "@/lib/caption-lines";
import { previewPart } from "@/lib/preview-part";
import { site } from "@/lib/site";

type Status = "loading" | "preparing" | "ready" | "live" | "missing" | "blocked" | "unsupported";

// A link opened the moment a recording starts or finishes can arrive before the video's files
// do. Until this long after the page opened, "not found" means "not there yet": keep checking.
// Longer when the extension opened the page straight after Finish.
const WAIT_FOR_VIDEO_MS = 12_000;
const WAIT_WHEN_FINISHING_MS = 30_000;
const RETRY_EVERY_MS = 1_500;

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function readSource(hash: string | null): string | null | undefined {
  if (hash === null) return undefined; // server render: not known yet
  const src = new URLSearchParams(hash.replace(/^#/, "")).get("src");
  if (!src) return null;
  try {
    const url = new URL(src);
    return url.protocol === "https:" || url.hostname === "localhost" ? url.toString() : null;
  } catch {
    return null;
  }
}

const messages: Record<Exclude<Status, "loading" | "preparing" | "ready" | "live">, { title: string; body: string }> = {
  missing: {
    title: "This video isn't available",
    body: "The link may be incomplete, or the video was deleted. Ask the person who sent it for a new link.",
  },
  blocked: {
    title: "This video can't be loaded",
    body: "The storage it lives in isn't allowing this page to play it. If it's your video, check your bucket's CORS settings.",
  },
  unsupported: {
    title: "This browser can't play the video",
    body: "Try opening the link in Chrome, Safari, Edge or Firefox.",
  },
};

type Meta = { title?: string | null; createdAt?: number | null; durationSec?: number | null };

function recordedAgo(ms: number) {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Plays an HLS recording. Pass `src` (short links), or it reads #src= from the URL (older links). */
export function Player({
  src: srcProp,
  metaUrl,
  poster,
  finishing = false,
  onVideo,
  belowVideo,
  bare = false,
  fill = false,
  captions = null,
  captionsLanguage = null,
  chapters,
  previewDuration = null,
  marks,
  onRefused,
}: {
  src?: string;
  metaUrl?: string;
  poster?: string;
  finishing?: boolean;
  /** Receives the <video> element, e.g. so comments can read and jump to the current time. */
  onVideo?: (video: HTMLVideoElement | null) => void;
  /** Shown right under the video (reactions). */
  belowVideo?: React.ReactNode;
  /** Just the video: the page around it shows the title, stats and Copy link (share pages). */
  bare?: boolean;
  /** Fill the whole window edge to edge, with no rounded corners (embeds). */
  fill?: boolean;
  /** Captions (WebVTT), shown on the video until someone turns them off. */
  captions?: string | null;
  captionsLanguage?: string | null;
  /** The track is cut where one begins, and the one being played is named next to the time. */
  chapters?: Chapter[];
  /** The video's length: until it's played, a few silent seconds of it loop instead of the picture. */
  previewDuration?: number | null;
  /** Comments, shown as faces above the track. */
  marks?: Mark[];
  /**
   * The files aren't given out (any more): the video was locked, or this page has been open so long
   * that its pass ran out. Answers whether something changed (a new `src`, another page); then it
   * goes on where it was.
   */
  onRefused?: () => Promise<boolean>;
} = {}) {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => null);
  const src = srcProp ?? readSource(hash);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [openedAt] = useState(() => Date.now());

  // Title and date. meta.json is written when the upload completes, so keep asking until it's there.
  useEffect(() => {
    if (!metaUrl) return;
    let cancelled = false;
    let timer: number | undefined;
    const load = (attempt: number) => {
      fetch(metaUrl, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null)
        .then((data) => {
          if (cancelled) return;
          if (data) setMeta(data);
          else if (attempt < 40) timer = window.setTimeout(() => load(attempt + 1), 2000);
        });
    };
    load(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [metaUrl]);
  const frame = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Also kept as state: the controls are drawn once there's a video to control.
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const attach = useCallback(
    (el: HTMLVideoElement | null) => {
      videoRef.current = el;
      onVideo?.(el);
      setVideo(el);
    },
    [onVideo],
  );
  const [status, setStatus] = useState<Status>("loading");
  // The <video> is swapped for a message while there's a problem; captions go on the new one.
  const broken = status === "missing" || status === "blocked" || status === "unsupported";
  // Captions come from the sender's storage, another site: read them here and hand the player a
  // local copy, so the browser has them without the video itself needing CORS mode. The controls
  // draw them; the browser does it itself only in an iPhone's own full screen.
  const [captionsShown, setCaptionsShown] = useState<CaptionLine[]>([]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !captions) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    let track: HTMLTrackElement | null = null;
    fetch(captions)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((text) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(new Blob([text], { type: "text/vtt" }));
        track = document.createElement("track");
        track.kind = "captions";
        track.src = objectUrl;
        const lang = captionsLanguage || "en";
        track.srclang = lang;
        let label = "Captions";
        try {
          label = new Intl.DisplayNames([navigator.language || "en"], { type: "language" }).of(lang) ?? label;
        } catch {}
        track.label = label;
        const added = track;
        added.addEventListener("load", () => {
          const cues = Array.from(added.track.cues ?? []) as VTTCue[];
          setCaptionsShown(captionLines(cues.map((c) => ({ start: c.startTime, end: c.endTime, text: c.getCueAsHTML().textContent ?? "" }))));
        });
        video.appendChild(added);
        added.track.mode = "hidden"; // read, not drawn
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      track?.remove();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [captions, captionsLanguage, broken]);
  const [attempt, setAttempt] = useState(0);
  const refusedRef = useRef(onRefused);
  useEffect(() => {
    refusedRef.current = onRefused;
  }, [onRefused]);
  // Where it was when its files were refused, to go on from there with the new ones.
  const resume = useRef<{ at: number; playing: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    let retryTimer: number | undefined;

    let gone = false;
    const refused = async () => {
      resume.current = { at: video.currentTime, playing: !video.paused };
      if (!(await refusedRef.current?.().catch(() => false)) && !gone) setStatus("missing");
    };
    const from = resume.current;
    resume.current = null;
    if (from?.playing) video.addEventListener("loadedmetadata", () => void video.play().catch(() => {}), { once: true });

    // Not there yet (or not reachable yet): show the loader and try again shortly.
    // After WAIT_FOR_VIDEO_MS, show the real error.
    const notFound = (finalStatus: Status) => {
      if (Date.now() - openedAt < (finishing ? WAIT_WHEN_FINISHING_MS : WAIT_FOR_VIDEO_MS)) {
        setStatus("preparing");
        retryTimer = window.setTimeout(() => setAttempt((n) => n + 1), RETRY_EVERY_MS);
      } else {
        setStatus(finalStatus);
      }
    };

    // Chrome, Firefox, Edge: hls.js. Start fetching right away so playback is instant on click.
    if (Hls.isSupported()) {
      // startPosition 0: a video still finishing its upload plays from the start, not the end.
      const hls = new Hls({ startFragPrefetch: true, backBufferLength: 60, startPosition: from?.at ?? 0 });
      hls.on(Hls.Events.LEVEL_LOADED, (_event, data) => setStatus(data.details.live ? "live" : "ready"));
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          const code = data.response?.code ?? 0;
          if (code === 403 && refusedRef.current) {
            void refused();
            hls.destroy();
            return;
          }
          hls.destroy();
          notFound(code === 0 ? "blocked" : "missing");
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          setStatus("unsupported");
          hls.destroy();
        }
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      return () => {
        gone = true;
        // New addresses for the same video go on from here.
        resume.current ??= { at: video.currentTime, playing: !video.paused };
        window.clearTimeout(retryTimer);
        hls.destroy();
      };
    }

    // Safari plays HLS natively.
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      const onReady = () => {
        if (from) video.currentTime = from.at;
        setStatus("ready");
      };
      const onError = async () => {
        // Safari doesn't say why.
        const res = refusedRef.current ? await fetch(src, { cache: "no-store" }).catch(() => null) : null;
        if (gone) return;
        if (res?.status === 403) void refused();
        else notFound("missing");
      };
      video.addEventListener("loadedmetadata", onReady);
      video.addEventListener("error", onError);
      video.src = src;
      return () => {
        gone = true;
        // New addresses for the same video go on from here.
        resume.current ??= { at: video.currentTime, playing: !video.paused };
        window.clearTimeout(retryTimer);
        video.removeEventListener("loadedmetadata", onReady);
        video.removeEventListener("error", onError);
        video.removeAttribute("src");
        video.load();
      };
    }

    const id = window.setTimeout(() => setStatus("unsupported"), 0);
    return () => window.clearTimeout(id);
  }, [src, attempt, openedAt, finishing]);

  // The moving preview goes away for good once the video plays, or is moved (a comment's time).
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || started) return;
    const start = () => setStarted(true);
    const moved = () => video.currentTime > 1 && setStarted(true);
    video.addEventListener("play", start);
    video.addEventListener("seeking", moved);
    return () => {
      video.removeEventListener("play", start);
      video.removeEventListener("seeking", moved);
    };
  }, [started, broken]);
  const preview = src && !started && !finishing && status === "ready" && previewDuration && previewDuration >= 3 ? previewPart(previewDuration) : null;

  const shown: Status = src === null ? "missing" : status;
  const problem = shown === "missing" || shown === "blocked" || shown === "unsupported" ? messages[shown] : null;

  async function copyLink() {
    // Short links: the clean link, without ?finishing. Older links keep their #src=.
    await navigator.clipboard.writeText(srcProp ? `${window.location.origin}${window.location.pathname}` : window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const length = previewDuration ?? null;
  const box = "grid size-full place-items-center p-6 text-center text-white";
  return (
    <div>
      <div
        ref={frame}
        tabIndex={-1}
        className={`${fill ? "h-dvh w-full" : "aspect-video max-sm:-mx-4 sm:rounded-card"} relative overflow-hidden bg-stage outline-none! [&:fullscreen]:rounded-none`}
      >
        {problem ? (
          <div role="alert" className={`absolute inset-0 ${box}`}>
            <div className="max-w-[340px]">
              <Icon name={shown === "missing" ? "link-2-off" : "monitor-x"} size={28} className="mx-auto" />
              <h1 className="mt-3.5 text-heading">{problem.title}</h1>
              <p className="mt-1 text-pretty text-white/65">{problem.body}</p>
            </div>
          </div>
        ) : (
          <video ref={attach} playsInline preload="auto" poster={poster} className="absolute inset-0 size-full" aria-label="Shared screen recording" />
        )}
        {video && !problem && shown !== "preparing" && <PlayerControls video={video} frame={frame} length={length} marks={marks} captions={captions ? captionsShown : null} chapters={chapters} live={shown === "live" && !finishing} square={fill} />}
        {preview && src && (
          <MovingPreview
            src={src}
            start={preview.start}
            end={preview.end}
            onPlay={() => {
              setStarted(true);
              frame.current?.focus({ preventScroll: true });
              void videoRef.current?.play().catch(() => {});
            }}
          />
        )}
        {shown === "preparing" && (
          <div role="status" className={`absolute inset-0 bg-stage ${box}`}>
            <div>
              <Icon name="loader-circle" size={28} className="mx-auto animate-spin" />
              <p className="mt-3.5 text-heading font-semibold">{finishing ? "Finishing the upload" : "Getting your video ready"}</p>
              <p className="mt-1 text-white/65">A few more seconds. This page starts on its own.</p>
            </div>
          </div>
        )}
        {shown === "live" && (
          <span role="status" className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-[6px] bg-[rgb(14_14_14/0.82)] px-2.5 py-1 text-small font-medium text-white">
            {finishing ? <Icon name="loader-circle" size={14} className="animate-spin" /> : <Light className="rec-dot mx-[3px]" />}
            {finishing ? "Finishing the upload" : "Recording now"}
          </span>
        )}
      </div>

      {belowVideo}

      {!bare && (
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {meta?.title && <h1 className="text-title">{meta.title}</h1>}
            <p className="mt-1 text-muted" suppressHydrationWarning>
              {meta?.createdAt && <>Recorded {recordedAgo(meta.createdAt)}. </>}
              Recorded with{" "}
              <Link href="/" className="font-medium text-text underline decoration-line-strong underline-offset-4 hover:decoration-current">
                {site.name}
              </Link>
              .
            </p>
          </div>
          {!problem && (
            <button type="button" onClick={copyLink} className={btn("primary")}>
              <Icon name={copied ? "check" : "link"} />
              {copied ? "Link copied" : "Copy link"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EmailSignIn, GoogleSignInButton, OrDivider } from "@/components/auth-buttons";
import { Logo } from "@/components/header";
import { Player } from "@/components/player";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui";
import { CtaButtons, CtaOwnerTools, useCta } from "@/components/video-cta";
import { VideoDownloads } from "@/components/video-download";
import { site } from "@/lib/site";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import "./video-social.css";
import { openUpgrade } from "@/components/upgrade";
import { AiProblem, AiSummary, AiWorking, Transcript, useTranscript, useVideoAi } from "@/components/video-ai";

// The share page. A top bar with the title, stats and every tool (Copy link, the owner's
// buttons, download and sharing, Watch later); the video with its call-to-action buttons and
// reactions under it; comments in a panel on the right. The panel's frame is drawn straight
// away with placeholder rows, so the video never jumps when comments arrive.
// Anyone can type a comment or tap a reaction; if they aren't signed in, a sign-in dialog
// opens and what they did is posted as soon as they're back.

type Comment = {
  id: string;
  name: string;
  image: string | null;
  body: string;
  atSec: number | null;
  createdAt: number;
  /** A reply: the top-level comment it sits under. */
  parentId?: string | null;
  mine: boolean;
  canDelete: boolean;
};
type Reaction = { emoji: string; count: number; mine: boolean };
/** A reaction with the moment it was tapped, shown among the comments. */
type Moment = { key: string; name: string; image: string | null; emoji: string; atSec: number | null; mine: boolean };
type Me = { id: string; name: string; image: string | null };
type Social =
  | {
      enabled: true;
      /** The sender is on the free plan: they see the panel, and using it offers the upgrade. */
      locked?: boolean;
      /** The sender's backend can keep replies (version 8). */
      replies?: boolean;
      isOwner: boolean;
      me: Me | null;
      views: number;
      comments: Comment[];
      reactions: Reaction[];
      moments?: Moment[];
    }
  | { enabled: false; reason: string; isOwner?: boolean; me?: Me | null };
type Pending =
  | { type: "comment"; body: string; atSec: number | null; parentId?: string | null }
  | { type: "react"; emoji: string; atSec: number | null };

const REFRESH_MS = 20_000;

const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
};

function recordedAgo(ms: number) {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function ago(ms: number) {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ms).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

const plural = (n: number, word: string) =>
  `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

function Face({ name, image, small = false }: { name: string; image: string | null; small?: boolean }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        referrerPolicy="no-referrer"
        className={`${small ? "size-6" : "size-8"} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`grid ${small ? "size-6 text-[11px]" : "size-8 text-[13px]"} shrink-0 place-items-center rounded-full bg-sunken font-bold`}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** A comment's text. A reply that starts with "@Name" shows the name highlighted. */
function CommentBody({ text, names }: { text: string; names: string[] }) {
  const name = text.startsWith("@")
    ? names.filter((n) => text.startsWith(`@${n}`)).sort((a, b) => b.length - a.length)[0]
    : undefined;
  if (!name) return <>{text}</>;
  return (
    <>
      <span className="font-semibold text-brand-ink">@{name}</span>
      {text.slice(name.length + 1)}
    </>
  );
}

export function VideoSocial({
  space,
  id,
  src,
  metaUrl,
  poster,
  finishing,
  durationSec = null,
  title: initialTitle,
  description = null,
  createdAt: initialCreatedAt,
  commentsOn,
  badge,
  image = null,
  downloadLocked = false,
  editLocked = false,
  aiOn = false,
  owner = false,
  signInUrl = null,
  emailSignIn = false,
}: {
  space: string;
  id: string;
  src: string;
  metaUrl: string;
  poster: string;
  finishing: boolean;
  /** The video's length, for the moving preview. Null while it's still uploading. */
  durationSec?: number | null;
  /** From meta.json, read on the server so the top bar is there from the first paint. */
  title: string | null;
  /** Imported from Loom with a description. */
  description?: string | null;
  createdAt: number | null;
  /** Whether this video's backend has comments, known on the server so the layout never jumps. */
  commentsOn: boolean;
  /** "Recorded with Showthrough": always on the free plan; paid senders can turn it off. */
  badge: boolean;
  /** A screenshot instead of a video: the picture's address. Comments then have no moment. */
  image?: string | null;
  /** Downloading a screenshot is on the paid plan: the owner's button offers the upgrade. */
  downloadLocked?: boolean;
  /** The editor is on the paid plan: the owner's Edit button offers the upgrade. */
  editLocked?: boolean;
  /** The sender's plan and backend write captions, a title and a summary (version 8). */
  aiOn?: boolean;
  /** Whoever recorded it (or the admin) is looking: they see captions and the summary being written. */
  owner?: boolean;
  /** Opened on the sender's own domain: signing in happens on showthrough.com, at this address. */
  signInUrl?: string | null;
  /** Email sign-in is set up on the server (lib/email.ts). */
  emailSignIn?: boolean;
}) {
  const api = `/api/v/${space}/${id}/social`;
  const cta = useCta(space, id);
  const [meta, setMeta] = useState({ title: initialTitle, createdAt: initialCreatedAt });
  const [copied, setCopied] = useState(false);
  // Just recorded: captions and the summary may still be on their way.
  const [fresh] = useState(() => finishing || (initialCreatedAt !== null && Date.now() - initialCreatedAt < 3 * 60 * 1000));
  const ai = useVideoAi(space, id, aiOn && !image, fresh);
  // A full-page screenshot is shown at the full width and scrolls with the page, not shrunk to fit.
  const [tallShot, setTallShot] = useState(false);
  const aiDone = ai?.status === "done" ? ai : null;
  const lines = useTranscript(aiDone?.transcript ?? null);
  const [tab, setTab] = useState<"comments" | "transcript">("comments");
  // The written title replaces "Recording, 6 Dec…" in meta.json: show it once it's there.
  useEffect(() => {
    if (!aiDone?.title) return;
    let cancelled = false;
    fetch(metaUrl, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data: { title?: string | null } | null) => {
        if (!cancelled && data?.title) setMeta((m) => (m.title === data.title ? m : { ...m, title: data.title ?? m.title }));
      });
    return () => {
      cancelled = true;
    };
  }, [aiDone?.title, metaUrl]);

  // A video opened right after recording may not have its title yet: keep asking for a bit.
  useEffect(() => {
    if (meta.title) return;
    let cancelled = false;
    let timer: number | undefined;
    const load = (attempt: number) => {
      fetch(metaUrl, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null)
        .then((data: { title?: string | null; createdAt?: number | null } | null) => {
          if (cancelled) return;
          if (data?.title) setMeta({ title: data.title, createdAt: data.createdAt ?? null });
          else if (attempt < 40) timer = window.setTimeout(() => load(attempt + 1), 2000);
        });
    };
    load(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [meta.title, metaUrl]);

  async function copyLink() {
    // The clean link, without ?finishing.
    await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}`).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }
  const pendingKey = `showthrough:pending:${space}/${id}`;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const watched = useRef(new WeakSet<HTMLVideoElement>());
  const [social, setSocial] = useState<Social | null>(null);
  // Watch later: only for signed-in people whose own workspace can keep the list.
  const [later, setLater] = useState<{ enabled: boolean; saved: boolean } | null>(null);
  const signedIn = Boolean(social?.me);
  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    fetch(`/api/watch-later?space=${space}&videoId=${id}`)
      .then((res) => res.json())
      .then((data: { enabled: boolean; saved: boolean }) => !cancelled && setLater(data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [signedIn, space, id]);

  async function toggleLater() {
    if (!later) return;
    const saved = !later.saved;
    setLater({ ...later, saved });
    const res = await fetch("/api/watch-later", {
      method: saved ? "POST" : "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ space, videoId: id }),
    }).catch(() => null);
    if (!res?.ok) setLater({ ...later, saved: !saved });
  }
  const [draft, setDraft] = useState("");
  const [draftAt, setDraftAt] = useState<number | null>(null);
  // The video's listeners outlive renders, so they read the draft from here.
  const draftRef = useRef("");
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  // Replies: which threads are open, and the reply being written (under `thread`, answering `to`).
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [reply, setReply] = useState<{ thread: string; to: string; text: string } | null>(null);
  const [replyPosting, setReplyPosting] = useState(false);
  const [replyError, setReplyError] = useState("");
  const openThread = (thread: string) => setOpen((o) => (o.has(thread) ? o : new Set(o).add(thread)));
  const [signInOpen, setSignInOpen] = useState(false);
  const [burst, setBurst] = useState<{ emoji: string; key: number } | null>(
    null,
  );
  const counted = useRef(false);
  // The comment list scrolls on its own; after posting, bring the new comment into view.
  const listRef = useRef<HTMLOListElement | null>(null);
  const scrollToComment = useRef<string | null>(null);
  // A comment to bring into view and flash, once it's on screen (a reply may be in a closed thread).
  const flashComment = useRef<string | null>(null);
  useEffect(() => {
    if (!listRef.current) return;
    const id = scrollToComment.current;
    if (id) {
      scrollToComment.current = null;
      const el = listRef.current.querySelector<HTMLElement>(`[data-comment="${CSS.escape(id)}"]`);
      el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    const flash = flashComment.current;
    const target = flash ? listRef.current.querySelector<HTMLElement>(`[data-comment="${CSS.escape(flash)}"]`) : null;
    if (target) {
      flashComment.current = null;
      target.scrollIntoView({ block: "center", behavior: "smooth" });
      target.classList.add("comment-flash");
      window.setTimeout(() => target.classList.remove("comment-flash"), 2600);
    }
  });
  const resumed = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(api, { cache: "no-store" });
      if (res.ok) setSocial((await res.json()) as Social);
    } catch {
      // Keep what's on screen; the next refresh will try again.
    }
  }, [api]);

  // First load, then refresh while the page is open, and when the tab comes back into view.
  useEffect(() => {
    const first = window.setTimeout(load, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  // Opened from a notification (?c=<comment id>): bring that comment into view and flash it once,
  // opening its thread first if it's a reply.
  const linked = useRef(false);
  useEffect(() => {
    if (linked.current || !social?.enabled) return;
    linked.current = true;
    const id = new URLSearchParams(window.location.search).get("c");
    const target = id ? social.comments.find((c) => c.id === id) : undefined;
    if (!target) return;
    flashComment.current = target.id;
    const thread = target.parentId;
    // Deferred, so the thread opens after this render.
    const timer = window.setTimeout(() => (thread ? openThread(thread) : setOpen((o) => new Set(o))), 0);
    return () => window.clearTimeout(timer);
  }, [social]);

  // A screenshot counts as viewed when the page opens; it has no moments to pin comments to.
  useEffect(() => {
    if (!image || counted.current) return;
    counted.current = true;
    fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "view" }) })
      .then((res) => res.json())
      .then((data: { counted?: boolean; views?: number }) => {
        if (data.counted && typeof data.views === "number") setSocial((s) => (s && s.enabled ? { ...s, views: data.views as number } : s));
      })
      .catch(() => {});
  }, [image, api]);

  const now = () => {
    if (image) return null;
    const t = videoRef.current?.currentTime;
    return typeof t === "number" && Number.isFinite(t)
      ? Math.round(t * 10) / 10
      : null;
  };

  // A view counts the first time the video starts playing.
  const onVideo = useCallback(
    (video: HTMLVideoElement | null) => {
      videoRef.current = video;
      if (!video) return;
      const onPlay = () => {
        if (counted.current) return;
        counted.current = true;
        fetch(api, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "view" }),
        })
          .then((res) => res.json())
          .then((data: { counted?: boolean; views?: number }) => {
            if (data.counted && typeof data.views === "number") {
              setSocial((s) =>
                s && s.enabled ? { ...s, views: data.views as number } : s,
              );
            }
          })
          .catch(() => {});
      };
      // While a comment is started but still empty: playing again drops its time (the next
      // comment gets a fresh one), and moving the video while paused moves the time with it.
      const onResume = () => {
        if (!draftRef.current.trim()) setDraftAt(null);
      };
      const onSeeked = () => {
        if (!draftRef.current.trim() && video.paused) setDraftAt((at) => (at === null ? at : now()));
      };
      // The player hands over the same element on every render; listen to it only once.
      if (watched.current.has(video)) return;
      watched.current.add(video);
      video.addEventListener("play", onPlay);
      video.addEventListener("play", onResume);
      video.addEventListener("seeked", onSeeked);
    },
    [api],
  );

  async function send(action: Pending): Promise<boolean> {
    const res = await fetch(api, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        action.type === "comment"
          ? { action: "comment", body: action.body, atSec: action.atSec, parentId: action.parentId ?? null }
          : { action: "react", emoji: action.emoji, atSec: action.atSec },
      ),
    });
    if (res.status === 401) {
      sessionStorage.setItem(pendingKey, JSON.stringify(action));
      setSignInOpen(true);
      return false;
    }
    if (!res.ok) throw new Error("Couldn't post that. Try again.");
    if (action.type === "comment") {
      const { comment } = (await res.json()) as { comment: Comment };
      setSocial((s) =>
        s && s.enabled ? { ...s, comments: [...s.comments, comment] } : s,
      );
      if (comment.parentId) openThread(comment.parentId);
      scrollToComment.current = comment.id;
    }
    return true;
  }

  function react(emoji: string, atSec: number | null) {
    if (social?.enabled && social.locked) return openUpgrade("comments");
    setBurst({ emoji, key: Date.now() });
    setSocial((s) =>
      s && s.enabled
        ? {
            ...s,
            reactions: s.reactions.map((r) =>
              r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r,
            ),
            // Show it in the panel right away; the next refresh brings the saved list.
            moments: s.me
              ? [
                  ...(s.moments ?? []),
                  { key: `local-${Date.now()}`, name: s.me.name, image: s.me.image, emoji, atSec, mine: true },
                ]
              : s.moments,
          }
        : s,
    );
    send({ type: "react", emoji, atSec }).catch(() => load());
  }

  // Back from signing in: post what they were doing before the dialog opened.
  useEffect(() => {
    if (resumed.current || !social || !social.enabled || !social.me) return;
    resumed.current = true;
    const saved = sessionStorage.getItem(pendingKey);
    if (!saved) return;
    sessionStorage.removeItem(pendingKey);
    let action: Pending;
    try {
      action = JSON.parse(saved) as Pending;
    } catch {
      return;
    }
    const id = window.setTimeout(() => {
      if (action.type === "react") react(action.emoji, action.atSec);
      else
        send(action).catch(() =>
          setError(action.parentId ? "Your reply didn't post. Try again." : "Your comment didn't post. Try again."),
        );
    }, 0);
    return () => window.clearTimeout(id);
    // Runs once, when the signed-in viewer first loads (guarded by `resumed`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [social, pendingKey]);

  // Starting a comment pauses the video and pins the comment to that moment.
  function startDraft() {
    if (social?.enabled && social.locked) {
      (document.activeElement as HTMLElement | null)?.blur();
      return openUpgrade("comments");
    }
    if (draftAt !== null || draft) return;
    const video = videoRef.current;
    if (video && !video.paused) video.pause();
    setDraftAt(now());
  }

  function seek(sec: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = sec;
    video.play().catch(() => {});
  }

  async function submit() {
    const body = draft.trim();
    if (!body || posting) return;
    if (!social || !social.enabled) return;
    const action: Pending = { type: "comment", body, atSec: draftAt };
    if (!social.me) {
      sessionStorage.setItem(pendingKey, JSON.stringify(action));
      setSignInOpen(true);
      return;
    }
    setPosting(true);
    setError("");
    try {
      if (await send(action)) {
        setDraft("");
        setDraftAt(null);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPosting(false);
    }
  }

  function tapReaction(emoji: string) {
    if (!social || !social.enabled) return;
    const atSec = now();
    if (!social.me) {
      sessionStorage.setItem(
        pendingKey,
        JSON.stringify({ type: "react", emoji, atSec } satisfies Pending),
      );
      setSignInOpen(true);
      return;
    }
    react(emoji, atSec);
  }

  async function remove(commentId: string) {
    setSocial((s) =>
      s && s.enabled
        ? { ...s, comments: s.comments.filter((c) => c.id !== commentId && c.parentId !== commentId) }
        : s,
    );
    await fetch(api, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "delete", commentId }),
    }).catch(() => {});
    load();
  }

  /** Opens the reply box under a thread. Answering a reply starts it with "@Name ". */
  function startReply(thread: string, to: Comment) {
    if (social?.enabled && social.locked) return openUpgrade("comments");
    openThread(thread);
    setReplyError("");
    setReply({ thread, to: to.id, text: to.id === thread || to.mine ? "" : `@${to.name} ` });
  }

  async function submitReply() {
    if (!reply || replyPosting || !social?.enabled) return;
    const body = reply.text.trim();
    if (!body) return;
    const action: Pending = { type: "comment", body, atSec: null, parentId: reply.to };
    if (!social.me) {
      sessionStorage.setItem(pendingKey, JSON.stringify(action));
      setSignInOpen(true);
      return;
    }
    setReplyPosting(true);
    setReplyError("");
    try {
      if (await send(action)) setReply(null);
    } catch {
      setReplyError("Couldn't post your reply. Try again.");
    } finally {
      setReplyPosting(false);
    }
  }

  const enabled = social?.enabled === true ? social : null;
  // Replies under each top-level comment, oldest first.
  const repliesOf = new Map<string, Comment[]>();
  for (const c of enabled?.comments ?? []) {
    if (!c.parentId) continue;
    const list = repliesOf.get(c.parentId) ?? [];
    list.push(c);
    repliesOf.set(c.parentId, list);
  }
  for (const list of repliesOf.values()) list.sort((a, b) => a.createdAt - b.createdAt);
  // Comments in the order they happen in the video; general comments (no time) after.
  const comments = enabled
    ? enabled.comments.filter((c) => !c.parentId).sort(
        (a, b) =>
          (a.atSec ?? Infinity) - (b.atSec ?? Infinity) ||
          a.createdAt - b.createdAt,
      )
    : [];
  // Comments and timed reactions together, in video order. Reactions without a time (tapped
  // before the video loaded) only count in the bar.
  const feed: ({ kind: "comment"; at: number; item: Comment } | { kind: "moment"; at: number; item: Moment })[] = [
    ...comments.map((c) => ({ kind: "comment" as const, at: c.atSec ?? Infinity, item: c })),
    ...(enabled?.moments ?? [])
      .filter((m) => m.atSec !== null)
      .map((m) => ({ kind: "moment" as const, at: m.atSec as number, item: m })),
  ].sort((a, b) => a.at - b.at);
  const statsLine = (
    <p className="flex min-h-5 flex-wrap items-center gap-x-2 text-sm text-muted">
      {/* Worked out on the server too, where the clock, time zone and date format differ:
          let the browser's version win instead of failing the whole page's hydration. */}
      {meta.createdAt && (
        <span suppressHydrationWarning>
          {image ? "Captured" : "Recorded"} {recordedAgo(meta.createdAt)}
        </span>
      )}
      {commentsOn &&
        (enabled ? (
          <>
            {meta.createdAt && <span aria-hidden>·</span>}
            <span>{plural(enabled.views, "view")}</span>
            <span aria-hidden>·</span>
            <span>{plural(enabled.comments.length, "comment")}</span>
          </>
        ) : social === null ? (
          <span aria-hidden className="animate-pulse bg-sunken h-3.5 w-28 rounded" />
        ) : null)}
    </p>
  );

  const watchLater = later?.enabled && (
    <button
      type="button"
      onClick={toggleLater}
      aria-pressed={later.saved}
      className={buttonClass("secondary", "sm", later.saved ? "border-text bg-sunken" : "")}
    >
      <svg viewBox="0 0 24 24" fill={later.saved ? "currentColor" : "none"} aria-hidden className="size-4">
        <path
          d="M7 4h10a1.2 1.2 0 0 1 1.2 1.2V20L12 16l-6.2 4V5.2A1.2 1.2 0 0 1 7 4z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
      {later.saved ? "Saved for later" : image ? "Save for later" : "Watch later"}
    </button>
  );

  const topBar = (
    <header className="shrink-0 border-b border-line">
      <div className="px-5 py-4 sm:px-8">
        <div className="flex items-center gap-4">
          <Logo />
          <span aria-hidden className="hidden h-6 w-px bg-line sm:block" />
          <div className="hidden min-w-0 flex-1 sm:block">
            {owner && meta.title ? (
              <EditableTitle id={id} title={meta.title} onSaved={(title) => setMeta((m) => ({ ...m, title }))} className="text-xl font-semibold tracking-[-0.01em]" />
            ) : (
              <h1 className="truncate text-xl font-semibold tracking-[-0.01em]">
                {meta.title || <span aria-hidden className="animate-pulse bg-sunken inline-block h-5 w-56 rounded align-middle" />}
              </h1>
            )}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <button type="button" onClick={copyLink} className={buttonClass("primary", "sm")}>
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
        </div>
        {/* On phones the title gets its own line. */}
        {meta.title && (
          <div className="mt-3 sm:hidden">
            {owner ? (
              <EditableTitle id={id} title={meta.title} onSaved={(title) => setMeta((m) => ({ ...m, title }))} className="text-lg font-semibold leading-snug" />
            ) : (
              <h1 className="text-lg font-semibold leading-snug">{meta.title}</h1>
            )}
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:mt-3">
          {statsLine}
          <div className="flex flex-wrap items-center gap-2">
            <CtaOwnerTools cta={cta} space={space} id={id} image={image} downloadLocked={downloadLocked} editLocked={editLocked} title={meta.title} fresh={fresh} />
            {watchLater}
          </div>
        </div>
      </div>
    </header>
  );

  const reactionBar = commentsOn ? (
    <div className="mt-4 flex justify-center">
      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-line bg-surface p-1.5" aria-label="Reactions">
        {enabled
          ? enabled.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                onClick={() => tapReaction(r.emoji)}
                aria-label={`React with ${r.emoji}`}
                className={`relative inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[15px] transition-colors ${
                  r.mine ? "bg-sunken ring-1 ring-text" : "hover:bg-sunken"
                }`}
              >
                <span className="text-lg leading-none">{r.emoji}</span>
                {r.count > 0 && <span className="tabular text-sm font-semibold text-muted">{r.count}</span>}
                {burst?.emoji === r.emoji && (
                  <span key={burst.key} aria-hidden className="reaction-burst pointer-events-none absolute -top-2 left-1/2 text-xl">
                    {r.emoji}
                  </span>
                )}
              </button>
            ))
          : Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden className="animate-pulse bg-sunken size-10 rounded-full" />)}
      </div>
    </div>
  ) : null;

  const below = (
        <>
          <CtaButtons cta={cta} />
          {reactionBar}
          {description && <p className="mt-6 max-w-[75ch] whitespace-pre-line break-words text-[15px] leading-relaxed text-muted">{description}</p>}
          {ai?.status === "working" && owner && <AiWorking ai={ai} />}
          {aiDone && <AiSummary ai={aiDone} onSeek={seek} />}
          {(ai?.status === "failed" || ai?.status === "quota") && owner && <AiProblem ai={ai} />}
          {badge && (
          <p className="mt-6 text-sm text-muted">
            {image ? "Captured with" : "Recorded with"}{" "}
            <Link href="/" className="font-semibold text-text underline decoration-line-strong underline-offset-4 hover:decoration-brand">
              {site.name}
            </Link>
            . Stored in the sender&rsquo;s own cloud.
          </p>
          )}
        </>
  );
  const player = image ? (
    <div>
      <div className="grid place-items-center overflow-hidden rounded-panel border border-line bg-sunken">
        {/* eslint-disable-next-line @next/next/no-img-element -- served from the sender's own Cloudflare */}
        <img
          src={image}
          alt={meta.title || "Screenshot"}
          ref={(img) => {
            if (img?.complete && img.naturalWidth) setTallShot(img.naturalHeight > img.naturalWidth * 2);
          }}
          onLoad={(e) => setTallShot(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth * 2)}
          className={tallShot ? "block h-auto w-full" : "block h-auto max-h-[78vh] w-auto max-w-full"}
        />
      </div>
      {below}
    </div>
  ) : (
    <Player
      src={src}
      poster={poster}
      finishing={finishing}
      onVideo={onVideo}
      previewDuration={durationSec}
      bare
      belowVideo={below}
      captions={aiDone?.captions ?? null}
      captionsLanguage={aiDone?.language ?? null}
    />
  );

  const skeletonRows = (
    <ol aria-hidden className="min-h-0 flex-1 space-y-6 overflow-hidden px-5 py-5">
      {[0.9, 0.65, 0.8].map((w, i) => (
        <li key={i} className="flex gap-3">
          <span className="animate-pulse bg-sunken size-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2 pt-1">
            <span className="animate-pulse bg-sunken block h-3 w-24 rounded" />
            <span className="animate-pulse bg-sunken block h-3 rounded" style={{ width: `${w * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );

  const panel = (
    // On wide screens a full-height column on the right edge, under the top bar. On phones a
    // box under the video. Either way it has a fixed height, so a long conversation scrolls
    // inside it instead of growing the page.
    <aside className="mx-5 mb-10 flex h-[min(70dvh,640px)] flex-col overflow-hidden rounded-panel border border-line bg-surface sm:mx-8 lg:m-0 lg:h-auto lg:w-[380px] lg:shrink-0 lg:rounded-none lg:border-0 lg:border-l">
      {aiDone?.transcript ? (
        // Comments and the transcript, as two tabs.
        <div role="tablist" className="flex items-center gap-1 border-b border-line px-3 py-2.5">
          {(["comments", "transcript"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[15px] font-semibold transition-colors ${
                tab === key ? "bg-sunken text-text" : "text-muted hover:text-text"
              }`}
            >
              {key === "comments" ? "Comments" : "Transcript"}
              {key === "comments" && enabled && (
                <span className="tabular rounded-full bg-canvas px-2 text-xs font-semibold text-muted">{enabled.comments.length}</span>
              )}
            </button>
          ))}
        </div>
      ) : (
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-lg">Comments</h2>
        {enabled ? (
          <span className="tabular rounded-full bg-sunken px-2.5 py-0.5 text-sm font-semibold text-muted">{enabled.comments.length}</span>
        ) : social === null ? (
          <span aria-hidden className="animate-pulse bg-sunken h-6 w-8 rounded-full" />
        ) : null}
      </div>
      )}

      {tab === "transcript" && aiDone?.transcript ? (
        <Transcript lines={lines} video={videoRef} onSeek={seek} />
      ) : social === null ? (
        <>
          {skeletonRows}
          <div className="border-t border-line p-4">
            <div aria-hidden className="h-[66px] rounded-[14px] border border-line bg-canvas" />
            <div className="mt-2 h-8" />
          </div>
        </>
      ) : !enabled ? (
        <div className="grid flex-1 place-items-center p-6 text-center">
          <div>
            <p className="font-semibold">Comments aren&rsquo;t available right now</p>
            <p className="mt-1.5 text-sm text-muted">{image ? "The screenshot is still here." : "The video still plays."} Try again in a minute.</p>
            {!social.enabled && social.isOwner && social.reason === "update" && (
              <Link href="/dashboard" className="mt-4 inline-block text-sm font-semibold underline underline-offset-4">
                Update from your dashboard
              </Link>
            )}
          </div>
        </div>
      ) : (
          <>
          <ol ref={listRef} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5">
            {feed.length === 0 && (
              <li className="py-10 text-center text-sm text-muted">
                {image ? "No comments yet. Say something about this screenshot." : "No comments yet. Pause on a moment and say something about it."}
              </li>
            )}
            {feed.map((entry) => {
              if (entry.kind === "moment") {
                const m = entry.item;
                return (
                  <li key={m.key} className="flex items-center gap-3">
                    <Face name={m.name} image={m.image} />
                    <p className="min-w-0 flex-1 text-sm">
                      <span className="font-semibold">{m.mine ? "You" : m.name}</span>{" "}
                      <span className="text-muted">reacted</span> <span className="text-base leading-none">{m.emoji}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => seek(m.atSec as number)}
                      className="tabular rounded-md bg-sunken px-1.5 py-0.5 text-[13px] font-semibold text-text hover:bg-line"
                      title="Jump to this moment"
                    >
                      {clock(m.atSec as number)}
                    </button>
                  </li>
                );
              }
              const c = entry.item;
              const replies = repliesOf.get(c.id) ?? [];
              const threadOpen = open.has(c.id);
              const names = [c.name, ...replies.map((r) => r.name)];
              const row = (item: Comment, isReply: boolean) => (
                <div key={item.id} data-comment={item.id} className={`group flex ${isReply ? "gap-2.5" : "gap-3"} rounded-lg`}>
                  <Face name={item.name} image={item.image} small={isReply} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                      <span className="font-semibold">{item.name}</span>
                      <span className="text-xs text-faint">{ago(item.createdAt)}</span>
                    </p>
                    <p className={`mt-1 whitespace-pre-wrap break-words leading-relaxed ${isReply ? "text-[14px]" : "text-[15px]"}`}>
                      {item.atSec !== null && (
                        <button
                          type="button"
                          onClick={() => seek(item.atSec as number)}
                          className="tabular mr-1.5 rounded-md bg-sunken px-1.5 py-0.5 text-[13px] font-semibold text-text hover:bg-line"
                          title="Jump to this moment"
                        >
                          {clock(item.atSec)}
                        </button>
                      )}
                      <CommentBody text={item.body} names={names} />
                    </p>
                    <div className="mt-1 flex items-center gap-3 text-xs font-medium">
                      {enabled.replies && (
                        <button type="button" onClick={() => startReply(c.id, item)} className="text-muted hover:text-text">
                          Reply
                        </button>
                      )}
                      {item.canDelete && (
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          className="text-faint opacity-0 transition-opacity hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
              return (
                <li key={c.id}>
                  {row(c, false)}
                  {(replies.length > 0 || reply?.thread === c.id) && (
                    <div className="ml-11 mt-2">
                      {replies.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpen((o) => {
                              const next = new Set(o);
                              if (next.has(c.id)) next.delete(c.id);
                              else next.add(c.id);
                              return next;
                            })
                          }
                          aria-expanded={threadOpen}
                          className="-ml-2 inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-brand-ink hover:bg-sunken"
                        >
                          <svg viewBox="0 0 16 16" aria-hidden className={`size-3.5 transition-transform ${threadOpen ? "rotate-180" : ""}`}>
                            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {threadOpen ? "Hide replies" : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
                        </button>
                      )}
                      {threadOpen && replies.length > 0 && (
                        <div className="mt-2 space-y-4">{replies.map((r) => row(r, true))}</div>
                      )}
                      {reply?.thread === c.id && (
                        <form
                          className={`flex gap-2.5 ${replies.length > 0 ? "mt-3" : ""}`}
                          onSubmit={(e) => {
                            e.preventDefault();
                            submitReply();
                          }}
                        >
                          {enabled.me ? <Face name={enabled.me.name} image={enabled.me.image} small /> : <span aria-hidden className="size-6 shrink-0 rounded-full bg-sunken" />}
                          <div className="min-w-0 flex-1">
                            <textarea
                              autoFocus
                              value={reply.text}
                              onChange={(e) => setReply({ ...reply, text: e.target.value })}
                              onFocus={(e) => {
                                const end = e.target.value.length;
                                e.target.setSelectionRange(end, end);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Escape") setReply(null);
                                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                                  e.preventDefault();
                                  submitReply();
                                }
                              }}
                              rows={2}
                              maxLength={2000}
                              placeholder={`Reply to ${(enabled.comments.find((x) => x.id === reply.to) ?? c).name}…`}
                              aria-label="Write a reply"
                              className="block w-full resize-none rounded-[12px] border border-line bg-canvas px-3 py-2 text-[14px] outline-none! transition-colors placeholder:text-faint focus:border-text/40"
                            />
                            <div className="mt-2 flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setReply(null)}
                                className="inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold text-muted hover:bg-sunken hover:text-text"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={!reply.text.trim() || replyPosting}
                                className="btn-primary inline-flex h-7 items-center rounded-control bg-text px-3 text-[13px] font-semibold text-canvas transition-colors hover:bg-text/85 disabled:opacity-40"
                              >
                                {replyPosting ? "Replying…" : "Reply"}
                              </button>
                            </div>
                            {replyError && (
                              <p role="alert" className="mt-1.5 text-sm text-danger">
                                {replyError}
                              </p>
                            )}
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <form
            className="border-t border-line p-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div className="rounded-[14px] border border-line bg-canvas transition-colors focus-within:border-text/40">
              {draftAt !== null && (
                <div className="flex items-center gap-1.5 px-3 pt-2.5 text-xs text-muted">
                  <span className="tabular rounded-md bg-sunken px-1.5 py-0.5 font-semibold text-text">
                    at {clock(draftAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftAt(null)}
                    className="hover:text-text"
                    aria-label="Post without a time"
                  >
                    ✕
                  </button>
                </div>
              )}
              <textarea
                value={draft}
                onChange={(e) => {
                  startDraft();
                  setDraft(e.target.value);
                }}
                onFocus={startDraft}
                // Also on click: the box may still have focus after the video was played again.
                onPointerDown={startDraft}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    submit();
                  }
                }}
                rows={2}
                maxLength={2000}
                placeholder={
                  enabled.me
                    ? "Add a comment…"
                    : "Add a comment… (you'll sign in to post)"
                }
                aria-label="Add a comment"
                className="block w-full resize-none bg-transparent px-3 py-2.5 text-[15px] outline-none! placeholder:text-faint"
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-xs text-faint">
                Enter to post · Shift+Enter for a new line
              </p>
              <button
                type="submit"
                disabled={!draft.trim() || posting}
                className="btn-primary inline-flex h-8 items-center rounded-control bg-text px-3.5 text-[13px] font-semibold text-canvas transition-colors hover:bg-text/85 disabled:opacity-40"
              >
                {posting ? "Posting…" : "Post"}
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-sm text-danger">
                {error}
              </p>
            )}
          </form>
        </>
        )}
    </aside>
  );

  return (
    <VideoDownloads>
      {/* Wide screens: the page fills the window. The top bar spans it, the video scrolls on
          the left and comments fill the right edge. Phones: one normal scrolling page. */}
      <div className="flex flex-col lg:h-dvh">
        {topBar}
        {commentsOn ? (
          <div className="lg:flex lg:min-h-0 lg:flex-1">
            <main className="min-w-0 px-5 pb-10 pt-6 sm:px-8 lg:flex-1 lg:overflow-y-auto lg:pb-16">
              <div className="mx-auto max-w-6xl">{player}</div>
            </main>
            {panel}
          </div>
        ) : (
          <main className="px-5 pb-16 pt-6 sm:px-8">
            <div className="mx-auto max-w-5xl">{player}</div>
          </main>
        )}
      </div>

      <Dialog open={signInOpen} onOpenChange={setSignInOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign in to join the conversation</DialogTitle>
            <DialogDescription>
              Comments and reactions show your name, so the person who shared
              this video knows who it&rsquo;s from. We&rsquo;ll post yours as
              soon as you&rsquo;re back.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-6">
            {signInUrl ? (
              <a href={signInUrl} className={buttonClass("secondary", "lg", "w-full")}>
                Continue on Showthrough
              </a>
            ) : (
              <>
                <GoogleSignInButton callbackURL={`/v/${space}/${id}`} />
                {emailSignIn && (
                  <>
                    <OrDivider />
                    <EmailSignIn callbackURL={`/v/${space}/${id}`} />
                  </>
                )}
              </>
            )}
          </div>
          <p className="mt-4 text-center text-xs text-faint">
            Free. No purchase needed to comment.
          </p>
        </DialogContent>
      </Dialog>
    </VideoDownloads>
  );
}

/**
 * The title, renamable by whoever recorded the video (or the admin): the pencil, or a double
 * click, turns it into a text box. Enter or clicking away saves, Escape cancels. Saved through
 * /api/videos/<id>, which also updates the library and the link previews.
 */
function EditableTitle({ id, title, onSaved, className = "" }: { id: string; title: string; onSaved: (title: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const start = () => {
    setDraft(title);
    setError("");
    setEditing(true);
  };

  async function save() {
    const next = draft.replace(/\s+/g, " ").trim().slice(0, 120);
    if (!next || next === title) return setEditing(false);
    setSaving(true);
    setEditing(false);
    onSaved(next);
    try {
      const res = await fetch(`/api/videos/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: next }),
      });
      if (!res.ok) throw new Error();
    } catch {
      onSaved(title);
      setError("Couldn’t rename it. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        maxLength={120}
        aria-label="Video title"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setEditing(false);
        }}
        // As wide as the title (field-sizing in Chrome and Safari; `size` elsewhere), never wider than the bar.
        size={Math.max(8, draft.length + 1)}
        className={`-mx-2 field-sizing-content min-w-[8ch] max-w-full rounded-control bg-sunken px-2 py-0.5 outline-none ring-1 ring-line-strong ${className}`}
      />
    );
  }
  return (
    <div className="group flex min-w-0 items-center gap-1.5">
      <h1 onDoubleClick={start} title="Double-click to rename" className={`min-w-0 cursor-text truncate ${saving ? "opacity-60" : ""} ${className}`}>
        {title}
      </h1>
      <button
        type="button"
        onClick={start}
        aria-label="Rename video"
        title="Rename"
        className="grid size-7 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-sunken hover:text-text"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z" />
          <path d="M14 8l2 2" />
        </svg>
      </button>
      {error && (
        <span role="alert" className="shrink-0 text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

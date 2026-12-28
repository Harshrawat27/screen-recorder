"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EmailSignIn, GoogleSignInButton, OrDivider } from "@/components/auth-buttons";
import { Logo } from "@/components/header";
import { Player } from "@/components/player";
import { Icon } from "@/components/app/icon";
import { type Mark, clock } from "@/components/app/player-controls";
import { Face, btn, checkbox, iconBtn, tab as tabClass } from "@/components/app/ui";
import { setTheme, useTheme } from "@/components/theme-toggle";
import { CtaButtons, OwnerTools, useCta } from "@/components/video-cta";
import { useContinue, useReady } from "@/components/app/ready";
import { WatchDialog, type WatchStart } from "@/components/watch-dialog";
import type { WatchSources } from "@/components/watch-password";
import { VideoDownloads } from "@/components/video-download";
import { PageLogo } from "@/components/page-logo";
import { OUR_LOOK, type PageLook } from "@/lib/page-theme";
import { site } from "@/lib/site";
import { type WatchRules, isLocked, watchLabel } from "@/lib/watch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import "./video-social.css";
import { openUpgrade } from "@/components/upgrade";
import { AiSummary, Chapters, Transcript, useVideoAi } from "@/components/video-ai";
import type { AiMode, VideoAi } from "@/lib/video-ai";

// The share page. At the top its title and what you can do; the video, and under it the reactions, the
// buttons and the summary; comments, the transcript and the chapters in a panel on the right. The panel is there from the first paint with
// placeholder rows, so the video never jumps when comments arrive.
// Anyone can type a comment or tap a reaction; if they aren't signed in, a sign-in dialog
// opens and what they did is posted as soon as they're back.
// "Customize page" can put another logo on it and switch parts off (lib/page-look.ts). Without anything
// for the panel, the page is just the video, with its title under it.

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
      /** Null: the date and views are off. */
      views: number | null;
      comments: Comment[];
      reactions: Reaction[];
      moments?: Moment[];
    }
  | { enabled: false; reason: string; isOwner?: boolean; me?: Me | null };
type Pending =
  | { type: "comment"; body: string; atSec: number | null; parentId?: string | null }
  | { type: "react"; emoji: string; atSec: number | null };

const REFRESH_MS = 20_000;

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
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d`;
  return new Date(ms).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

const plural = (n: number, word: string) =>
  `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

/** A comment's text. A reply that starts with "@Name" shows the name highlighted. */
function CommentBody({ text, names }: { text: string; names: string[] }) {
  const name = text.startsWith("@")
    ? names.filter((n) => text.startsWith(`@${n}`)).sort((a, b) => b.length - a.length)[0]
    : undefined;
  if (!name) return <>{text}</>;
  return (
    <>
      <span className="font-semibold">@{name}</span>
      {text.slice(name.length + 1)}
    </>
  );
}

export function VideoSocial({
  space,
  id,
  src: firstSrc,
  metaUrl: firstMetaUrl,
  poster: firstPoster,
  finishing,
  durationSec = null,
  title: initialTitle,
  description = null,
  createdAt: initialCreatedAt,
  commentsOn,
  badge,
  image: firstImage = null,
  downloadLocked = false,
  editLocked = false,
  aiMode = "none",
  ai: firstAi = null,
  owner = false,
  watch: firstWatch = {},
  signInUrl = null,
  emailSignIn = false,
  look = OUR_LOOK,
  lookLocked = false,
  recorder = null,
  folder = null,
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
  /** Whether captions, a title and a summary are written for this video (version 11). */
  aiMode?: AiMode;
  /** What there is of them already, read on the server. */
  ai?: VideoAi | null;
  /** Whoever recorded it (or the admin) is looking: they see captions and the summary being written. */
  owner?: boolean;
  /** Who can watch it, for whoever may change that. */
  watch?: WatchRules;
  /** The shared folder it was opened from: which one of how many, and the ones beside it. */
  folder?: { name: string; href: string; /** This page. */ here: string; at: number; of: number; previous: string | null; next: string | null } | null;
  /** Opened on the sender's own domain: signing in happens on showthrough.com, at this address. */
  signInUrl?: string | null;
  /** Email sign-in is set up on the server (lib/email.ts). */
  emailSignIn?: boolean;
  /** Its logo and what's on the page. The page around this already has its colors. */
  look?: PageLook;
  /** "Customize page" is in every paid plan: on free it offers the upgrade. */
  lookLocked?: boolean;
  /** Whoever recorded it, for the page without a panel. */
  recorder?: { name: string; image: string | null } | null;
}) {
  const { show } = look;
  const api = `/api/v/${space}/${id}/social`;
  const cta = useCta(space, id);
  const [{ src, metaUrl, poster, image }, setFiles] = useState({ src: firstSrc, metaUrl: firstMetaUrl, poster: firstPoster, image: firstImage });
  const [watch, setWatch] = useState(firstWatch);
  const [watchOpen, setWatchOpen] = useState(false);
  const [watchStart, setWatchStart] = useState<WatchStart>();
  const { ready } = useReady();
  const openWatch = (start?: WatchStart) =>
    ready(
      "whoCanWatch",
      () => {
        setWatchStart(start);
        setWatchOpen(true);
      },
      { plan: false, as: `watch:${id}${start ? `:${start}` : ""}` },
    );
  useContinue("watch", (rest) => {
    const [video, start] = rest.split(":");
    if (!owner || video !== id) return false;
    openWatch(start as WatchStart | undefined);
  });
  // Its files aren't given out any more: it was locked while this page was open, or the pass in their
  // addresses ran out. Whoever may still watch gets new addresses; anyone else sees what's needed.
  const askAgain = useCallback(async () => {
    const data = (await fetch(`/api/v/${space}/${id}/watch`, { cache: "no-store" })
      .then((res) => res.json())
      .catch(() => null)) as WatchSources | { ok: false; reason: string } | null;
    if (!data) return false;
    if (!data.ok) {
      if (data.reason !== "unavailable") window.location.reload();
      return data.reason !== "unavailable";
    }
    const { poster, image } = data;
    setFiles((f) => ({ src: data.src, metaUrl: data.src.replace(/[^/]+$/, "meta.json"), poster: f.src === data.src ? f.poster : poster, image }));
    return data.src !== src;
  }, [space, id, src]);
  const theme = useTheme();
  const [meta, setMeta] = useState({ title: initialTitle, createdAt: initialCreatedAt });
  const [copied, setCopied] = useState(false);
  // Just recorded: captions and the summary may still be on their way.
  const [fresh] = useState(() => finishing || (initialCreatedAt !== null && Date.now() - initialCreatedAt < 3 * 60 * 1000));
  const handle = useVideoAi({ space, id, mode: aiMode, first: firstAi, owner, fresh, ready: meta.createdAt !== null, src, title: meta.title });
  const { ai } = handle;
  // A full-page screenshot is shown at the full width and scrolls with the page, not shrunk to fit.
  const [tallShot, setTallShot] = useState(false);
  // Just recorded: whoever recorded it sees what they said first. Nobody can have commented yet.
  const [tab, setTab] = useState<string>(owner && fresh && aiMode === "on" ? "transcript" : "comments");
  useContinue("captions", () => {
    setTab("transcript");
    ready("ai", handle.write, { as: "captions:write" });
  });
  // The written title takes the place of "Recording, 6 Dec…" as soon as it's there. Until then
  // there's a space for it, for a few seconds at most.
  const [patient, setPatient] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setPatient(false), 9000);
    return () => window.clearTimeout(timer);
  }, []);
  const title = handle.title ?? (handle.titleComing && patient ? null : meta.title);
  useEffect(() => {
    if (handle.title) document.title = `${handle.title} | ${site.name}`;
  }, [handle.title]);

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
  // They unticked the time: the comment is about the whole video.
  const [general, setGeneral] = useState(false);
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
      if (!res.ok) return;
      const data = (await res.json()) as Social;
      if (!data.enabled && data.reason === "locked") return void askAgain();
      setSocial(data);
    } catch {
      // Keep what's on screen; the next refresh will try again.
    }
  }, [api, askAgain]);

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
    // Switched off while this page was open: get the page as it is now.
    if (res.status === 403 && ((await res.clone().json().catch(() => null)) as { error?: string } | null)?.error === "off") {
      window.location.reload();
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
    if (draftAt !== null || draft || general) return;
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
        setGeneral(false);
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
  const count = enabled ? enabled.comments.length : null;
  // The moments people commented on, as faces above the video's track.
  const marks: Mark[] = comments.filter((c) => c.atSec !== null).map((c) => ({ id: c.id, at: c.atSec as number, name: c.name, image: c.image }));

  const chapters = ai?.chapters ?? [];
  const tabs = [
    { key: "comments", name: "Comments", on: show.comments },
    { key: "transcript", name: "Transcript", on: show.transcript && handle.shown },
    { key: "chapters", name: "Chapters", on: show.chapters && chapters.length > 1 },
  ].filter((t) => t.on);
  const shownTab = (tabs.find((t) => t.key === tab) ?? tabs[0])?.key;
  const hasPanel = commentsOn && tabs.length > 0;
  // Comments are off and there's nothing else for the panel: just the video, larger, with its title under it.
  const alone = !show.comments && !hasPanel;

  const choice = watchLabel(watch);
  const laterLabel = later?.saved ? "Saved for later" : "Save for later";
  const big = "text-balance break-words text-display font-semibold tracking-[-0.02em] max-sm:text-title";
  const name = title ? (
    owner ? (
      <EditableTitle id={id} title={title} big={alone ? big : undefined} onSaved={(title) => setMeta((m) => ({ ...m, title }))} />
    ) : (
      <h1 title={title} className={alone ? big : "text-name sm:truncate"}>
        {title}
      </h1>
    )
  ) : (
    <span aria-hidden className={`my-1 block w-64 max-w-full animate-pulse rounded-[6px] bg-sunken ${alone ? "h-7" : "h-5"}`} />
  );
  // When it was recorded, who watched it and who may.
  const about = (
    <>
      {/* Worked out on the server too, where the clock, time zone and date format differ:
          let the browser's version win instead of failing the whole page's hydration. */}
      {show.date && meta.createdAt && (
        <span suppressHydrationWarning>
          {image ? "Captured" : "Recorded"} {recordedAgo(meta.createdAt)}
        </span>
      )}
      {show.date &&
        commentsOn &&
        (enabled ? enabled.views !== null && <span className="tabular">{plural(enabled.views, "view")}</span> : social === null ? <span aria-hidden className="h-3 w-12 animate-pulse rounded bg-sunken" /> : null)}
      {owner && (
        <button type="button" onClick={() => openWatch()} aria-label={`Who can watch: ${choice.text}`} title="Who can watch" className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 hover:text-text max-sm:py-1.5">
          <Icon name={choice.icon} size={14} />
          <span className="truncate">{choice.text}</span>
        </button>
      )}
    </>
  );
  const place = folder && (
    <>
      <Link href={folder.href} title={folder.name} className="inline-flex min-w-0 items-center gap-1.5 hover:text-text max-sm:py-1.5">
        <Icon name="arrow-left" size={14} />
        <span className="truncate">{folder.name}</span>
      </Link>
      {folder.of > 1 && (
        <span className="tabular shrink-0">
          {folder.at} of {folder.of}
        </span>
      )}
    </>
  );
  const step = (href: string | null, icon: "chevron-left" | "chevron-right", label: string) =>
    href ? (
      <Link href={href} prefetch={false} aria-label={label} title={label} className={iconBtn()}>
        <Icon name={icon} size={18} />
      </Link>
    ) : (
      <span aria-hidden className={iconBtn("md", "pointer-events-none opacity-35")}>
        <Icon name={icon} size={18} />
      </span>
    );
  // The logo, for viewers. Whoever may change the page has the way back there, and their own logo next to it.
  const logo = look.logo ? <PageLogo logo={look.logo} colors={look.colors} className="max-sm:max-w-[140px]" /> : !owner && <Logo />;
  // Only the video, no panel: the bar is as wide as the video and has no line under it.
  const aloneWidth = "mx-auto w-full max-w-[max(1040px,min(1480px,calc((100dvh-315px)*1.7778)))]";
  const topBar = (
    <header
      className={
        alone
          ? `flex h-[88px] shrink-0 items-center gap-x-2 max-sm:h-16 ${aloneWidth}`
          : "flex shrink-0 flex-wrap items-center gap-x-2 border-b border-line px-4 max-sm:pb-3 max-sm:pt-2 sm:min-h-[72px] sm:flex-nowrap sm:px-5 sm:py-2.5"
      }
    >
      {owner && (
        <Link href="/dashboard" aria-label="Back to the library" title="Back to the library" className={iconBtn("md", "-ml-2")}>
          <Icon name="arrow-left" size={18} />
        </Link>
      )}
      {logo && <span className={`flex h-8 items-center ${look.logo ? "min-w-0" : "shrink-0"} ${alone ? "" : "sm:mr-3 sm:shrink-0 sm:border-r sm:border-line sm:pr-5"}`}>{logo}</span>}
      {!alone && (
        // On a phone it goes under the bar.
        <div className="min-w-0 max-sm:order-last max-sm:basis-full max-sm:pt-3 sm:flex-1">
          {name}
          <p className="flex min-h-[18px] flex-wrap items-center gap-x-3 text-small text-muted">
            {place}
            {about}
          </p>
        </div>
      )}
      {alone && place && <p className="flex min-w-0 items-center gap-x-3 pl-1 text-small text-muted">{place}</p>}
      <span className={`flex-1 ${alone ? "" : "sm:hidden"}`} />
      {!owner && later?.enabled && (
        <button type="button" onClick={toggleLater} aria-pressed={later.saved} aria-label={laterLabel} title={laterLabel} className={iconBtn()}>
          <Icon name="bookmark" size={18} className={later.saved ? "fill-current text-text" : ""} />
        </button>
      )}
      {/* A page with its own colors has them for everyone. */}
      {!look.colors && (
        <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Light colors" : "Dark colors"} title={theme === "dark" ? "Light colors" : "Dark colors"} className={iconBtn()}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
        </button>
      )}
      {owner && (
        <OwnerTools
          space={space}
          id={id}
          src={src}
          title={title}
          locked={isLocked(watch)}
          finished={!finishing}
          image={image}
          downloadLocked={downloadLocked}
          editLocked={editLocked}
          fresh={fresh}
          poster={image ?? poster}
          lookLocked={lookLocked}
          later={later?.enabled ? { saved: later.saved, toggle: toggleLater } : null}
        />
      )}
      {folder && folder.of > 1 && (
        <span className="flex">
          {step(folder.previous, "chevron-left", "Previous video")}
          {step(folder.next, "chevron-right", "Next video")}
        </span>
      )}
      {(owner || (!alone && !folder)) && (
        <button type="button" onClick={copyLink} aria-label={copied ? "Link copied" : "Copy link"} className={btn(owner ? "primary" : "secondary", "md", "max-[359px]:w-9 max-[359px]:px-0!")}>
          <Icon name={copied ? "check" : "link"} />
          <span className="max-[359px]:hidden">{copied ? "Link copied" : "Copy link"}</span>
        </button>
      )}
      {!owner && !alone && social && !social.me && (
        <button type="button" onClick={() => setSignInOpen(true)} className={btn("quiet", "md", "max-sm:hidden!")}>
          Sign in
        </button>
      )}
    </header>
  );

  // Every reaction, in the middle under the video.
  const reactionBar = commentsOn && show.reactions && (enabled ? enabled.reactions.length > 0 : social === null) && (
    <div className="mt-4 flex justify-center">
      <div role="group" aria-label="Reactions" className="inline-flex gap-0.5 rounded-full border border-line bg-surface p-1">
        {enabled
          ? enabled.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                onClick={() => tapReaction(r.emoji)}
                aria-pressed={r.mine}
                aria-label={r.count ? `${r.emoji}, ${r.count}` : r.emoji}
                className={`reaction relative inline-flex h-10 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 transition-colors duration-75 hover:bg-sunken max-[380px]:min-w-10 max-[380px]:px-2 ${r.mine ? "bg-sunken ring-1 ring-text ring-inset" : ""}`}
              >
                <span className="text-xl leading-none">{r.emoji}</span>
                {r.count > 0 && <span className={`tabular text-small font-semibold ${r.mine ? "" : "text-muted"}`}>{r.count}</span>}
                {burst?.emoji === r.emoji && (
                  <span key={burst.key} aria-hidden className="reaction-burst pointer-events-none absolute -top-2 left-1/2 text-xl">
                    {r.emoji}
                  </span>
                )}
              </button>
            ))
          : [0, 1, 2, 3, 4, 5].map((i) => <span key={i} aria-hidden className="mx-0.5 size-10 animate-pulse rounded-full bg-sunken" />)}
      </div>
    </div>
  );

  const below = (
    <>
      {alone && (
        <div className="mt-6 flex items-center gap-6 max-sm:mt-5 max-sm:flex-wrap max-sm:gap-5">
          <div className="min-w-0 flex-1 max-sm:basis-full">
            {name}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
              {recorder && (
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Face name={recorder.name} image={recorder.image} size="xs" />
                  <span className="truncate">{recorder.name}</span>
                </span>
              )}
              {about}
            </p>
          </div>
          <CtaButtons cta={cta} owner={owner} aside />
        </div>
      )}
      {reactionBar}
      {!alone && <CtaButtons cta={cta} owner={owner} />}
      {description && <p className="mt-5 max-w-[75ch] whitespace-pre-line break-words text-muted">{description}</p>}
      {ai && show.summary && <AiSummary summary={ai.summary} summing={handle.summing} />}
      {badge && (
        <p className="mt-6 text-small text-faint">
          {image ? "Captured with" : "Recorded with"}{" "}
          <Link href="/" className="font-medium text-muted underline decoration-line-strong underline-offset-4 hover:text-text">
            {site.name}
          </Link>
          . Stored in the sender&rsquo;s own cloud.
        </p>
      )}
    </>
  );
  const player = image ? (
    <div>
      <div className={`grid place-items-center border-line bg-ground max-sm:-mx-4 max-sm:border-b sm:rounded-card sm:border ${tallShot ? "p-4 sm:p-6" : "p-4 sm:p-8"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- served from the sender's own Cloudflare */}
        <img
          src={image}
          alt={title || "Screenshot"}
          ref={(img) => {
            if (img?.complete && img.naturalWidth) setTallShot(img.naturalHeight > img.naturalWidth * 2);
          }}
          onLoad={(e) => setTallShot(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth * 2)}
          className={`block h-auto rounded-control ${tallShot ? "w-full" : "max-h-[72vh] w-auto max-w-full"}`}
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
      onRefused={askAgain}
      previewDuration={durationSec}
      bare
      marks={marks}
      belowVideo={below}
      captions={ai?.captions ?? null}
      captionsLanguage={ai?.language ?? null}
      chapters={show.chapters ? chapters : undefined}
    />
  );

  const skeletonRows = (
    <ol aria-hidden className="flex-1 overflow-hidden lg:min-h-0">
      {[0.9, 0.65, 0.8].map((w, i) => (
        <li key={i} className="flex gap-2.5 py-3.5">
          <span className="size-7 shrink-0 animate-pulse rounded-full bg-sunken" />
          <div className="flex-1 space-y-2 pt-1">
            <span className="block h-3 w-24 animate-pulse rounded bg-sunken" />
            <span className="block h-3 animate-pulse rounded bg-sunken" style={{ width: `${w * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );

  const field =
    "block w-full resize-none rounded-control border border-control bg-surface px-3 py-2 text-sm outline-none! placeholder:text-faint focus:border-text focus:ring-1 focus:ring-text max-sm:text-base";
  const moment = "tabular cursor-pointer rounded-[6px] bg-sunken px-1.5 text-xs leading-[18px] font-medium transition-colors duration-75 hover:bg-line-strong";
  const small = "cursor-pointer text-small font-medium text-faint hover:text-text";

  const panel = hasPanel && (
    // On wide screens a full-height column on the right edge, under the top bar, where the list
    // scrolls on its own. On phones it follows the video, and the box to write in stays at the bottom.
    <aside aria-label={tabs[0]?.name} className="flex flex-1 flex-col px-4 pt-6 lg:w-[360px] lg:flex-none lg:border-l lg:border-line lg:px-5 lg:pt-[18px]">
      <div role="tablist" className="flex gap-5 border-b border-line">
        {tabs.map(({ key, name }) => (
          <button key={key} type="button" role="tab" aria-selected={shownTab === key} onClick={() => setTab(key)} className={tabClass(shownTab === key)}>
            {name}
            {key === "comments" && count !== null && <span className="tabular ml-1 font-normal text-faint">{count}</span>}
          </button>
        ))}
      </div>

      {shownTab === "transcript" ? (
        <Transcript handle={handle} video={videoRef} onSeek={seek} />
      ) : shownTab === "chapters" ? (
        <Chapters chapters={chapters} video={videoRef} onSeek={seek} />
      ) : social === null ? (
        <>
          {skeletonRows}
          <div className="h-[134px]" />
        </>
      ) : !enabled ? (
        <div className="grid flex-1 place-items-center py-16 text-center">
          <div>
            <p className="font-semibold">Comments aren&rsquo;t available right now</p>
            <p className="mt-1 text-muted">{image ? "The screenshot is still here." : "The video still plays."} Try again in a minute.</p>
            {!social.enabled && social.isOwner && social.reason === "update" && (
              <Link href="/dashboard" className={btn("secondary", "md", "mt-4")}>
                Update from your dashboard
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          <ol ref={listRef} className="flex-1 pb-4 lg:-mx-5 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:px-5">
            {feed.length === 0 && (
              <li className="py-12 text-center text-muted">
                <Icon name="message-square" size={22} className="mx-auto mb-3 text-faint" />
                {image ? "Say something about this screenshot." : "Pause on a moment and say something about it."}
              </li>
            )}
            {feed.map((entry) => {
              if (entry.kind === "moment") {
                const m = entry.item;
                return (
                  <li key={m.key} className="flex items-center gap-2.5 py-2">
                    <Face name={m.name} image={m.image} className="scale-[0.72]" />
                    <p className="min-w-0 truncate text-muted">
                      <span className="font-medium text-text">{m.mine ? "You" : m.name}</span> reacted <span className="text-base leading-none">{m.emoji}</span>
                    </p>
                    <button type="button" onClick={() => seek(m.atSec as number)} className={moment} title="Jump to this moment">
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
                <div key={item.id} data-comment={item.id} className="group flex gap-2.5 rounded-control">
                  <Face name={item.name} image={item.image} size={isReply ? "xs" : "md"} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2">
                      <span className="truncate font-semibold">{item.name}</span>
                      {item.atSec !== null && (
                        <button type="button" onClick={() => seek(item.atSec as number)} className={moment} title="Jump to this moment">
                          {clock(item.atSec)}
                        </button>
                      )}
                      <span className="tabular ml-auto shrink-0 text-small text-faint">{ago(item.createdAt)}</span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-pretty">
                      <CommentBody text={item.body} names={names} />
                    </p>
                    {(enabled.replies || item.canDelete) && (
                      <div className="mt-1 flex items-center gap-3">
                        {enabled.replies && (
                          <button type="button" onClick={() => startReply(c.id, item)} className={small}>
                            Reply
                          </button>
                        )}
                        {!isReply && replies.length > 0 && (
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
                            className={`${small} inline-flex items-center gap-1 text-text!`}
                          >
                            {threadOpen ? "Hide replies" : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`}
                            <Icon name="chevron-down" size={14} className={threadOpen ? "rotate-180" : ""} />
                          </button>
                        )}
                        {item.canDelete && (
                          <button
                            type="button"
                            onClick={() => remove(item.id)}
                            className={`${small} opacity-0 transition-opacity hover:text-danger! focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100`}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
              return (
                <li key={c.id} className="py-3.5">
                  {row(c, false)}
                  {((threadOpen && replies.length > 0) || reply?.thread === c.id) && (
                    <div className="ml-[38px] mt-3 space-y-3.5">
                      {threadOpen && replies.map((r) => row(r, true))}
                      {reply?.thread === c.id && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            submitReply();
                          }}
                        >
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
                            className={field}
                          />
                          <div className="mt-2 flex items-center justify-end gap-1">
                            <button type="button" onClick={() => setReply(null)} className={btn("quiet", "sm")}>
                              Cancel
                            </button>
                            <button type="submit" disabled={!reply.text.trim() || replyPosting} className={btn("primary", "sm")}>
                              {replyPosting ? "Replying…" : "Reply"}
                            </button>
                          </div>
                          {replyError && (
                            <p role="alert" className="mt-1.5 text-small text-danger">
                              {replyError}
                            </p>
                          )}
                        </form>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <form
            className="sticky bottom-0 -mx-4 border-t border-line bg-canvas px-4 pb-4 pt-3.5 lg:static lg:-mx-5 lg:px-5 lg:pb-[18px]"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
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
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={2}
              maxLength={2000}
              placeholder={image ? "Say something about this screenshot…" : "Say something about this moment…"}
              aria-label="Add a comment"
              // One line at the bottom of a phone, until they write in it.
              className={`${field} max-sm:py-2.5 ${draft ? "" : "max-sm:h-11"}`}
            />
            <div className={`mt-2.5 flex min-h-7 items-center justify-between gap-3 ${draft || draftAt !== null || general ? "" : "max-sm:hidden"}`}>
              {!image && (draftAt !== null || general) ? (
                <label className="tabular flex cursor-pointer items-center gap-2 text-small text-muted">
                  <input
                    type="checkbox"
                    checked={!general}
                    onChange={(e) => {
                      setGeneral(!e.target.checked);
                      setDraftAt(e.target.checked ? now() : null);
                    }}
                    className={checkbox}
                  />
                  {general ? "Add the time" : `At ${clock(draftAt ?? 0)}`}
                </label>
              ) : (
                <span className="text-small text-faint">{enabled.me ? "Enter to post" : "You’ll sign in to post"}</span>
              )}
              <button type="submit" disabled={!draft.trim() || posting} className={btn("primary", "sm")}>
                {posting ? "Posting…" : "Post"}
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-2 text-small text-danger">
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
      <div className={`flex min-h-dvh flex-col ${alone ? "px-4 sm:px-6" : "lg:h-dvh"}`}>
        {topBar}
        {alone ? (
          <main className={`pb-12 ${aloneWidth}`}>{player}</main>
        ) : panel ? (
          <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
            <main className="min-w-0 px-4 sm:pt-6 lg:flex-1 lg:overflow-y-auto lg:px-8 lg:pb-8">
              <div className="mx-auto max-w-6xl">{player}</div>
            </main>
            {panel}
          </div>
        ) : (
          <main className="px-4 pb-12 sm:pt-6 lg:px-8">
            <div className="mx-auto max-w-5xl">{player}</div>
          </main>
        )}
      </div>

      {owner && (
        <WatchDialog
          space={space}
          id={id}
          open={watchOpen}
          start={watchStart}
          onClose={() => setWatchOpen(false)}
          onSaved={(next) => {
            setWatch(next);
            void askAgain(); // its files have new addresses
          }}
        />
      )}
      <Dialog open={signInOpen} onOpenChange={setSignInOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Sign in to join in</DialogTitle>
            <DialogDescription>Comments and reactions show your name. If you just wrote one, we post it when you&rsquo;re back.</DialogDescription>
          </DialogHeader>
          <div className="mt-5">
            {signInUrl ? (
              <a href={signInUrl} className={btn("secondary", "lg", "w-full")}>
                Continue on Showthrough
              </a>
            ) : (
              <>
                <GoogleSignInButton callbackURL={folder?.here ?? `/v/${space}/${id}`} />
                {emailSignIn && (
                  <>
                    <OrDivider />
                    <EmailSignIn callbackURL={folder?.here ?? `/v/${space}/${id}`} />
                  </>
                )}
              </>
            )}
          </div>
          <p className="mt-4 text-center text-small text-faint">Free. No purchase needed.</p>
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
function EditableTitle({ id, title, big, onSaved }: { id: string; title: string; /** Its style where it stands under the video. */ big?: string; onSaved: (title: string) => void }) {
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
        className={`-mx-2 block field-sizing-content min-w-[8ch] max-w-full rounded-control bg-surface px-2 py-0.5 outline-none! ring-1 ring-text ${big ?? "text-name"}`}
      />
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-1">
      <h1 onDoubleClick={start} title={title} className={`min-w-0 cursor-text ${big ?? "text-name sm:truncate"} ${saving ? "opacity-60" : ""}`}>
        {title}
      </h1>
      <button type="button" onClick={start} aria-label="Rename" title="Rename" className={iconBtn("sm")}>
        <Icon name="pencil" size={14} />
      </button>
      {error && (
        <span role="alert" className="shrink-0 text-small text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

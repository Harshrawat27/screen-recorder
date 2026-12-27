"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
import { Player } from "@/components/player";
import { LogoMark } from "@/components/ui";
import { EmbedPassword, type WatchSources } from "@/components/watch-password";
import { site } from "@/lib/site";
import type { VideoAi } from "@/lib/video-ai";

type Files = { src: string; poster: string; image?: string | null; title?: string | null };

// The video on someone else's website. Edge to edge, nothing else around it. Free accounts show a
// small Showthrough tag in the corner (paid ones choose, like "Recorded with Showthrough" on share
// pages). Plays count as views, the same as on the share page.
//
// `open`: where its files are, for a video anyone with the link can watch. For a locked one it's
// null: this page is kept for everyone, so the browser asks whether this viewer may watch. The
// password can be typed right here; signing in happens on Showthrough.
export function EmbedPlayer({ space, id, open, badge }: { space: string; id: string; open: Files | null; badge: boolean }) {
  const [files, setFiles] = useState<Files | null>(open);
  const [refused, setRefused] = useState<"password" | "private" | null>(null);
  const counted = useRef(false);
  // Its captions and chapters, asked for once it plays.
  const [ai, setAi] = useState<VideoAi | null>(null);
  const onVideo = useCallback(
    (video: HTMLVideoElement | null) => {
      if (!video) return;
      video.addEventListener("play", () => {
        if (counted.current) return;
        counted.current = true;
        fetch(`/api/v/${space}/${id}/social`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "view" }),
        }).catch(() => {});
        fetch(`/api/v/${space}/${id}/ai`)
          .then((res) => (res.ok ? res.json() : null))
          .then(setAi, () => {});
      });
    },
    [space, id],
  );

  const ask = useCallback(async () => {
    const data = (await fetch(`/api/v/${space}/${id}/watch`, { cache: "no-store" })
      .then((res) => res.json())
      .catch(() => null)) as WatchSources | { ok: false; reason: string } | null;
    if (data?.ok) {
      setRefused(null);
      setFiles(data);
      return data;
    }
    setFiles(null);
    setRefused(data?.reason === "password" ? "password" : "private");
    return null;
  }, [space, id]);

  useEffect(() => {
    if (open) return;
    const first = window.setTimeout(ask, 0);
    return () => window.clearTimeout(first);
  }, [open, ask]);

  // Locked since this page was made, or its pass ran out: ask again.
  const onRefused = useCallback(async () => {
    const next = await ask();
    return !next || next.src !== files?.src;
  }, [ask, files]);

  return (
    <div className="relative">
      {!files ? (
        <div className="grid h-dvh place-items-center overflow-y-auto bg-stage p-6 text-center text-white">
          {refused === "password" ? (
            <EmbedPassword space={space} id={id} onOpen={setFiles} />
          ) : (
            refused && (
              <div>
                <Icon name="lock" size={24} className="mx-auto mb-3.5" />
                <b className="mb-3.5 block text-heading">This video is private</b>
                <a href={`${site.url}/v/${space}/${id}`} target="_blank" rel="noopener" className={btn("primary")}>
                  Watch on Showthrough
                  <Icon name="arrow-up-right" size={14} />
                </a>
              </div>
            )
          )}
        </div>
      ) : files.image ? (
        <div className="grid h-dvh place-items-center overflow-hidden bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element -- served from the sender's own Cloudflare */}
          <img src={files.image} alt={files.title || "Screenshot"} className="max-h-full max-w-full object-contain" />
        </div>
      ) : (
        <Player src={files.src} poster={files.poster} onVideo={onVideo} onRefused={onRefused} bare fill captions={ai?.captions ?? null} captionsLanguage={ai?.language ?? null} chapters={ai?.chapters} />
      )}
      {badge && (
        <a
          href="https://www.showthrough.com/?ref=embed"
          target="_blank"
          rel="noopener"
          className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-control bg-[rgb(14_14_14/0.82)] py-1 pl-1 pr-2.5 text-xs font-medium text-white transition-colors hover:bg-black"
        >
          <LogoMark className="size-5" />
          Showthrough
        </a>
      )}
    </div>
  );
}

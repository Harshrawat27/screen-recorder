"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { PLACES } from "@/components/app/nav";
import { Kbd, iconBtn } from "@/components/app/ui";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { VideoThumb } from "@/components/video-thumb";
import type { SearchResults, SearchVideo } from "@/lib/search";
import { SETTINGS } from "@/lib/settings-pages";

// The dashboard's search: a button in the sidebar (or ⌘K / Ctrl+K) opens a command
// palette. Typing is debounced, older requests are cancelled, and answers are remembered
// for the session, so going back to an earlier query is instant.

const DEBOUNCE_MS = 200;

function duration(sec: number | null) {
  if (!sec) return null;
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function date(ms: number | null) {
  return ms ? new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
}

function useSearch(query: string, enabled: boolean) {
  const cache = useRef(new Map<string, SearchResults>());
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const key = query.trim().toLowerCase();
    const known = cache.current.get(key);
    if (known) {
      setResults(known);
      setLoading(false);
      setFailed(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    // The first (empty) query runs straight away; typing waits for a pause.
    const timer = setTimeout(
      async () => {
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(key)}`, { signal: controller.signal });
          if (!res.ok) throw new Error();
          const data = (await res.json()) as SearchResults;
          cache.current.set(key, data);
          setResults(data);
          setFailed(false);
        } catch {
          if (controller.signal.aborted) return;
          setFailed(true);
        }
        setLoading(false);
      },
      key ? DEBOUNCE_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, enabled]);

  // Renames and deletes change the answers; start fresh each time the palette opens.
  useEffect(() => {
    if (!enabled) cache.current.clear();
  }, [enabled]);

  return { results, loading, failed };
}

// Where search can take you besides videos and folders. A few words people look for that aren't a
// page's name lead to the page they're on.
const WORDS: Record<string, string> = {
  "/dashboard/profile": "photo email theme sign out settings",
  "/dashboard/general": "organization name logo settings",
  "/dashboard/team-members": "invite people remove settings",
  "/dashboard/share-pages": "domain badge recorded with settings",
  "/dashboard/usage": "cloudflare connection usage disconnect cost settings",
  "/dashboard/billing": "plan receipt upgrade settings",
  "/dashboard/mac": "chrome extension mac license key download settings",
};

export function DashboardSearch({ compact = false, member = false }: { compact?: boolean; member?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mac, setMac] = useState(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const { results, loading, failed } = useSearch(query, open);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the platform is only known in the browser
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (event: KeyboardEvent) => {
      // Two of these are on the page (sidebar and phone bar); only the one showing answers.
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && trigger.current?.offsetParent) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const finds = (href: string, label: string) => !q || label.toLowerCase().includes(q) || (q.length > 2 && (WORDS[href] ?? "").includes(q));
  const pages = PLACES.filter((page) => finds(page.href, page.label));
  const settings = q ? SETTINGS.filter((page) => !(member && page.adminOnly) && finds(page.href, page.label)) : [];
  const videos = results?.videos ?? [];
  const folders = q ? (results?.folders ?? []) : [];
  // Keep the highlight on the best match as results arrive, not on whatever was first before.
  const first = videos[0] ? `video-${videos[0].id}` : folders[0] ? `folder-${folders[0].id}` : (pages[0] ?? settings[0]) ? `page-${(pages[0] ?? settings[0]).href}` : "";
  const [selected, setSelected] = useState("");
  const [shownFirst, setShownFirst] = useState("");
  if (first !== shownFirst) {
    setShownFirst(first);
    setSelected(first);
  }

  function go(run: () => void) {
    setOpen(false);
    run();
  }

  const openVideo = (video: SearchVideo) => go(() => window.open(video.href, "_blank", "noopener"));

  return (
    <>
      {compact ? (
        <button ref={trigger} type="button" aria-label="Search" onClick={() => setOpen(true)} className={iconBtn("lg")}>
          <Icon name="search" size={20} />
        </button>
      ) : (
        <button
          ref={trigger}
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-control border border-line-strong bg-canvas pl-2.5 pr-2 text-faint transition-colors duration-75 hover:border-control"
        >
          <Icon name="search" />
          <span className="flex-1 text-left">Search</span>
          <Kbd>{mac ? "⌘K" : "Ctrl K"}</Kbd>
        </button>
      )}

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setQuery("");
        }}
        title="Search"
        description="Search your videos and dashboard pages"
      >
        {/* The server does the matching for videos, so cmdk's own filter is off. */}
        <Command shouldFilter={false} loop value={selected} onValueChange={setSelected}>
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search videos and folders…" autoFocus />
          <CommandList>
            {videos.length > 0 && (
              <CommandGroup heading={q ? "Videos" : "Recent videos"}>
                {videos.map((video) => (
                  <CommandItem key={video.id} value={`video-${video.id}`} onSelect={() => openVideo(video)}>
                    <span className="relative aspect-video w-16 shrink-0 overflow-hidden rounded-[6px] bg-stage">
                      {video.thumb && <VideoThumb src={video.thumb} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{video.title}</span>
                      <span className="tabular block text-small text-muted">
                        {[date(video.createdAt), duration(video.durationSec)].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {folders.length > 0 && (
              <CommandGroup heading="Folders">
                {folders.map((folder) => (
                  <CommandItem key={folder.id} value={`folder-${folder.id}`} onSelect={() => go(() => router.push(folder.href))}>
                    <Icon name="folder" className="mx-6 text-muted" />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                    <span className="tabular text-small text-muted">
                      {folder.videos} video{folder.videos === 1 ? "" : "s"}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {[
              { heading: "Go to", list: pages },
              { heading: "Settings", list: settings },
            ].map(
              ({ heading, list }) =>
                list.length > 0 && (
                  <CommandGroup key={heading} heading={heading}>
                    {list.map((page) => (
                      <CommandItem key={page.href} value={`page-${page.href}`} onSelect={() => go(() => router.push(page.href))}>
                        <Icon name={page.icon} className="mx-6 text-muted" />
                        {page.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ),
            )}

            {videos.length === 0 && folders.length === 0 && pages.length === 0 && settings.length === 0 && (
              <CommandEmpty>
                {loading ? "Searching…" : failed ? "Search isn’t available right now. Try again in a moment." : `Nothing matches “${query.trim()}”.`}
              </CommandEmpty>
            )}
            {loading && (videos.length > 0 || folders.length > 0 || pages.length > 0) && <p className="px-2 pb-1 pt-2 text-small text-faint">Searching…</p>}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}


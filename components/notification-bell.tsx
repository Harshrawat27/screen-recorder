'use client';

import { Popover } from '@base-ui/react/popover';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { Icon } from '@/components/app/icon';
import { Badge, Face, Light, iconBtn, tab as tabClass } from '@/components/app/ui';
import { FolderMark } from '@/components/page-logo';
import { openUpgrade } from '@/components/upgrade';
import type { ShareNotice } from '@/lib/shared-folders';

// The bell in the dashboard's top bar: new comments and reactions on your videos. They're kept
// in your own Cloudflare. The list loads when the dashboard opens; after that a live connection
// to your own Worker (a Durable Object in your Cloudflare) pushes new ones the moment they
// happen. If that connection drops, it reconnects and reloads the list, so nothing is missed;
// coming back to the tab reloads it too. Opening the bell marks everything read.
//
// Shared folders are in it as well, for everyone: also on the free plan and without a Cloudflare, where
// the rest of the bell is off.

type VideoItem = {
  id: string;
  kind: 'comment' | 'reply' | 'reaction' | 'watched' | 'first_view';
  videoTitle: string | null;
  actor: { name: string; image: string | null };
  body: string | null;
  emoji: string | null;
  atSec: number | null;
  createdAt: number;
  read: boolean;
  href: string;
};
/** Comments and views are about a video; the others are about a shared folder (lib/shared-folders.ts). */
type Item = VideoItem | ShareNotice;

type Data = { enabled: boolean; reason?: string; unread: number; items: Item[]; space?: string; live?: string };

const MIN_GAP_MS = 20_000;
const KEEPALIVE_MS = 50_000;
const MAX_ITEMS = 50;

// The tabs in the bell. Views covers both "Rahul watched" and "got its first view".
const TABS = [
  { key: 'all', label: 'All', kinds: null },
  { key: 'comments', label: 'Comments', kinds: ['comment', 'reply'] },
  { key: 'reactions', label: 'Reactions', kinds: ['reaction'] },
  { key: 'views', label: 'Views', kinds: ['watched', 'first_view'] },
] as const;
type Tab = (typeof TABS)[number]['key'];

const EMPTY: Record<Tab, string> = {
  all: '',
  comments: 'No comments yet.',
  reactions: 'No reactions yet.',
  views: 'No views yet. You’ll see when a teammate watches, and when a new video gets its first view.',
};

const hrefFor = (space: string, n: { videoId: string; commentId: string | null }) =>
  `/v/${space}/${n.videoId}${n.commentId ? `?c=${n.commentId}` : ''}`;

function ago(ms: number) {
  const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function emptyText(data: Data | null) {
  if (!data) return 'Loading…';
  if (data.enabled) return 'Nothing yet. When someone watches, comments on or reacts to your videos, you’ll see it here.';
  if (data.reason === 'update') return 'Update your video backend (in the sidebar) to turn on notifications.';
  if (data.reason === 'admin_update') return 'Notifications turn on once your admin updates the video backend.';
  if (data.reason === 'unreachable') return 'Couldn’t reach your Cloudflare just now. Try again in a moment.';
  return 'Connect Cloudflare to get notifications about your videos.';
}

// One list and one live connection for the whole page, shared by every bell on it (the dashboard
// has one in the phone header and one in the desktop bar). It starts with the first bell on the
// page and stops when the last one goes.
const store = (() => {
  let data: Data | null = null;
  let lastLoad = 0;
  let openBells = 0;
  let users = 0;
  let stop: (() => void) | null = null;
  const listeners = new Set<() => void>();

  const set = (next: Data | null) => {
    data = next;
    listeners.forEach((listener) => listener());
  };

  async function load(force = false): Promise<Data | null> {
    if (!force && Date.now() - lastLoad < MIN_GAP_MS) return null;
    lastLoad = Date.now();
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return null;
      const next = (await res.json()) as Data;
      set(next);
      return next;
    } catch {
      // Keep what's shown; the next visit to the tab tries again.
      return null;
    }
  }

  const markRead = () => void fetch('/api/notifications', { method: 'POST' }).catch(() => {});

  /** A notification pushed by the Worker: add it to the top, and count it unless a bell is open. */
  function receive(item: Omit<VideoItem, 'href'> & { videoId: string; commentId: string | null }) {
    if (!data || data.items.some((i) => i.id === item.id)) return;
    const seen = openBells > 0;
    const shown = { ...item, read: seen, href: hrefFor(data.space ?? '', item) };
    set({ ...data, unread: seen ? data.unread : data.unread + 1, items: [shown, ...data.items].slice(0, MAX_ITEMS) });
    if (seen) markRead();
  }

  // The list when the page opens, then the live connection. Coming back to the tab reloads the
  // list, and reconnects if the connection had dropped.
  function start() {
    let alive = true;
    let socket: WebSocket | null = null;
    let attempts = 0;
    let retryTimer = 0;

    /** Opens the live connection with a fresh ticket (each list load carries one). */
    const connect = (url?: string) => {
      if (!url || !alive || socket) return;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        return;
      }
      socket = ws;
      let ping = 0;
      ws.onopen = () => {
        attempts = 0;
        // Keeps the connection from being closed as idle; answered without waking anything up.
        ping = window.setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), KEEPALIVE_MS);
      };
      ws.onmessage = (event) => {
        if (event.data === 'pong') return;
        try {
          const message = JSON.parse(String(event.data));
          if (message?.type === 'notification' && message.item) receive(message.item);
        } catch {
          // not for us
        }
      };
      ws.onclose = () => {
        window.clearInterval(ping);
        if (socket === ws) socket = null;
        if (!alive || attempts >= 8) return; // after 8 tries, wait until you come back to the tab
        // Reconnect after a growing pause (2s, 4s, 8s … up to a minute). Reloading the list first
        // catches anything that arrived while disconnected, and brings a new ticket.
        const wait = Math.min(60_000, 2000 * 2 ** attempts++);
        retryTimer = window.setTimeout(() => {
          if (document.visibilityState === 'visible') void reload();
        }, wait);
      };
    };

    const reload = async () => {
      const next = await load(true);
      connect(next?.live);
    };

    const first = window.setTimeout(() => void reload(), 0);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (socket) {
        void load();
        return;
      }
      attempts = 0;
      void reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearTimeout(retryTimer);
      socket?.close();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }

  return {
    get: () => data,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (users++ === 0) stop = start();
      return () => {
        listeners.delete(listener);
        if (--users === 0) {
          stop?.();
          stop = null;
        }
      };
    },
    /** A bell opened: everything is seen. */
    opened() {
      openBells++;
      void load();
      if (data?.unread) {
        set({ ...data, unread: 0 });
        markRead();
      }
    },
    /** A bell closed: the "new" dots go. */
    closed() {
      openBells = Math.max(0, openBells - 1);
      if (data) set({ ...data, items: data.items.map((i) => ({ ...i, read: true })) });
    },
  };
})();

function Mark({ item }: { item: Item }) {
  if (item.kind === 'folder_shared') return <FolderMark name={item.folder.name} logo={item.folder.logo} size='lg' />;
  if (item.kind === 'first_view') {
    return (
      <span aria-hidden className='grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-text'>
        <Icon name='eye' size={17} />
      </span>
    );
  }
  return <Face name={item.actor.name} image={item.actor.image} size='lg' />;
}

function AboutFolder({ item: { kind, actor, folder } }: { item: ShareNotice }) {
  const name = <span className='break-words font-semibold'>{folder.name}</span>;
  return (
    <>
      <p>
        <span className='font-semibold'>{actor.name}</span> {kind === 'folder_shared' ? <>shared {name} with you</> : kind === 'folder_left' ? <>left {name}</> : <>opened {name}</>}
      </p>
      {folder.videos !== null && (
        <p className='mt-0.5 text-muted'>
          {folder.videos} video{folder.videos === 1 ? '' : 's'}
        </p>
      )}
    </>
  );
}

function AboutVideo({ item: n }: { item: VideoItem }) {
  if (n.kind === 'first_view') {
    return (
      <p>
        <span className='font-semibold'>{n.videoTitle || 'Your video'}</span> got its first view
      </p>
    );
  }
  return (
    <>
      <p>
        <span className='font-semibold'>{n.actor.name}</span>{' '}
        {n.kind === 'comment' ? 'commented on' : n.kind === 'reply' ? 'replied to your comment on' : n.kind === 'watched' ? 'watched' : <>reacted {n.emoji} to</>}{' '}
        <span className='font-semibold'>{n.videoTitle || 'your video'}</span>
      </p>
      {(n.kind === 'comment' || n.kind === 'reply') && n.body && <p className='mt-0.5 line-clamp-2 text-muted'>“{n.body}”</p>}
    </>
  );
}

export function NotificationBell({ phone = false }: { phone?: boolean }) {
  const data = useSyncExternalStore(store.subscribe, store.get, () => null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('all');

  const onOpenChange = (next: boolean) => {
    if (next === open) return;
    // Free plan: the bell is there, and pressing it offers the upgrade. Unless it has something to say.
    if (next && data?.reason === 'plan' && !data.items.length) return openUpgrade('notifications');
    setOpen(next);
    if (next) store.opened();
    else store.closed();
  };

  const unread = data?.unread ?? 0;
  const all = data?.items ?? [];
  // Only about shared folders: the rest is off, and why is said below them.
  const only = Boolean(data && !data.enabled && all.length);
  const kinds = only ? null : TABS.find((t) => t.key === tab)?.kinds;
  const items = kinds ? all.filter((i) => (kinds as readonly string[]).includes(i.kind)) : all;
  const unseen = (key: Tab) => {
    const k = TABS.find((t) => t.key === key)?.kinds;
    return all.some((i) => !i.read && (!k || (k as readonly string[]).includes(i.kind)));
  };

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        className={iconBtn(phone ? 'lg' : 'md')}
      >
        <Icon name='bell' size={phone ? 20 : 18} />
        {unread > 0 && <span className={`absolute size-2 rounded-full bg-signal ring-2 ${phone ? 'right-2.5 top-2.5 ring-canvas' : 'right-2 top-2 ring-ground'}`} />}
      </Popover.Trigger>
      <Popover.Portal>
        {/* The bell sits in a bar that stays at the top while the page scrolls, so the panel is placed
            relative to the window ("fixed"): it doesn't have to be moved on every scroll, which made it shake. */}
        <Popover.Positioner side='bottom' align={phone ? 'end' : 'start'} sideOffset={6} collisionPadding={8} positionMethod='fixed' className='z-[200]'>
          <Popover.Popup className='flex max-h-(--available-height) w-[min(420px,calc(100vw-24px))] flex-col origin-[var(--transform-origin)] overflow-hidden rounded-card bg-surface shadow-pop outline-none transition duration-150 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0'>
            <div className={`shrink-0 border-b border-line px-4 pt-3 ${only ? 'pb-3' : ''}`}>
              <Popover.Title className='text-heading'>Notifications</Popover.Title>
              <div role='tablist' aria-label='Show' className={`mt-3 flex gap-5 ${only ? 'hidden' : ''}`}>
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type='button'
                    role='tab'
                    aria-selected={tab === t.key}
                    onClick={() => setTab(t.key)}
                    className={`flex items-center gap-2 ${tabClass(tab === t.key)}`}
                  >
                    {t.label}
                    {tab !== t.key && unseen(t.key) && t.key !== 'all' && <span aria-label='new' className='size-1.5 rounded-full bg-signal' />}
                  </button>
                ))}
              </div>
            </div>
            {items.length === 0 ? (
              <p className='mx-auto min-h-0 max-w-[320px] overflow-y-auto text-pretty px-5 py-12 text-center text-muted'>
                {all.length === 0 || tab === 'all' ? emptyText(data) : EMPTY[tab]}
              </p>
            ) : (
              <ul className='max-h-[460px] min-h-0 overflow-y-auto overscroll-contain p-1'>
                {items.map((n) => (
                  <li key={n.id}>
                    <Link href={n.href ?? '/dashboard'} prefetch={false} onClick={() => setOpen(false)} className='flex gap-3 rounded-control px-3 py-2.5 hover:bg-sunken'>
                      <Mark item={n} />
                      <div className='min-w-0 flex-1'>
                        {'folder' in n ? <AboutFolder item={n} /> : <AboutVideo item={n} />}
                        <p className='mt-0.5 text-small text-faint'>
                          {ago(n.createdAt)}
                          {'atSec' in n && n.atSec != null && <>, at {clock(n.atSec)}</>}
                        </p>
                      </div>
                      {!n.read && <span role='img' aria-label='New'><Light className='mx-1 mt-1.5' /></span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {only &&
              (data?.reason === 'plan' ? (
                <button
                  type='button'
                  onClick={() => {
                    onOpenChange(false);
                    openUpgrade('notifications');
                  }}
                  className='flex min-h-11 shrink-0 cursor-pointer items-center gap-3 border-t border-line px-4 text-left text-muted hover:text-text'
                >
                  <span className='flex-1'>Comments, reactions and views</span>
                  <Badge tone='line'>Individual</Badge>
                </button>
              ) : (
                <p className='shrink-0 border-t border-line px-4 py-3 text-small text-muted'>{emptyText(data)}</p>
              ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

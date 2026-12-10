'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { type LocalStudio, STUDIO_EXT_KEY, deleteFromExtension, listFromExtension } from '@/lib/studio/project';

// Studio recordings that haven't been saved yet. They live only in the extension in this
// browser (nothing is uploaded), so the library shows them in their own "Local videos" tab:
// open one to keep editing, save it or download it, or delete it. The extension removes them
// itself after 30 days.

/** The unsaved Studio recordings in this browser (null while loading or without the extension). */
export function useLocalStudio(enabled: boolean) {
  // Which copy of the extension (a development copy has its own id); read once, in the browser.
  const [ext] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem(STUDIO_EXT_KEY);
    } catch {
      return null;
    }
  });
  const [items, setItems] = useState<LocalStudio[] | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    listFromExtension(ext).then((list) => {
      if (cancelled || !list) return;
      // A title typed in the editor is kept in this browser until it's saved.
      setItems(
        list.map((r) => {
          let title = r.title;
          try {
            title = localStorage.getItem(`studio-title:${r.id}`) || title;
          } catch {}
          return { ...r, title };
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, ext]);

  const remove = useCallback(
    async (id: string) => {
      setItems((list) => list?.filter((r) => r.id !== id) ?? null);
      await deleteFromExtension(id, ext);
      try {
        localStorage.removeItem(`studio-edits:${id}`);
        localStorage.removeItem(`studio-title:${id}`);
      } catch {}
    },
    [ext],
  );

  return { items, ext, remove };
}

function length(sec: number | null) {
  if (!sec || !Number.isFinite(sec)) return null;
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function daysLeft(expiresAt: number | null) {
  if (!expiresAt) return null;
  const days = Math.max(0, Math.ceil((expiresAt - Date.now()) / 864e5));
  return days <= 1 ? 'Deleted tomorrow' : `Deleted in ${days} days`;
}

function when(at: number | null) {
  if (!at) return '';
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function LocalStudioGrid({ items, ext, onDelete }: { items: LocalStudio[]; ext: string | null; onDelete: (id: string) => void }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <div className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'>
      {items.map((r) => {
        const href = `/studio/${r.id}${ext ? `?ext=${ext}` : ''}`;
        const len = length(r.durationSec);
        return (
          <article key={r.id} className='group rounded-[18px] border border-line bg-surface p-2.5 transition-shadow hover:shadow-pop'>
            <Link href={href} className='group/thumb relative block aspect-video overflow-hidden rounded-[12px] bg-stage'>
              {r.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element -- a data: URL made by the extension
                <img src={r.thumbnail} alt='' className='absolute inset-0 size-full object-cover' />
              ) : (
                <span className='absolute inset-0 bg-gradient-to-br from-neutral-700 to-neutral-950' />
              )}
              <span className='absolute inset-0 bg-black/0 transition-colors group-hover/thumb:bg-black/25' />
              <span className='absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover/thumb:opacity-100 group-focus-visible/thumb:opacity-100'>
                <span className='inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black shadow-lg'>Open in Studio</span>
              </span>
              <span title='Only in this browser' className='absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white'>
                Local
              </span>
              {len && <span className='tabular absolute bottom-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white'>{len}</span>}
            </Link>
            <div className='px-1.5 pb-1.5 pt-3'>
              <Link href={href} className='block truncate text-[15px] font-semibold hover:underline hover:underline-offset-2'>
                {r.title || 'Studio recording'}
              </Link>
              <div className='mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px] text-muted'>
                <span className='truncate'>
                  {when(r.createdAt)}
                  {daysLeft(r.expiresAt) && <> · {daysLeft(r.expiresAt)}</>}
                </span>
                {confirming === r.id ? (
                  <span className='flex shrink-0 items-center gap-1'>
                    <button type='button' onClick={() => setConfirming(null)} className='rounded-control px-2 py-1 font-medium hover:bg-sunken'>
                      Keep
                    </button>
                    <button
                      type='button'
                      onClick={() => {
                        setConfirming(null);
                        onDelete(r.id);
                      }}
                      className='rounded-control bg-[#dc2626] px-2 py-1 font-semibold text-white hover:bg-[#b91c1c]'
                    >
                      Delete for good
                    </button>
                  </span>
                ) : (
                  <button type='button' onClick={() => setConfirming(r.id)} className='shrink-0 rounded-control px-2 py-1 font-medium hover:bg-sunken hover:text-text'>
                    Delete
                  </button>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/** The Offline videos page: this browser's Studio recordings, or a note when there are none. */
export function OfflineVideos() {
  const { items, ext, remove } = useLocalStudio(true);
  // The extension answers within a moment; no answer means it isn't in this browser.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setWaited(true), 2500);
    return () => window.clearTimeout(id);
  }, []);
  if (items === null)
    return <p className='text-muted'>{waited ? 'Open this page in Chrome with the Showthrough extension to see your offline videos.' : 'Looking for offline videos…'}</p>;
  if (!items.length) return <p className='text-muted'>No offline videos in this browser yet. Record in Studio mode and they appear here.</p>;
  return <LocalStudioGrid items={items} ext={ext} onDelete={remove} />;
}

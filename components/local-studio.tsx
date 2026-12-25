'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/app/icon';
import { Empty, Notice, btn } from '@/components/app/ui';
import { Picture, cardMeta, cardTitle, onPicture, pictureActions, videoGrid } from '@/components/app/video-card';
import { VideoGridSkeleton } from '@/components/skeletons';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { type LocalStudio, STUDIO_EXT_KEY, deleteFromExtension, listFromExtension } from '@/lib/studio/project';

// Studio recordings that haven't been saved yet. They live only in the extension in this
// browser (nothing is uploaded), so they have a page of their own, On this device: open one to
// keep editing, save it or download it, or delete it. The extension removes them
// itself after 30 days.

/** The unsaved Studio recordings in this browser (null while loading or without the extension). */
function useLocalStudio(enabled: boolean) {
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

const daysLeft = (expiresAt: number | null) => (expiresAt ? Math.max(0, Math.ceil((expiresAt - Date.now()) / 864e5)) : null);

function when(at: number | null) {
  if (!at) return '';
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function LocalStudioGrid({ items, ext, onDelete }: { items: LocalStudio[]; ext: string | null; onDelete: (id: string) => void }) {
  const [deleting, setDeleting] = useState<LocalStudio | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={videoGrid}>
        {items.map((r) => {
          const href = `/studio/${r.id}${ext ? `?ext=${ext}` : ''}`;
          const left = daysLeft(r.expiresAt);
          return (
            <article key={r.id} className='group relative min-w-0'>
              <Link href={href} className='block rounded-card'>
                <Picture src={null} length={length(r.durationSec)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL made by the extension */}
                  {r.thumbnail && <img src={r.thumbnail} alt='' className='absolute inset-0 size-full object-cover' />}
                </Picture>
                <span className={cardTitle}>{r.title || 'Studio recording'}</span>
              </Link>
              <p className={cardMeta}>
                {left !== null && <span className={left < 7 ? 'font-medium text-signal-text' : ''}>{left <= 1 ? 'Last day' : `${left} days left`}</span>}
                <span>{when(r.createdAt)}</span>
              </p>
              <div className={pictureActions}>
                <button
                  type='button'
                  aria-label={`Delete “${r.title || 'Studio recording'}”`}
                  title='Delete'
                  onClick={() => {
                    setDeleting(r);
                    setOpen(true);
                  }}
                  className={`${onPicture} w-7`}
                >
                  <Icon name='trash-2' size={14} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this recording?</DialogTitle>
            <DialogDescription>
              &ldquo;{deleting?.title || 'Studio recording'}&rdquo; is only in this browser, so it&rsquo;s gone for good.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose className={btn('quiet')}>Cancel</DialogClose>
            <button
              type='button'
              onClick={() => {
                if (deleting) onDelete(deleting.id);
                setOpen(false);
              }}
              className={btn('danger')}
            >
              Delete recording
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** On this device: this browser's Studio recordings, or a note when there are none. */
export function OfflineVideos() {
  const { items, ext, remove } = useLocalStudio(true);
  // The extension answers within a moment; no answer means it isn't in this browser.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setWaited(true), 2500);
    return () => window.clearTimeout(id);
  }, []);
  if (items === null) {
    if (!waited) return <VideoGridSkeleton count={4} />;
    return (
      <Empty icon='hard-drive' title='Open this page in Chrome'>
        Studio recordings are kept by the Showthrough extension, in the browser you recorded with.
      </Empty>
    );
  }
  if (!items.length)
    return (
      <Empty icon='hard-drive' title='Nothing on this device'>
        Record in Studio mode and it waits here until you save it.
      </Empty>
    );
  return (
    <>
      <div className='mb-6'>
        <Notice icon='hard-drive'>Studio recordings stay in this browser for 30 days. Save one to your library to keep it.</Notice>
      </div>
      <LocalStudioGrid items={items} ext={ext} onDelete={remove} />
    </>
  );
}

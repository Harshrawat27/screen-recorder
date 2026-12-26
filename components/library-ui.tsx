'use client';

import { VideoDownloads, useVideoDownload } from '@/components/video-download';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useActions } from '@/components/app/actions';
import { Icon } from '@/components/app/icon';
import { RecordButton } from '@/components/app/top-bar';
import { Empty, Light, btn, iconBtn, input, segment, segments, tab as tabClass } from '@/components/app/ui';
import { Picture, cardMeta, cardTitle, onPicture, pictureActions, videoGrid } from '@/components/app/video-card';
import { LibrarySort, type Sort, sorted } from '@/components/library-sort';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  type FolderOption,
  MoveDialog,
} from '@/components/folder-ui';
import { previewPart } from '@/lib/preview-part';
import { type WatchRules, isLocked, watchLabel } from '@/lib/watch';
import { useContinue, useReady } from '@/components/app/ready';
import { openUpgrade } from '@/components/upgrade';
import { WatchDialog, type WatchStart, type Watched } from '@/components/watch-dialog';
import { EmailDialog } from '@/components/email-dialog';
import { EmbedDialog } from '@/components/embed-dialog';

// The player is only downloaded the first time someone points at a video.
const SilentLoop = dynamic(() => import('@/components/silent-loop'), { ssr: false });

// A list of videos: the library, one folder, or one person's. Tabs, order, grid or list, and what
// you can do with each video. Everything here is plain props, so the server page stays in charge
// of the data. Stars, and the view and order you picked, are kept in this browser.

export type LibraryVideo = {
  id: string;
  title: string;
  href: string;
  /** The share link to copy when it's on the owner's own domain (else href on this site). */
  link?: string;
  /** The HLS playlist, for downloading as MP4. Null (like its picture) until its password is typed. */
  src: string | null;
  thumb: string | null;
  length: string | null;
  /** The length in seconds, for the moving preview on hover. */
  seconds?: number | null;
  when: string;
  /** When it was recorded, for sorting. */
  createdAt?: number | null;
  /** Who recorded it, shown when a list has more than one person's videos. */
  by?: string;
  ready: boolean;
  views: number;
  comments: number;
  reactions: number;
  /** Whether to show views, comments and reactions (paid plan). */
  stats?: boolean;
  folderId: string | null;
  /** Who recorded it (account id). */
  recordedBy?: string;
  /** Whether the viewer may rename, move, delete and share it (their own, or anything for the admin). */
  canManage?: boolean;
  /** The viewer recorded it. */
  mine?: boolean;
  /** Who can watch it (lib/watch.ts). */
  watch?: WatchRules;
  /** Set in "Who can see this", which "Who can watch" replaced: only chosen teammates find it. */
  chosen?: boolean;
  /** A screenshot from the extension, and its full picture (shot.png), if the viewer may see it. */
  screenshot?: boolean;
  image?: string | null;
  /** Downloading a screenshot is paid: on the free plan the menu item offers the upgrade. */
  downloadLocked?: boolean;
  /** The editor is paid: on the free plan "Edit video" offers the upgrade. */
  editLocked?: boolean;
};

/** Someone in the team. */
export type TeamPerson = { id: string; name: string; email: string; image?: string | null };

type Tab = 'videos' | 'starred';

// Rename and delete, shared with every card and row. The library updates right away and the
// server page refreshes behind it.
type VideoActions = {
  renamed: (id: string, title: string) => void;
  deleted: (id: string) => void;
  moved: (id: string, folderId: string | null) => void;
  folders: FolderOption[];
  foldersEnabled: boolean;
  /** Folders are on the paid plan: "Add to folder" offers the upgrade. */
  foldersLocked?: boolean;
  /** Videos in the viewer's Watch later; null when Watch later isn't available yet. */
  later: Set<string> | null;
  toggleLater: (id: string) => void;
  /** The team, when the library is a team's (version 7+); null otherwise. */
  team: { people: TeamPerson[]; ownerId: string } | null;
  /** Who can watch was saved. */
  watched: (id: string, watch: Watched) => void;
  stars: Set<string>;
  toggleStar: (id: string) => void;
};
const Actions = createContext<VideoActions>({
  renamed: () => {},
  deleted: () => {},
  moved: () => {},
  folders: [],
  foldersEnabled: false,
  later: null,
  toggleLater: () => {},
  team: null,
  watched: () => {},
  stars: new Set(),
  toggleStar: () => {},
});
type View = 'grid' | 'list';

/** Saves a screenshot as "<title>.png". */
async function downloadImage(src: string, title: string) {
  try {
    const res = await fetch(src, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const url = URL.createObjectURL(await res.blob());
    const name = title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Screenshot';
    const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.png` });
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    window.open(src, '_blank', 'noopener');
  }
}

const copyLink = (video: LibraryVideo) =>
  navigator.clipboard?.writeText(video.link ?? new URL(video.href, window.location.origin).toString());

function VideoMenu({
  video,
  trigger,
}: {
  video: LibraryVideo;
  trigger: string;
}) {
  const [dialog, setDialog] = useState<
    'rename' | 'delete' | 'move' | 'watch' | 'embed' | 'email' | null
  >(null);
  // /v/<space>/<id>, for the embed code.
  const [, , embedSpace, embedId] = video.href.split('/');
  const { folders, foldersEnabled, foldersLocked, moved, later, toggleLater, watched, stars, toggleStar } =
    useContext(Actions);
  const { ready } = useReady();
  const starred = stars.has(video.id);
  // Teammates' videos can be watched, saved and downloaded, but only changed by whoever made them.
  const manage = video.canManage !== false;
  const router = useRouter();
  const download = useVideoDownload();
  const copy = () => copyLink(video);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label='More actions' className={trigger}>
          <Icon name='ellipsis' />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' sideOffset={6} className='w-58'>
          <DropdownMenuItem onClick={copy}>
            <Icon name='link' />
            Copy link
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => toggleStar(video.id)}>
            <Icon name='star' className={starred ? 'fill-current' : ''} />
            {starred ? 'Remove star' : 'Star'}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!later} onClick={() => toggleLater(video.id)}>
            <Icon name='bookmark' className={later?.has(video.id) ? 'fill-current' : ''} />
            {later?.has(video.id) ? 'Remove from Watch later' : 'Watch later'}
          </DropdownMenuItem>
          {manage && (
            <DropdownMenuItem
              disabled={!foldersEnabled}
              onClick={() => (foldersLocked ? openUpgrade('folders') : setDialog('move'))}
            >
              <Icon name='folder-input' />
              Add to folder
            </DropdownMenuItem>
          )}
          {manage && (
            <DropdownMenuItem onClick={() => ready('whoCanWatch', () => setDialog('watch'), { plan: false, as: `watch:${video.id}` })}>
              <Icon name='lock' />
              Who can watch
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          {manage && !video.screenshot && (
            <DropdownMenuItem
              disabled={!video.ready}
              onClick={() => (video.editLocked ? openUpgrade('editor') : router.push(`/editor/${embedSpace}/${video.id}`))}
            >
              <Icon name='scissors' />
              Edit
            </DropdownMenuItem>
          )}
          {manage && (
            <DropdownMenuItem onClick={() => setDialog('rename')}>
              <Icon name='pencil' />
              Rename
            </DropdownMenuItem>
          )}
          {video.screenshot ? (
            <DropdownMenuItem
              disabled={!video.ready || !video.image}
              onClick={() => (video.downloadLocked ? openUpgrade('screenshotDownload') : downloadImage(video.image as string, video.title))}
            >
              <Icon name='download' />
              Download image
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuItem disabled={!video.ready || !video.src} onClick={() => video.src && download(video.src, video.title)}>
                <Icon name='download' />
                Download MP4
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog('embed')}>
                <Icon name='code' />
                Embed
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog('email')}>
                <Icon name='mail' />
                Copy for email
              </DropdownMenuItem>
            </>
          )}
          {manage && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant='destructive' onClick={() => setDialog('delete')}>
                <Icon name='trash-2' />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <RenameDialog
        video={video}
        open={dialog === 'rename'}
        onClose={() => setDialog(null)}
      />
      {manage && (
        <WatchDialog
          space={embedSpace}
          id={video.id}
          open={dialog === 'watch'}
          onClose={() => setDialog(null)}
          onSaved={(watch) => watched(video.id, watch)}
        />
      )}
      <DeleteDialog
        video={video}
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
      />
      {embedSpace && embedId && (
        <EmbedDialog
          space={embedSpace}
          id={embedId}
          title={video.watch && isLocked(video.watch) ? null : video.title}
          open={dialog === 'embed'}
          onOpenChange={(next) => !next && setDialog(null)}
        />
      )}
      {embedSpace && embedId && (
        <EmailDialog
          space={embedSpace}
          id={embedId}
          open={dialog === 'email'}
          onOpenChange={(next) => !next && setDialog(null)}
        />
      )}
      {foldersEnabled && (
        <MoveDialog
          open={dialog === 'move'}
          onClose={() => setDialog(null)}
          videoId={video.id}
          videoTitle={video.title}
          current={video.folderId}
          folders={folders}
          onMoved={(folderId) => moved(video.id, folderId)}
        />
      )}
    </>
  );
}

const TITLE_MAX = 120;

function RenameDialog({
  video,
  open,
  onClose,
}: {
  video: LibraryVideo;
  open: boolean;
  onClose: () => void;
}) {
  const { renamed } = useContext(Actions);
  const [title, setTitle] = useState(video.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = title.replace(/\s+/g, ' ').trim();

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!clean || busy) return;
    if (clean === video.title) return onClose();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/videos/${video.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: clean }),
      });
      if (!res.ok) throw new Error();
      renamed(video.id, clean);
      onClose();
    } catch {
      setError('Couldn’t rename the video. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        onClose();
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          setTitle(video.title);
          setError(null);
        }
      }}
    >
      <DialogContent>
        <form onSubmit={save}>
          <DialogHeader>
            <DialogTitle>{video.screenshot ? 'Rename screenshot' : 'Rename video'}</DialogTitle>
            <DialogDescription>
              The new name shows in your library and on the share page.
            </DialogDescription>
          </DialogHeader>
          <input
            autoFocus
            value={title}
            maxLength={TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            aria-label='Video name'
            className={`mt-5 ${input()}`}
          />
          {error && (
            <p role='alert' className='mt-2 text-small text-danger'>
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose className={btn('quiet')}>
              Cancel
            </DialogClose>
            <button
              type='submit'
              disabled={!clean || busy}
              className={btn('primary')}
            >
              {busy ? 'Saving…' : 'Save'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  video,
  open,
  onClose,
}: {
  video: LibraryVideo;
  open: boolean;
  onClose: () => void;
}) {
  const { deleted } = useContext(Actions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/videos/${video.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      onClose();
      deleted(video.id);
    } catch {
      setError('Couldn’t delete the video. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setError(null);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{video.screenshot ? 'Delete this screenshot?' : 'Delete this video?'}</DialogTitle>
          <DialogDescription>
            &ldquo;{video.title}&rdquo; is deleted for good from your Cloudflare,
            and its link stops working.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role='alert' className='mt-4 text-small text-danger'>
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose disabled={busy} className={btn('quiet')}>
            Cancel
          </DialogClose>
          <button
            type='button'
            onClick={remove}
            disabled={busy}
            className={btn('danger')}
          >
            {busy ? 'Deleting…' : video.screenshot ? 'Delete screenshot' : 'Delete video'}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Thumb({ video, small = false, className = '' }: { video: LibraryVideo; small?: boolean; className?: string }) {
  // Pointing at a card plays a few silent seconds of that video. Only with a mouse, and only after
  // a moment, so moving across the page doesn't load every video on the way.
  const [hover, setHover] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const part =
    !small && video.ready && video.src && !video.screenshot && video.seconds && video.seconds >= 3
      ? previewPart(video.seconds)
      : null;
  return (
    <Link
      href={video.href}
      target='_blank'
      onPointerEnter={(e) => {
        if (!part || e.pointerType !== 'mouse') return;
        timer.current = window.setTimeout(() => setHover(true), 250);
      }}
      onPointerLeave={() => {
        window.clearTimeout(timer.current);
        setHover(false);
      }}
      className={`block rounded-card ${className}`}
    >
      <Picture src={video.thumb} length={small ? null : video.length} tag={small ? undefined : <PictureTag video={video} />} className={small ? 'rounded-[6px]' : ''}>
        {hover && part && video.src && <SilentLoop src={video.src} start={part.start} end={part.end} onMoving={() => {}} />}
      </Picture>
    </Link>
  );
}

/** On the picture: who can watch it, when that isn't just anyone, and that it's a screenshot. */
function PictureTag({ video }: { video: LibraryVideo }) {
  const watch = video.watch && isLocked(video.watch) ? watchLabel(video.watch, video.mine) : null;
  if (!watch) return video.screenshot ? 'Screenshot' : null;
  return (
    <span className='flex items-center gap-1.5'>
      <Icon name={watch.icon} size={12} />
      {video.screenshot ? <>Screenshot<span className='sr-only'>, {watch.tag}</span></> : watch.tag}
    </span>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function CopyLinkOnPicture({ video }: { video: LibraryVideo }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type='button'
      onClick={() => {
        void copyLink(video);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
      className={`${onPicture} px-2.5 [@media(hover:none)]:hidden`}
    >
      <Icon name={copied ? 'check' : 'link'} size={14} />
      {copied ? 'Copied' : 'Copy link'}
    </button>
  );
}

function VideoCard({ video }: { video: LibraryVideo }) {
  const { stars, toggleStar } = useContext(Actions);
  return (
    <article className='group min-w-0'>
      <div className='relative'>
        <Thumb video={video} />
        <div className={pictureActions}>
          <CopyLinkOnPicture video={video} />
          <VideoMenu video={video} trigger={`${onPicture} w-7`} />
        </div>
      </div>
      <Link href={video.href} target='_blank' className={cardTitle}>
        {video.title}
      </Link>
      <div className={cardMeta}>
        {stars.has(video.id) && (
          <button type='button' aria-label='Remove star' onClick={() => toggleStar(video.id)} className='cursor-pointer text-text'>
            <Icon name='star' size={14} className='fill-current' />
          </button>
        )}
        {video.by && <span className='truncate'>{video.by}</span>}
        <span className='shrink-0'>
          {video.ready ? (
            video.when
          ) : (
            <span className='flex items-center gap-2.5 pl-[3px] text-text'>
              <Light className='size-1.5!' />
              Uploading
            </span>
          )}
        </span>
        {video.stats !== false && <span className='shrink-0'>{plural(video.views, 'view')}</span>}
        {video.stats !== false && video.comments > 0 && <span className='truncate'>{plural(video.comments, 'comment')}</span>}
        {video.chosen && (
          <span title='Only people you chose' className='shrink-0'>
            <Icon name='lock' size={13} />
            <span className='sr-only'>Only chosen people</span>
          </span>
        )}
      </div>
    </article>
  );
}

const th = 'whitespace-nowrap border-b border-line px-3 pb-2.5 text-left text-small font-medium text-faint';
const td = 'whitespace-nowrap border-b border-line px-3 py-2.5 text-muted';

/** The same videos as rows, for comparing them. */
function VideoTable({ videos }: { videos: LibraryVideo[] }) {
  const { team, stars } = useContext(Actions);
  const stats = videos[0]?.stats !== false;
  const shared = Boolean(team && team.people.length > 1) || videos.some((v) => v.watch && isLocked(v.watch));
  const people = videos.some((v) => v.by);
  return (
    <div className='-mx-4 overflow-x-auto px-4'>
      <table className='tabular w-full border-separate border-spacing-0'>
        <thead>
          <tr>
            <th scope='col' className={`${th} pl-0!`}>
              Video
            </th>
            {people && <th scope='col' className={`${th} max-md:hidden`}>By</th>}
            <th scope='col' className={`${th} max-sm:hidden`}>Length</th>
            <th scope='col' className={`${th} max-sm:hidden`}>Recorded</th>
            {stats && <th scope='col' className={`${th} max-md:hidden`}>Views</th>}
            {stats && <th scope='col' className={`${th} max-lg:hidden`}>Comments</th>}
            {shared && <th scope='col' className={`${th} max-xl:hidden`}>Who can watch</th>}
            <th scope='col' className={`${th} pr-0!`}>
              <span className='sr-only'>Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {videos.map((video) => (
            <tr key={video.id} className='group'>
              <th scope='row' className='w-full max-w-0 border-b border-line py-2.5 pr-3 text-left font-semibold'>
                <span className='flex items-center gap-3.5'>
                  <Thumb video={video} small className='w-20 shrink-0 rounded-[6px]!' />
                  <Link href={video.href} target='_blank' className='min-w-0 truncate hover:underline hover:underline-offset-2'>
                    {video.title}
                  </Link>
                  {stars.has(video.id) && <Icon name='star' size={14} className='fill-current' />}
                </span>
              </th>
              {people && <td className={`${td} max-md:hidden`}>{video.by}</td>}
              <td className={`${td} max-sm:hidden`}>{video.length ?? (video.screenshot ? 'Screenshot' : '')}</td>
              <td className={`${td} max-sm:hidden`}>{video.ready ? video.when : 'Uploading'}</td>
              {stats && <td className={`${td} max-md:hidden`}>{video.views}</td>}
              {stats && <td className={`${td} max-lg:hidden`}>{video.comments}</td>}
              {shared && (
                <td className={`${td} max-xl:hidden`}>
                  <span className='flex items-center gap-1.5'>
                    <Icon name={watchLabel(video.watch ?? {}).icon} size={15} />
                    {watchLabel(video.watch ?? {}, video.mine).text}
                  </span>
                </td>
              )}
              <td className={`${td} pr-0! text-right`}>
                <VideoMenu video={video} trigger={iconBtn('sm')} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Something remembered in this browser, per person and organization. Works without storage too. */
function useKept<T>(key: string, first: T, read: (text: string) => T | null, write: (value: T) => string) {
  const [value, setValue] = useState(first);
  useEffect(() => {
    try {
      const kept = localStorage.getItem(key);
      const found = kept === null ? null : read(kept);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows it
      if (found !== null) setValue(found);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per key
  }, [key]);
  const save = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, write(next));
    } catch {}
  };
  return [value, save] as const;
}

export function LibraryView({
  videos,
  heading,
  folderOptions = [],
  foldersEnabled = false,
  foldersLocked = false,
  scope = null,
  space,
  watchLater,
  team = null,
  empty,
}: {
  videos: LibraryVideo[];
  /** Shown in place of the tabs: what this list is (a folder, a person). */
  heading?: React.ReactNode;
  /** The team behind this library, for sharing within it; leave out when there's none. */
  team?: { people: TeamPerson[]; ownerId: string } | null;
  /** Every folder, for "Add to folder". */
  folderOptions?: FolderOption[];
  foldersEnabled?: boolean;
  /** On the free plan: folder buttons stay, and offer the upgrade. */
  foldersLocked?: boolean;
  /** The folder being shown, or null for the library's top level. */
  scope?: string | null;
  /** This workspace's space, for Watch later. */
  space?: string;
  /** Ids of this library's videos in the viewer's Watch later; leave out when it isn't available. */
  watchLater?: string[];
  /** What to show when there's nothing in it. */
  empty: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>('videos');
  const [view, setView] = useKept<View>('st-view', 'grid', (t) => (t === 'list' || t === 'grid' ? t : null), (v) => v);
  const [sort, setSort] = useKept<Sort>('st-sort', 'newest', (t) => (t in { newest: 1, oldest: 1, watched: 1, name: 1, longest: 1 } ? (t as Sort) : null), (v) => v);
  const [starred, setStarred] = useKept<string[]>(
    `st-stars:${space ?? ''}`,
    [],
    (t) => {
      const list: unknown = JSON.parse(t);
      return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : null;
    },
    JSON.stringify
  );
  const stars = new Set(starred);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  const [movedTo, setMovedTo] = useState<Record<string, string | null>>({});
  const [watching, setWatching] = useState<Record<string, Watched>>({});
  const [later, setLater] = useState<Set<string> | null>(() =>
    watchLater && space ? new Set(watchLater) : null
  );
  const router = useRouter();
  // Back from an update or a payment that "Who can watch" asked for: goes on with that video, also
  // when it's too far down to be drawn yet.
  const { ready } = useReady();
  const [resumed, setResumed] = useState<{ id: string; start?: WatchStart; open: boolean } | null>(null);
  useContinue('watch', (rest) => {
    const [id, start] = rest.split(':');
    if (!videos.some((v) => v.id === id && v.canManage !== false)) return false;
    ready('whoCanWatch', () => setResumed({ id, start: start as WatchStart | undefined, open: true }), { plan: false, as: `watch:${rest}` });
  });
  const actions: VideoActions = {
    later,
    toggleLater: async (id) => {
      if (!later || !space) return;
      const saving = !later.has(id);
      const flip = (on: boolean) =>
        setLater((prev) => {
          const next = new Set(prev);
          if (on) next.add(id);
          else next.delete(id);
          return next;
        });
      flip(saving);
      const res = await fetch('/api/watch-later', {
        method: saving ? 'POST' : 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ space, videoId: id }),
      }).catch(() => null);
      if (!res?.ok) flip(!saving);
    },
    folders: folderOptions,
    foldersEnabled,
    foldersLocked,
    moved: (id, folderId) => {
      setMovedTo((prev) => ({ ...prev, [id]: folderId }));
      router.refresh();
    },
    renamed: (id, title) => {
      setTitles((prev) => ({ ...prev, [id]: title }));
      router.refresh();
    },
    deleted: (id) => {
      setRemoved((prev) => new Set(prev).add(id));
      router.refresh();
    },
    team,
    watched: (id, watch) => {
      setWatching((prev) => ({ ...prev, [id]: watch }));
      router.refresh(); // its picture and files have new addresses
    },
    stars,
    toggleStar: (id) => setStarred(stars.has(id) ? starred.filter((s) => s !== id) : [...starred, id]),
  };
  const all = videos
    .filter((v) => !removed.has(v.id))
    .map((v) => (v.id in movedTo ? { ...v, folderId: movedTo[v.id] } : v))
    // The library shows every video; a folder shows only its own. A video taken out of the
    // folder being shown leaves it right away.
    .filter((v) => scope === null || v.folderId === scope)
    .map((v) => (titles[v.id] ? { ...v, title: titles[v.id] } : v))
    .map((v) => (watching[v.id] ? { ...v, watch: watching[v.id], chosen: false } : v));

  const stats = all[0]?.stats !== false;
  const order = sort === 'watched' && !stats ? 'newest' : sort;
  const shown = sorted(tab === 'starred' ? all.filter((v) => stars.has(v.id)) : all, order);
  // A big library is drawn in steps: more cards appear as the end comes near.
  const [limit, setLimit] = useState(CARDS_AT_ONCE);
  const drawn = shown.slice(0, limit);
  const tabs: [Tab, string, number][] = [
    ['videos', 'All videos', all.length],
    ['starred', 'Starred', all.filter((v) => stars.has(v.id)).length],
  ];

  if (!all.length) return <Actions.Provider value={actions}>{heading && <div className='mb-6'>{heading}</div>}{empty}</Actions.Provider>;

  return (
    <Actions.Provider value={actions}>
      <VideoDownloads>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-x-5 gap-y-3'>
          {heading ?? (
            <div role='tablist' aria-label='Library' className='flex gap-5 pt-1'>
              {tabs.map(([id, name, count]) => (
                <button key={id} type='button' role='tab' aria-selected={tab === id} onClick={() => setTab(id)} className={tabClass(tab === id)}>
                  {name}
                  <span className='tabular ml-1 font-normal text-faint'>{count}</span>
                </button>
              ))}
            </div>
          )}
          <div className='flex items-center gap-2'>
            <LibrarySort value={order} onChange={setSort} stats={stats} />
            <div role='group' aria-label='View' className={segments}>
              {(['grid', 'list'] as const).map((id) => (
                <button key={id} type='button' aria-label={id === 'grid' ? 'Grid' : 'List'} aria-pressed={view === id} onClick={() => setView(id)} className={segment(view === id)}>
                  <Icon name={id === 'grid' ? 'layout-grid' : 'list'} size={15} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {shown.length === 0 ? (
          <Empty icon='star' title='Nothing starred yet'>
            Star a video from its menu and it stays here.
          </Empty>
        ) : view === 'grid' ? (
          <div className={videoGrid}>
            {drawn.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        ) : (
          <VideoTable videos={drawn} />
        )}
        {drawn.length < shown.length && (
          // A new one each time, so it checks again whether the end is still in view.
          <ShowMore key={limit} onMore={() => setLimit(limit + CARDS_AT_ONCE)} />
        )}
      </VideoDownloads>
      {resumed && space && (
        <WatchDialog
          space={space}
          id={resumed.id}
          open={resumed.open}
          start={resumed.start}
          onClose={() => setResumed({ ...resumed, open: false })}
          onSaved={(watch) => actions.watched(resumed.id, watch)}
        />
      )}
    </Actions.Provider>
  );
}

/** The library before the first recording. A file can be dropped anywhere on the page. */
export function NoVideosYet() {
  const { upload } = useActions();
  return (
    <Empty
      drop
      icon='video'
      title='No videos yet'
      action={
        <>
          <RecordButton label='Record a video' />
          <button type='button' onClick={upload} className={btn('secondary')}>
            Choose a file
          </button>
        </>
      }
    >
      Record your first one, or drop a video here.
    </Empty>
  );
}

const CARDS_AT_ONCE = 60;

/** The end of the cards drawn so far: draws more when it comes near, or when pressed. */
function ShowMore({ onMore }: { onMore: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const more = useRef(onMore);
  useEffect(() => {
    const end = ref.current;
    if (!end) return;
    const watcher = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && more.current(),
      { rootMargin: '800px 0px' }
    );
    watcher.observe(end);
    return () => watcher.disconnect();
  }, []);
  return (
    <div className='mt-8 flex justify-center'>
      <button
        ref={ref}
        type='button'
        onClick={onMore}
        className={btn('secondary')}
      >
        Show more
      </button>
    </div>
  );
}

/** The two buttons beside the page title. */

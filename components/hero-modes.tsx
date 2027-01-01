'use client';

import Image from 'next/image';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CustomerQuote } from '@/components/customer-quote';
import { useNear } from '@/components/near-clip';
import { homeStill, homeVideo, type HomeVideo } from '@/lib/home-videos';
import { HeroVideo } from '@/components/hero-video';
import type { Locale } from '@/lib/i18n';
import { type ModeId, landingCopy } from '@/lib/i18n/landing';

// Under the hero: the three ways to use Showthrough. Folder-style tabs over a dark card; each tab
// shows the demo framed on a wallpaper (like a Studio export). Below the hero, `ModeSections` gives
// each mode its own section: the demo in the same dark box, then what it can do under a divider.
// For now every tab plays the same demo video.

const icon = (d: React.ReactNode, size = 'size-4') => (
  <svg
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.8'
    strokeLinecap='round'
    strokeLinejoin='round'
    className={`${size} shrink-0`}
    aria-hidden
  >
    {d}
  </svg>
);

const I = {
  bolt: <path d='M13 3 5 14h6l-1 7 8-11h-6l1-7z' />,
  sparkle: (
    <>
      <path d='M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z' />
      <path d='M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z' />
    </>
  ),
  frame: (
    <>
      <path d='M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2' />
      <circle cx='12' cy='12' r='3' />
    </>
  ),
  record: (
    <>
      <circle cx='12' cy='12' r='8' />
      <circle cx='12' cy='12' r='3' fill='currentColor' />
    </>
  ),
  link: (
    <path d='M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1' />
  ),
  text: <path d='M4 6h16M4 12h10M4 18h7' />,
  chat: (
    <path d='M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z' />
  ),
  scissors: (
    <>
      <circle cx='6' cy='7' r='2.5' />
      <circle cx='6' cy='17' r='2.5' />
      <path d='M8.2 8.3 19 17M8.2 15.7 19 7' />
    </>
  ),
  cloud: (
    <path d='M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z' />
  ),
  zoom: (
    <>
      <circle cx='11' cy='11' r='6.5' />
      <path d='M20 20l-4.2-4.2M11 8.5v5M8.5 11h5' />
    </>
  ),
  cursor: <path d='M5 3l14 7-6 1.8L11 18z' />,
  image: (
    <>
      <rect x='3.5' y='4.5' width='17' height='15' rx='2' />
      <circle cx='9' cy='10' r='1.6' />
      <path d='M20.5 16l-5-5-9 8.5' />
    </>
  ),
  person: (
    <>
      <circle cx='12' cy='9' r='3.4' />
      <path d='M5.5 19c1.1-3 3.6-4.6 6.5-4.6s5.4 1.6 6.5 4.6' />
    </>
  ),
  ratio: (
    <>
      <rect x='3' y='6' width='12' height='12' rx='1.5' />
      <rect x='17' y='4' width='4' height='16' rx='1' />
    </>
  ),
  download: <path d='M12 4v11M7 10l5 5 5-5M5 20h14' />,
  page: (
    <>
      <rect x='6' y='3' width='12' height='18' rx='2' />
      <path d='M12 7v8M9 12l3 3 3-3' />
    </>
  ),
  pen: <path d='M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3' />,
  blur: (
    <>
      <rect x='4' y='4' width='4' height='4' />
      <rect x='12' y='4' width='4' height='4' />
      <rect x='8' y='8' width='4' height='4' />
      <rect x='16' y='8' width='4' height='4' />
      <rect x='4' y='12' width='4' height='4' />
      <rect x='12' y='12' width='4' height='4' />
      <rect x='8' y='16' width='4' height='4' />
      <rect x='16' y='16' width='4' height='4' />
    </>
  ),
  copy: (
    <>
      <rect x='8' y='8' width='12' height='12' rx='2' />
      <path d='M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2' />
    </>
  ),
  bell: <path d='M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0' />,
  eye: (
    <>
      <path d='M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z' />
      <circle cx='12' cy='12' r='3' />
    </>
  ),
  users: (
    <>
      <circle cx='9' cy='8.5' r='3' />
      <path d='M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5' />
      <circle cx='17' cy='9.5' r='2.3' />
      <path d='M16 14.6c2.4-.2 4.2 1.1 4.7 3.9' />
    </>
  ),
  folder: <path d='M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z' />,
  button: (
    <>
      <rect x='3.5' y='7' width='17' height='10' rx='5' />
      <path d='M9 12h6M13 10l2 2-2 2' />
    </>
  ),
  upload: <path d='M12 15V4M7.5 8.5 12 4l4.5 4.5M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3' />,
  captions: (
    <>
      <rect x='3.5' y='5.5' width='17' height='13' rx='2.5' />
      <path d='M7 11.5h3.5M13 11.5h4M7 15h6M15.5 15H17' />
    </>
  ),
  chapters: <path d='M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01' />,
  search: (
    <>
      <circle cx='11' cy='11' r='6.5' />
      <path d='m16 16 4 4' />
    </>
  ),
  lock: (
    <>
      <rect x='5' y='10.5' width='14' height='9.5' rx='2' />
      <path d='M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5' />
    </>
  ),
  crop: <path d='M7 3v14h14M3 7h14v14' />,
  fast: <path d='M4 6.5v11l7-5.5zM12.5 6.5v11l7-5.5z' />,
  ring: (
    <>
      <circle cx='12' cy='12' r='3' />
      <circle cx='12' cy='12' r='8' />
    </>
  ),
  shapes: (
    <>
      <circle cx='8' cy='8' r='4' />
      <rect x='12.5' y='12.5' width='8' height='8' rx='2.5' />
    </>
  ),
  offline: (
    <>
      <rect x='3.5' y='5' width='17' height='11' rx='2' />
      <path d='M2.5 19.5h19' />
    </>
  ),
  globe: (
    <>
      <circle cx='12' cy='12' r='8.5' />
      <path d='M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z' />
    </>
  ),
  grid: (
    <>
      <rect x='4' y='4' width='7' height='7' rx='1.5' />
      <rect x='13' y='4' width='7' height='7' rx='1.5' />
      <rect x='4' y='13' width='7' height='7' rx='1.5' />
      <rect x='13' y='13' width='7' height='7' rx='1.5' />
    </>
  ),
};

type Feature = { icon: React.ReactNode; title: string; body: string };

const MODES: {
  id: string;
  label: string;
  suffix: string;
  icon: React.ReactNode;
  wallpaper: string;
  clip: HomeVideo;
  title: string;
  body: string;
  features: Feature[];
}[] = [
  {
    id: 'instant',
    label: 'Instant',
    suffix: ' mode',
    icon: I.bolt,
    wallpaper: 'alpine-sunrise-with-a-wooden-rowboat',
    clip: 'instant-tab',
    title: 'The standup you can skip.',
    body: 'Record in one click. Stop, and the link is already on your clipboard.',
    features: [
      {
        icon: I.record,
        title: 'One click to record.',
        body: 'Screen, camera, mic and tab audio, straight from Chrome.',
      },
      {
        icon: I.link,
        title: 'Link ready when you stop.',
        body: 'It uploads while you talk and lands on your clipboard.',
      },
      {
        icon: I.chat,
        title: 'Comments and reactions.',
        body: 'Feedback lands on the exact second it is about, and you see the views.',
      },
      {
        icon: I.captions,
        title: 'Captions on every video.',
        body: 'Written while you talk, and shown on the video line by line.',
      },
      {
        icon: I.sparkle,
        title: 'A title and a summary.',
        body: 'AI names the video and sums it up, so people know what’s inside before they press play.',
      },
      {
        icon: I.chapters,
        title: 'Chapters.',
        body: 'Longer videos are split into parts, and viewers jump to the one they need.',
      },
      {
        icon: I.search,
        title: 'A transcript you can search.',
        body: 'Find any word and go straight to the moment it was said.',
      },
      {
        icon: I.scissors,
        title: 'Quick edits.',
        body: 'Trim, cut, mute and blur right in the browser.',
      },
      {
        icon: I.cloud,
        title: 'Stored in your Cloudflare.',
        body: 'Your videos never sit on our servers.',
      },
      {
        icon: I.bell,
        title: 'Live notifications.',
        body: 'Know the moment someone watches, comments or reacts.',
      },
      {
        icon: I.globe,
        title: 'Anyone can watch.',
        body: 'Viewers open the link in any browser or phone, no account.',
      },
      {
        icon: I.users,
        title: 'Your whole team.',
        body: 'One shared library everyone records into, no per-seat pricing.',
      },
      {
        icon: I.lock,
        title: 'Choose who can watch.',
        body: 'Set a password, or let in only your team or only people you add. Comes with Team and Business.',
      },
      {
        icon: I.folder,
        title: 'Folders.',
        body: 'Keep clients and projects apart.',
      },
      {
        icon: I.button,
        title: 'Buttons under videos.',
        body: 'Book a call, open a doc or try your product.',
      },
      {
        icon: I.upload,
        title: 'Upload your own videos.',
        body: 'Add MP4s you already have and share them like recordings.',
      },
      {
        icon: I.person,
        title: 'Your photo instead of the camera.',
        body: 'Camera off? Your face still shows in the corner.',
      },
      {
        icon: I.download,
        title: 'Download as MP4.',
        body: 'Keep a copy of any recording on your computer.',
      },
    ],
  },
  {
    id: 'studio',
    label: 'Studio',
    suffix: ' mode',
    icon: I.sparkle,
    wallpaper: 'neon-sunset-highway-through-the-mountains',
    clip: 'studio-tab',
    title: 'The demo that sells.',
    body: 'Zooms, a smooth cursor and a background, added for you. Polish it, then export.',
    features: [
      {
        icon: I.zoom,
        title: 'Zooms on your clicks.',
        body: 'The picture follows what you do, added for you.',
      },
      {
        icon: I.cursor,
        title: 'Smooth cursor.',
        body: 'Shaky mouse moves come out calm and easy to follow.',
      },
      {
        icon: I.image,
        title: 'Backgrounds.',
        body: 'Gradients, colors, wallpapers or your own image.',
      },
      {
        icon: I.person,
        title: 'Camera layouts.',
        body: 'Corner, large, side by side or full frame, switching mid-video.',
      },
      {
        icon: I.ratio,
        title: 'Aspect ratio.',
        body: 'Wide, vertical, square or portrait for every platform.',
      },
      {
        icon: I.download,
        title: 'Export or share.',
        body: 'Download an MP4 or save it to your Cloudflare as a link.',
      },
      {
        icon: I.text,
        title: 'Text on the video.',
        body: 'Titles, captions and callouts, placed where you want them.',
      },
      {
        icon: I.blur,
        title: 'Blur private details.',
        body: 'Blur or pixelate emails, names and keys, for as long as they show.',
      },
      {
        icon: I.scissors,
        title: 'Trim and cut.',
        body: 'Drop the start, the end and the mistakes in between.',
      },
      {
        icon: I.fast,
        title: 'Speed up the slow parts.',
        body: 'Play any part at 2× up to 16×, like waiting for a page to load.',
      },
      {
        icon: I.crop,
        title: 'Crop.',
        body: 'Keep only the part of the screen that matters.',
      },
      {
        icon: I.ring,
        title: 'Click rings.',
        body: 'Every click shows, so viewers never lose the cursor.',
      },
      {
        icon: I.shapes,
        title: 'Camera shapes.',
        body: 'Circle, rounded or square, with a border and shadow.',
      },
      {
        icon: I.offline,
        title: 'Works without Cloudflare.',
        body: 'Recordings stay in your browser until you export them.',
      },
    ],
  },
  {
    id: 'screenshot',
    label: 'Screenshot',
    suffix: '',
    icon: I.frame,
    wallpaper: 'golden-hour-lavender-valley-cottage',
    clip: 'screenshot-tab',
    title: "The Slack essay you don't have to write.",
    body: 'Grab any part of the page, mark it up and share a link.',
    features: [
      {
        icon: I.page,
        title: 'Any area or the full page.',
        body: 'Drag over a part, or capture the whole page top to bottom.',
      },
      {
        icon: I.pen,
        title: 'Mark it up.',
        body: 'Arrows, boxes, pen, highlight and text.',
      },
      {
        icon: I.blur,
        title: 'Blur private details.',
        body: 'Hide emails, names and numbers before you share.',
      },
      {
        icon: I.copy,
        title: 'Copy in one key.',
        body: 'Press ⌘C and paste it anywhere.',
      },
      {
        icon: I.link,
        title: 'Share a link.',
        body: 'Saved to your Cloudflare, opens in any browser.',
      },
      {
        icon: I.grid,
        title: 'Next to your videos.',
        body: 'Every screenshot sits in your library with your recordings.',
      },
    ],
  },
];

// The card and the chosen tab share this color, so the tab reads as part of the card.
const CARD = '#161618';

export function HeroModes({ locale = 'en' }: { locale?: Locale }) {
  const t = landingCopy(locale);
  return (
    <ClipTabs
      name='Modes'
      items={MODES.map((m) => ({
        id: m.id,
        label: m.label,
        suffix: t.modes[m.id as ModeId].suffix,
        icon: m.icon,
        clip: m.clip,
      }))}
    />
  );
}

// What each mode does, step by step, as tabs in its section below the hero. Every clip is the
// Instant one for now, until each step has its own.
const STAND_IN: HomeVideo = 'instant-tab';
const square = <rect x='7' y='7' width='10' height='10' rx='2' />;
const camOff = (
  <>
    <path d='M14.5 9.5V8a1.5 1.5 0 0 0-1.5-1.5H8M4.6 6.8A1.5 1.5 0 0 0 3.5 8.2v7.3A1.5 1.5 0 0 0 5 17h8a1.5 1.5 0 0 0 1.5-1.5v-1.8l5 3V7.3l-5 3' />
    <path d='m3 3 18 18' />
  </>
);
const STEPS: Record<string, ClipTab[]> = {
  instant: [
    { id: 'record', label: 'Record', icon: I.record, clip: STAND_IN },
    { id: 'stop', label: 'Stop', icon: square, clip: STAND_IN },
    { id: 'share', label: 'Paste & share', icon: I.link, clip: STAND_IN },
  ],
  studio: [
    { id: 'zoom', label: 'Auto zoom', icon: I.zoom, clip: STAND_IN },
    { id: 'cursor', label: 'Smooth cursor', icon: I.cursor, clip: STAND_IN },
    { id: 'background', label: 'Backgrounds', icon: I.image, clip: STAND_IN },
    { id: 'camera', label: 'Camera', icon: I.person, clip: STAND_IN },
    { id: 'text', label: 'Text & blur', icon: I.text, clip: STAND_IN },
  ],
};

// A mode section that shows one clip, playing on a loop, instead of its steps (for now).
const SECTION_CLIPS: Record<string, HomeVideo> = {};

// A mode section that shows one video split into chapters, with the timeline under it. `start` is
// in seconds; each chapter runs until the next one starts (the last, to the end of the video).
// `length` is the whole video's, so the timeline is right before the video has loaded.
type Chapter = { id: string; label: string; icon: React.ReactNode; start: number };
const SECTION_CHAPTERS: Record<string, { clip: HomeVideo; length: number; chapters: Chapter[] }> = {
  instant: {
    clip: 'instant-section',
    length: 37,
    chapters: [
      { id: 'record', label: 'Record', icon: I.record, start: 0 },
      { id: 'stop', label: 'Stop & copy', icon: square, start: 11 },
      { id: 'share', label: 'Paste & share', icon: I.link, start: 23 },
    ],
  },
  studio: {
    clip: 'studio-section',
    length: 43.4,
    chapters: [
      { id: 'background', label: 'Background', icon: I.image, start: 0 },
      { id: 'zoom', label: 'Auto zoom', icon: I.zoom, start: 8 },
      { id: 'text', label: 'Add text', icon: I.text, start: 13 },
      { id: 'cursor', label: 'Smooth cursor', icon: I.cursor, start: 16 },
      { id: 'camera', label: 'Camera switch', icon: I.person, start: 22 },
      { id: 'blur', label: 'Blur', icon: I.blur, start: 31 },
      { id: 'nocam', label: 'No camera', icon: camOff, start: 36 },
    ],
  },
};

type ClipTab = {
  id: string;
  label: string;
  suffix?: string;
  icon: React.ReactNode;
  clip: HomeVideo;
};

/**
 * Folder-style tabs over a dark box that plays each tab's clip. The chosen tab's shape slides to
 * it, with a line under its name that fills as the clip plays. Like stories, each clip plays once
 * and the next tab starts; once someone picks a tab themselves, that clip just loops.
 */
function ClipTabs({ name, items }: { name: string; items: ClipTab[] }) {
  const [id, setId] = useState(items[0].id);
  // Bumped on every tab press, so the tab's clip starts again from the beginning.
  const [play, setPlay] = useState(0);
  const item = items.find((m) => m.id === id) ?? items[0];
  const [auto, setAuto] = useState(true);
  // The first clip gets the whole connection; the other tabs' clips load once it can play through.
  const [rest, setRest] = useState(false);
  // The line fills as the clip plays (written straight to it, not through React).
  const fillRef = useRef<HTMLSpanElement>(null);
  const onProgress = (p: number) => {
    if (fillRef.current) fillRef.current.style.transform = `scaleX(${p})`;
  };
  const next = () => {
    const i = items.findIndex((m) => m.id === id);
    setId(items[(i + 1) % items.length].id);
    setPlay((n) => n + 1);
  };
  const listRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  // Where the sliding tab sits. `ready` turns the animation on after the first placement.
  const [pill, setPill] = useState<{
    left: number;
    width: number;
    ready: boolean;
  } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = tabRefs.current[id];
      if (!el) return;
      setPill((p) => ({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: p !== null,
      }));
      // Phones: when the tabs don't all fit, keep the chosen one in the middle of the row.
      const list = listRef.current;
      if (list && list.scrollWidth > list.clientWidth)
        list.scrollTo({
          left: el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2,
          behavior: 'smooth',
        });
    };
    place();
    const sizes = new ResizeObserver(place);
    if (listRef.current) sizes.observe(listRef.current);
    return () => sizes.disconnect();
  }, [id]);
  const panel = `${name.toLowerCase()}-panel`;
  return (
    <div
      className='mx-auto max-w-6xl'
      style={{ '--card': CARD } as React.CSSProperties}
    >
      <div
        ref={listRef}
        role='tablist'
        aria-label={name}
        className='relative mx-auto flex w-fit max-w-full gap-1 overflow-x-auto px-4 [scrollbar-width:none]'
      >
        {/* The chosen tab's shape slides from tab to tab; its feet curve into the card. */}
        {pill && (
          <span
            aria-hidden
            className={`absolute bottom-0 h-12 rounded-t-[16px] bg-[var(--card)] ${
              pill.ready
                ? 'transition-[left,width] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none'
                : ''
            }`}
            style={{ left: pill.left, width: pill.width }}
          >
            {/* Under the chosen tab's name, travelling with it: how much of its clip has played. */}
            <span className='absolute inset-x-3.5 bottom-2 h-[3px] overflow-hidden rounded-full bg-white/15 sm:inset-x-6'>
              <span
                ref={fillRef}
                className='block h-full origin-left rounded-full bg-white'
                style={{ transform: 'scaleX(0)' }}
              />
            </span>
            {/* Phones: no curved feet (the tab row scrolls there, and they looked broken). */}
            <span
              className='absolute -left-4 bottom-0 hidden size-4 sm:block'
              style={{
                background:
                  'radial-gradient(circle at 0 0, transparent 15.5px, var(--card) 16px)',
              }}
            />
            <span
              className='absolute -right-4 bottom-0 hidden size-4 sm:block'
              style={{
                background:
                  'radial-gradient(circle at 100% 0, transparent 15.5px, var(--card) 16px)',
              }}
            />
          </span>
        )}
        {items.map((m) => {
          const on = m.id === id;
          return (
            <button
              key={m.id}
              ref={(el) => {
                tabRefs.current[m.id] = el;
              }}
              type='button'
              role='tab'
              aria-selected={on}
              aria-controls={panel}
              onClick={() => {
                setAuto(false);
                setId(m.id);
                setPlay((n) => n + 1);
              }}
              className={`relative inline-flex h-12 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-t-[16px] px-3.5 pb-1 text-[14px] font-semibold transition-colors duration-300 sm:px-6 ${
                on ? 'text-white' : 'text-muted hover:text-text'
              } ${on && !pill ? 'bg-[var(--card)]' : ''}`}
            >
              {icon(m.icon)}
              {m.label}
              {m.suffix && <span className='hidden sm:inline'>{m.suffix}</span>}
            </button>
          );
        })}
      </div>

      <div
        role='tabpanel'
        id={panel}
        className='rounded-[24px] bg-[var(--card)] p-3 sm:rounded-[32px] sm:p-8 lg:p-10'
      >
        {/* The clips are stacked; switching tabs fades one in. Each shows its still until it plays. */}
        <div className='grid'>
          {[...new Set(items.map((m) => m.clip))].map((clip) => {
            const on = clip === item.clip;
            return (
              <div
                key={clip}
                className={`[grid-area:1/1] transition-opacity duration-300 motion-reduce:transition-none ${
                  on ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                <ModeClip
                  clip={clip}
                  load={on || rest}
                  onReady={() => setRest(true)}
                  active={on}
                  play={play}
                  loop={!auto}
                  onProgress={on ? onProgress : undefined}
                  onEnded={on ? next : undefined}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type Mode = (typeof MODES)[number];

/** The demo, framed on a wallpaper like a Studio export. */
function FramedDemo({ mode, locale }: { mode: Mode; locale: Locale }) {
  return (
    <div className='relative overflow-hidden rounded-[16px] p-[4%] sm:rounded-[22px]'>
      <Image
        key={mode.wallpaper}
        src={`/studio/wallpapers/${mode.wallpaper}.jpg`}
        alt=''
        fill
        sizes='(min-width: 1152px) 1072px, 100vw'
        className='object-cover'
      />
      <div className='relative'>
        <HeroVideo key={mode.id} locale={locale} />
      </div>
    </div>
  );
}

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/**
 * One video, split into chapters on a timeline under it, like a video editor's: each chapter is as
 * wide as it is long, a playhead runs across, and the video plays round and round. Pressing a
 * chapter jumps there.
 */
function ChapterTimeline({ name, clip, length, chapters }: { name: string; clip: HomeVideo; length: number; chapters: Chapter[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const segRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const headRef = useRef<HTMLSpanElement>(null);
  const nowRef = useRef<HTMLSpanElement>(null);
  const near = useNear(videoRef);
  const [duration, setDuration] = useState(length);
  const [at, setAt] = useState(0);
  const starts = chapters.map((c) => c.start);
  const ends = chapters.map((_, k) => (k + 1 < chapters.length ? chapters[k + 1].start : duration || chapters[k].start + 1));
  const lengths = chapters.map((c, k) => Math.max(0.1, ends[k] - c.start));

  // The playhead, the clock and the current chapter follow the video every frame.
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video && video.duration > 0) {
        const t = video.currentTime;
        let k = 0;
        while (k + 1 < starts.length && t >= starts[k + 1]) k++;
        const seg = segRefs.current[k];
        const p = Math.min(1, Math.max(0, (t - starts[k]) / lengths[k]));
        if (seg && headRef.current) headRef.current.style.transform = `translateX(${seg.offsetLeft + p * seg.offsetWidth}px)`;
        if (nowRef.current) nowRef.current.textContent = clock(t);
        setAt((a) => (a === k ? a : k));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });

  // Off screen: paused; back on screen: playing again.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !near) return;
    if (video.duration > 0) setDuration(video.duration);
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    seen.observe(video);
    return () => seen.disconnect();
  }, [near]);

  const go = (k: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = chapters[k].start;
    video.play().catch(() => {});
    setAt(k);
  };

  return (
    <div className='mx-auto max-w-6xl'>
      <div className='overflow-hidden rounded-[16px] sm:rounded-[22px]'>
        <video
          ref={videoRef}
          src={near ? homeVideo(clip) : undefined}
          poster={homeStill(clip)}
          muted
          loop
          playsInline
          preload='auto'
          disablePictureInPicture
          aria-hidden
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || length)}
          className='pointer-events-none block aspect-video h-auto w-full'
        />
      </div>

      <div className='mt-5 flex items-end justify-between gap-4 px-0.5 text-text sm:mt-7'>
        <p className='text-[17px] font-semibold sm:text-[20px]'>{chapters[at].label}</p>
        <p className='shrink-0 text-[13px] tabular-nums'>
          <span ref={nowRef}>0:00</span>
          <span className='text-muted'> / {clock(duration)}</span>
        </p>
      </div>

      <div className='relative mt-3'>
        <div role='group' aria-label={name} className='grid gap-1.5' style={{ gridTemplateColumns: lengths.map((l) => `${l}fr`).join(' ') }}>
          {chapters.map((c, k) => {
            const on = k === at;
            return (
              <button
                key={c.id}
                ref={(el) => {
                  segRefs.current[k] = el;
                }}
                type='button'
                aria-pressed={on}
                aria-label={c.label}
                onClick={() => go(k)}
                className={`flex h-14 min-w-0 flex-col justify-between rounded-[12px] border px-2.5 py-2 text-left transition-colors duration-300 sm:h-[72px] sm:px-3.5 sm:py-3 ${
                  on ? 'border-[#F35733]/45 bg-[#F35733]/10 text-[#D9451F] dark:bg-[#F35733]/15 dark:text-[#FF8A68]' : 'border-line bg-sunken/60 text-muted hover:text-text'
                }`}
              >
                {icon(c.icon)}
                <span className={`truncate text-[13px] font-semibold ${chapters.length > 3 ? 'hidden sm:block' : ''}`}>{c.label}</span>
              </button>
            );
          })}
        </div>
        {/* The playhead. */}
        <span ref={headRef} aria-hidden className='pointer-events-none absolute -top-1.5 -bottom-0.5 left-0 w-0.5 -translate-x-px rounded-full bg-text'>
          <span className='absolute -top-1 -left-1 size-2.5 rounded-full bg-text' />
        </span>
      </div>
    </div>
  );
}

/**
 * A mode's steps as a timeline under its clip, like a video editor's: each step is as wide as its
 * clip is long, a playhead runs across, and the steps play one after another, round and round.
 * Pressing a step jumps there.
 */
function StepTimeline({ name, items }: { name: string; items: ClipTab[] }) {
  const [at, setAt] = useState(0);
  // Bumped on every jump, so the step's clip starts from the beginning.
  const [play, setPlay] = useState(0);
  const [lengths, setLengths] = useState<number[]>(() => items.map(() => 0));
  const segRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const headRef = useRef<HTMLSpanElement>(null);
  const nowRef = useRef<HTMLSpanElement>(null);
  const total = lengths.reduce((a, b) => a + b, 0);
  const go = (k: number) => {
    setAt(k);
    setPlay((n) => n + 1);
  };
  // The playhead and the clock follow the clip every frame (written straight to them, not through React).
  const onProgress = (p: number) => {
    const seg = segRefs.current[at];
    if (seg && headRef.current) headRef.current.style.transform = `translateX(${seg.offsetLeft + p * seg.offsetWidth}px)`;
    if (nowRef.current) nowRef.current.textContent = clock(lengths.slice(0, at).reduce((a, b) => a + b, 0) + p * lengths[at]);
  };
  return (
    <div className='mx-auto max-w-6xl'>
      <div>
        {/* Every clip is loaded up front and stacked; moving on fades the next one in, so nothing waits on the network. */}
        <div className='grid'>
          {items.map((m, k) => {
            const on = k === at;
            return (
              <div
                key={m.id}
                className={`[grid-area:1/1] transition-opacity duration-300 motion-reduce:transition-none ${on ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
              >
                <ModeClip
                  clip={m.clip}
                  active={on}
                  play={play}
                  loop={false}
                  onProgress={on ? onProgress : undefined}
                  onEnded={on ? () => go((k + 1) % items.length) : undefined}
                  onDuration={(d) => setLengths((l) => (l[k] === d ? l : l.map((v, j) => (j === k ? d : v))))}
                />
              </div>
            );
          })}
        </div>

        <div className='mt-5 flex items-end justify-between gap-4 px-0.5 text-text sm:mt-7'>
          <p className='text-[17px] font-semibold sm:text-[20px]'>{items[at].label}</p>
          <p className='shrink-0 text-[13px] tabular-nums'>
            <span ref={nowRef}>0:00</span>
            <span className='text-muted'> / {clock(total)}</span>
          </p>
        </div>

        <div className='relative mt-3'>
          <div role='group' aria-label={name} className='grid gap-1.5' style={{ gridTemplateColumns: lengths.map((l) => `${l || 1}fr`).join(' ') }}>
            {items.map((m, k) => {
              const on = k === at;
              return (
                <button
                  key={m.id}
                  ref={(el) => {
                    segRefs.current[k] = el;
                  }}
                  type='button'
                  aria-pressed={on}
                  aria-label={m.label}
                  onClick={() => go(k)}
                  className={`flex h-14 min-w-0 flex-col justify-between rounded-[12px] border px-2.5 py-2 text-left transition-colors duration-300 sm:h-[72px] sm:px-3.5 sm:py-3 ${
                    on ? 'border-[#F35733]/45 bg-[#F35733]/10 text-[#D9451F] dark:bg-[#F35733]/15 dark:text-[#FF8A68]' : 'border-line bg-sunken/60 text-muted hover:text-text'
                  }`}
                >
                  {icon(m.icon)}
                  <span className={`truncate text-[13px] font-semibold ${items.length > 3 ? 'hidden sm:block' : ''}`}>{m.label}</span>
                </button>
              );
            })}
          </div>
          {/* The playhead. */}
          <span ref={headRef} aria-hidden className='pointer-events-none absolute -top-1.5 -bottom-0.5 left-0 w-0.5 -translate-x-px rounded-full bg-text'>
            <span className='absolute -top-1 -left-1 size-2.5 rounded-full bg-text' />
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * A mode's clip: plays by itself, silent, no controls; starts over on each tab press. Reports how
 * far it has played (for the tab's fill), and ends (to move to the next tab) unless it loops.
 */
function ModeClip({
  clip,
  load,
  onReady,
  active = true,
  play,
  loop,
  onProgress,
  onEnded,
  onDuration,
}: {
  clip: HomeVideo;
  /** Whether to fetch the video yet; until then only its still shows. Left out: once it's near the screen. */
  load?: boolean;
  /** Enough of the clip is here to play it through. */
  onReady?: () => void;
  active?: boolean;
  play: number;
  loop: boolean;
  onProgress?: (p: number) => void;
  onEnded?: () => void;
  /** The clip's length, once known (for sizing its step on a timeline). */
  onDuration?: (seconds: number) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const near = useNear(ref);
  const fetching = load ?? near;
  const told = useRef(onDuration);
  useEffect(() => {
    told.current = onDuration;
  });
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });
  // Its length (and that it's ready) may be known before React is listening, so check once on mount too.
  useEffect(() => {
    const video = ref.current;
    if (video && video.readyState >= 1 && video.duration > 0) told.current?.(video.duration);
    if (video && video.readyState >= 4) ready.current?.();
  }, []);
  const report = useRef(onProgress);
  const ended = useRef(onEnded);
  const live = useRef(active);
  useEffect(() => {
    report.current = onProgress;
    ended.current = onEnded;
    live.current = active;
  });
  // The chosen clip starts from the beginning on each tab press; the others wait, paused.
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!active) {
      video.pause();
      return;
    }
    video.currentTime = 0;
    report.current?.(0);
    video.play().catch(() => {});
  }, [play, active]);
  // Off screen: paused (and not moving on to the next tab); back on screen: playing again.
  useEffect(() => {
    const video = ref.current;
    if (!video || !fetching) return;
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && live.current) video.play().catch(() => {});
      else video.pause();
    });
    seen.observe(video);
    return () => seen.disconnect();
  }, [fetching]);
  // The fill follows the clip every frame, so it moves smoothly.
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const video = ref.current;
      if (live.current && video && video.duration > 0)
        report.current?.(Math.min(1, video.currentTime / video.duration));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className='overflow-hidden rounded-[16px] sm:rounded-[22px]'>
      <video
        ref={ref}
        src={fetching ? homeVideo(clip) : undefined}
        poster={homeStill(clip)}
        muted
        loop={loop}
        playsInline
        preload='auto'
        disablePictureInPicture
        aria-hidden
        onCanPlayThrough={() => ready.current?.()}
        onEnded={() => ended.current?.()}
        onLoadedMetadata={(e) => {
          if (e.currentTarget.duration > 0) told.current?.(e.currentTarget.duration);
        }}
        className='pointer-events-none block aspect-video h-auto w-full'
      />
    </div>
  );
}

// The customer review that follows a mode's section.
const SECTION_QUOTES: Record<string, 'tracy' | 'arion'> = { instant: 'tracy', studio: 'arion' };

/** One section per mode: heading, the demo in the dark box, then what it can do. */
export function ModeSections({ locale = 'en' }: { locale?: Locale }) {
  const t = landingCopy(locale);
  return (
    <>
      {MODES.map((base) => {
        // The words in this language, with the icons and clips from MODES.
        const tm = t.modes[base.id as ModeId];
        const m = { ...base, title: tm.title, body: tm.body, features: base.features.map((f, i) => ({ ...f, title: tm.features[i]?.[0] ?? f.title, body: tm.features[i]?.[1] ?? f.body })) };
        const chapters = SECTION_CHAPTERS[m.id];
        const quote = SECTION_QUOTES[m.id];
        return (
        <Fragment key={m.id}>
        <section
          id={`${m.id}-mode`}
          className='mx-auto max-w-6xl scroll-mt-20 px-4 pt-24 sm:px-8 sm:pt-32'
        >
          <div className='mx-auto max-w-3xl text-center'>
            <p className='inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-text shadow-[0_1px_2px_rgb(0_0_0/0.04)]'>
              {icon(m.icon, 'size-3.5')}
              {tm.tag}
            </p>
            <h2
              className='mt-5 text-balance text-[40px] leading-[1.04] sm:text-[56px]'
              style={{ letterSpacing: '-0.025em' }}
            >
              {m.title}
            </h2>
            <p className='mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted'>
              {m.body}
            </p>
          </div>

          {chapters ? (
            <div className='mt-12 sm:mt-14'>
              <ChapterTimeline
                name={tm.tag}
                clip={chapters.clip}
                length={chapters.length}
                chapters={chapters.chapters.map((c) => ({ ...c, label: t.chapters[c.id] ?? c.label }))}
              />
            </div>
          ) : SECTION_CLIPS[m.id] ? (
            <div className='mx-auto mt-12 max-w-6xl sm:mt-14'>
              <ModeClip clip={SECTION_CLIPS[m.id]} play={0} loop />
            </div>
          ) : STEPS[m.id] ? (
            <div className='mt-12 sm:mt-14'>
              <StepTimeline name={`${m.label} steps`} items={STEPS[m.id]} />
            </div>
          ) : m.clip ? (
            <div className='mx-auto mt-12 max-w-6xl sm:mt-14'>
              <ModeClip clip={m.clip} play={0} loop />
            </div>
          ) : (
            <div
              className='mt-12 rounded-[24px] bg-[var(--card)] p-3 sm:mt-14 sm:rounded-[32px] sm:p-8 lg:p-10'
              style={{ '--card': CARD } as React.CSSProperties}
            >
              <FramedDemo mode={m} locale={locale} />
            </div>
          )}

          {
            <>
              <hr className='mt-12 border-line sm:mt-14' />
              <ul className='grid gap-x-10 gap-y-9 pt-12 sm:grid-cols-2 sm:pt-14 lg:grid-cols-3'>
                {m.features.map((f) => (
                  <li key={f.title}>
                    <span className='grid size-9 place-items-center rounded-[10px] bg-sunken text-text ring-1 ring-inset ring-line'>
                      {icon(f.icon)}
                    </span>
                    <p className='mt-4 text-[15px] leading-relaxed text-muted'>
                      <span className='font-semibold text-text'>{f.title}</span>{' '}
                      {f.body}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          }
        </section>
        {quote && <CustomerQuote who={quote} locale={locale} className='pt-24 sm:pt-32' />}
        </Fragment>
        );
      })}
    </>
  );
}

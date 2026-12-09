'use client';

import { useState } from 'react';
import { HeroVideo } from '@/components/hero-video';
import type { Locale } from '@/lib/i18n';

// Under the hero: the three ways to use Showthrough as tabs over the demo. Each tab will get its
// own clip; for now all three show the same demo video.

const icon = (d: React.ReactNode) => (
  <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' className='size-4 shrink-0' aria-hidden>
    {d}
  </svg>
);

// "mode" is left off on phones so the three fit on one line.
const MODES = [
  { id: 'instant', label: 'Instant', suffix: ' mode', icon: icon(<path d='M13 3 5 14h6l-1 7 8-11h-6l1-7z' />) },
  {
    id: 'studio',
    label: 'Studio',
    suffix: ' mode',
    icon: icon(
      <>
        <path d='M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z' />
        <path d='M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z' />
      </>,
    ),
  },
  {
    id: 'screenshot',
    label: 'Screenshot',
    suffix: '',
    icon: icon(
      <>
        <path d='M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2' />
        <circle cx='12' cy='12' r='3' />
      </>,
    ),
  },
] as const;

type Mode = (typeof MODES)[number]['id'];

export function HeroModes({ locale = 'en' }: { locale?: Locale }) {
  const [mode, setMode] = useState<Mode>('instant');
  return (
    <div>
      <div role='tablist' aria-label='Modes' className='mx-auto mb-6 flex w-fit gap-0.5 rounded-full border border-line bg-sunken p-1'>
        {MODES.map((m) => (
          <button
            key={m.id}
            type='button'
            role='tab'
            id={`mode-tab-${m.id}`}
            aria-selected={mode === m.id}
            aria-controls='mode-panel'
            onClick={() => setMode(m.id)}
            // The chosen tab is only lifted a little: the black button stays the page's main action.
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium transition-colors sm:px-3.5 ${
              mode === m.id ? 'bg-surface text-text shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-line' : 'text-muted hover:text-text'
            }`}
          >
            {m.icon}
            {m.label}
            {m.suffix && <span className='hidden sm:inline'>{m.suffix}</span>}
          </button>
        ))}
      </div>
      <div role='tabpanel' id='mode-panel' aria-labelledby={`mode-tab-${mode}`}>
        <HeroVideo key={mode} locale={locale} />
      </div>
    </div>
  );
}

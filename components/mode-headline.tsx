'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// The home page headline, e.g. "Instant mode for the / standup you can skip." Every 2 seconds
// the mode slides up and out while the next rises in (its slot glides to the new width, so
// "for the" moves smoothly), and at the same moment the second line blurs out word by word as
// the next one blurs in.

const HOLD_MS = 2000;
const SWAP_MS = 750;

type Props = {
  h1: string;
  joiner: string;
  modes: { mode: string; job: string }[];
};

// useLayoutEffect warns on the server; this runs it only in the browser.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Words for languages with spaces; characters for those without (Japanese). */
const pieces = (text: string) => (/\s/.test(text) ? text.split(/(\s+)/) : Array.from(text));

function Job({ text, out }: { text: string; out?: boolean }) {
  let n = 0;
  return (
    <span className={out ? 'job job-out' : 'job'}>
      {pieces(text).map((piece, i) =>
        /^\s+$/.test(piece) ? (
          piece
        ) : (
          <span key={i} className='job-piece' style={{ animationDelay: `${out ? n++ * 25 : 140 + n++ * 45}ms` }}>
            {piece}
          </span>
        ),
      )}
    </span>
  );
}

export function ModeHeadline({ h1, joiner, modes }: Props) {
  // The mode shown and the one leaving, changed together so the very first frame of a swap
  // already has both (setting them apart showed the new mode for a frame before it animated).
  const [{ index, prev }, setSwap] = useState<{ index: number; prev: number | null }>({ index: 0, prev: null });
  const [widths, setWidths] = useState<number[] | null>(null);
  const measure = useRef<HTMLSpanElement>(null);

  // Measure every mode once (and on resize) so the slot can glide to the right width.
  useIsoLayoutEffect(() => {
    const read = () => {
      const spans = measure.current?.children;
      if (spans) setWidths(Array.from(spans, (s) => s.getBoundingClientRect().width));
    };
    read();
    document.fonts?.ready.then(read);
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setSwap((s) => ({ index: (s.index + 1) % modes.length, prev: s.index })), HOLD_MS + SWAP_MS);
    return () => window.clearInterval(timer);
  }, [modes.length]);

  // Keep the outgoing pair only for the length of its exit.
  useEffect(() => {
    if (prev === null) return;
    const timer = window.setTimeout(() => setSwap((s) => ({ ...s, prev: null })), SWAP_MS + 100);
    return () => window.clearTimeout(timer);
  }, [prev, index]);

  const swapping = prev !== null;

  return (
    <>
      {/* What search engines and screen readers get: the whole idea, once. */}
      <h1 className='sr-only'>{h1}</h1>

      <div aria-hidden className='mode-headline mt-7 flex flex-col items-center font-display font-medium'>
        <p className='relative whitespace-nowrap'>
          <span className='mode-slot' style={{ width: widths ? widths[index] : undefined }}>
            {swapping && (
              <span key={`out-${prev}-${index}`} className='mode-out'>
                {modes[prev].mode}
              </span>
            )}
            <span key={`in-${index}`} className={swapping ? 'mode-in' : undefined}>
              {modes[index].mode}
            </span>
          </span>
          {joiner}
          {/* Hidden copies, only for measuring each mode's width. */}
          <span ref={measure} className='pointer-events-none invisible absolute left-0 top-0'>
            {modes.map((m) => (
              <span key={m.mode} className='inline-block whitespace-nowrap'>
                {m.mode}
              </span>
            ))}
          </span>
        </p>
        <p className='job-line'>
          {swapping && <Job key={`out-${prev}-${index}`} text={modes[prev].job} out />}
          <Job key={`in-${index}`} text={modes[index].job} />
        </p>
      </div>
    </>
  );
}

// Captions as they show on the video: one short line at a time. The stored ones can be a whole
// sentence long, so they're cut here where it reads best, each part getting its share of the time.

export type CaptionLine = { start: number; end: number; text: string };

const LONGEST = 46; // letters on one line
const LONGEST_DENSE = 22; // Japanese and Chinese: wider, and no spaces between words
const DENSE = /[\u3040-\u30ff\u3400-\u9fff]/;
const HOLD = 0.6; // a line stays this long after its last word, unless the next one starts

/** Cuts a caption into parts that fit on one line: about equally long, after a comma or a full stop if one is near. */
export function cutText(text: string) {
  const spaced = /\s/.test(text);
  if (!spaced && !DENSE.test(text)) return [text]; // one long word, or an address
  const longest = spaced ? LONGEST : LONGEST_DENSE;
  const count = Math.ceil(text.length / longest);
  if (count < 2) return [text];
  // Where it may be cut: at the spaces, or anywhere.
  const places = spaced ? [...text.matchAll(/\s/g)].map((m) => m.index) : [...text].reduce<number[]>((all, c) => [...all, all.at(-1)! + c.length], [0]).slice(1, -1);
  const parts: string[] = [];
  let from = 0;
  for (let i = 1; i < count; i++) {
    const ideal = from + (text.length - from) / (count - i + 1);
    const cost = (at: number) => Math.abs(at - ideal) - (/[.,!?;:\u3001\u3002\uff01\uff1f]/.test(text[at - 1]) ? longest / 3 : 0) + (at - from > longest ? longest : 0);
    const open = places.filter((at) => at > from && at < text.length);
    if (!open.length) break;
    const at = open.reduce((best, p) => (cost(p) < cost(best) ? p : best));
    parts.push(text.slice(from, at).trim());
    from = at;
  }
  parts.push(text.slice(from).trim());
  return parts.filter(Boolean);
}

export function captionLines(cues: CaptionLine[]): CaptionLine[] {
  const lines = cues.flatMap(({ start, end, text }) => {
    const parts = cutText(text.replace(/\s+/g, " ").trim());
    const letters = parts.reduce((sum, p) => sum + p.length, 0) || 1;
    let at = start;
    return parts.filter(Boolean).map((part) => {
      const line = { start: at, end: at + ((end - start) * part.length) / letters, text: part };
      at = line.end;
      return line;
    });
  });
  return lines.map((line, i) => ({ ...line, end: Math.min(line.end + HOLD, Math.max(line.end, lines[i + 1]?.start ?? Infinity)) }));
}

/** The line showing at a moment. */
export const lineAt = (lines: CaptionLine[], sec: number) => {
  const line = lines.findLast((l) => l.start <= sec);
  return line && sec < line.end ? line.text : "";
};

/**
 * The part of a video that previews show (the moving start of the share page, and the GIF for
 * emails). The first seconds are often just the sender's screen before anything
 * happens, so longer videos start further in.
 */
export function previewPart(duration: number): { start: number; end: number } {
  if (duration > 20) return { start: 10, end: 20 };
  if (duration >= 10) return { start: 5, end: 10 };
  return { start: 0, end: Math.min(5, duration) };
}

/** The GIF's file name. A video replaced in the editor has a new tag, so it gets a new GIF. */
export const previewGifName = (tag: string | null) => (tag ? `email-${tag}.gif` : "email.gif");

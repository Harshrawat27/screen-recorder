// Captions, title, summary and chapters of a video, as the share page gets them. They're written by
// the sender's own Worker (version 11, worker/video-worker.mjs) and kept next to the video as ai.json.

export const AI_VERSION = 11;

export type VideoAi = {
  /** "wanted": edited since; whoever may write them does so when they open the video. */
  status: "none" | "wanted" | "working" | "done" | "failed" | "quota";
  /** While working: "captions" (the last words are on their way), then "summary". */
  stage: string | null;
  title: string | null;
  summary: string | null;
  chapters: { at: number; title: string }[];
  captions: string | null;
  transcript: string | null;
  language: string | null;
  /** Nobody spoke. */
  empty: boolean;
  /** The summary is missing and worth another try. */
  again: boolean;
  /** How long ago it last changed, in milliseconds. */
  idle: number;
};

export type Line = { start: number; end: number; text: string };

/**
 * For whoever may change the video. "on": captions are written. "update" and "plan": what's
 * missing. "none": switched off in Settings, or not for this person: nothing about them shows.
 */
export type AiMode = "on" | "update" | "plan" | "none";

/** No change for this long while it's being written: whoever was writing it is gone. */
export const STUCK_MS = 45_000;

// The titles videos start with: the extension's in its four languages, the Mac app's, Studio's and
// uploads'. Only these are replaced by a written one.
const AUTO = /^(Recording|Aufnahme|Enregistrement), .*\d|^録画 .*\d|^(Studio recording|Uploaded video|Screen recording)$/;
export const isAutoTitle = (title: string | null | undefined) => !title || AUTO.test(title);

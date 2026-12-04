// Screenshots from the extension are stored like recordings (videos/<id>/ in the owner's bucket),
// as shot.png with thumb.jpg and thumb-small.jpg. Their meta.json, and the Worker's database row,
// say `thumbnail: "shot.png"`: that is how a screenshot is told apart from a video.

export const SHOT_FILE = "shot.png";

export const isScreenshot = (item: { thumbnail?: string | null; kind?: string | null } | null | undefined) =>
  Boolean(item && (item.kind === "screenshot" || item.thumbnail === SHOT_FILE));

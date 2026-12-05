// Which files make up a video. Recordings use fixed names (master.m3u8, thumb.jpg,
// thumb-small.jpg). A video replaced in the editor gets new names with a tag
// (master-<tag>.m3u8, thumb-<tag>.jpg, thumb-small-<tag>.jpg, <tag>-<segment>), because the
// old files are cached by browsers and media.showthrough.com: new names show the new version
// right away. The tag lives in meta.json's `thumbnail`, which the Worker's database keeps too,
// so pages that only have the database row still find the right files.

const TAGGED = /^thumb-([a-z0-9]{4,16})\.jpg$/;

export type VideoFileNames = { tag: string | null; master: string; thumb: string; thumbSmall: string };

export const namesForTag = (tag: string | null): VideoFileNames =>
  tag
    ? { tag, master: `master-${tag}.m3u8`, thumb: `thumb-${tag}.jpg`, thumbSmall: `thumb-small-${tag}.jpg` }
    : { tag: null, master: "master.m3u8", thumb: "thumb.jpg", thumbSmall: "thumb-small.jpg" };

/** From meta.json's (or the database's) `thumbnail`. */
export const videoFileNames = (thumbnail: string | null | undefined): VideoFileNames =>
  namesForTag(TAGGED.exec(thumbnail ?? "")?.[1] ?? null);

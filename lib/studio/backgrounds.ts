// Studio backgrounds that are pictures: our wallpapers, and ones people upload. The drawing
// (lib/studio/render.ts) is synchronous, so pictures are loaded here first and kept as bitmaps.
//
// How a picture is named in the edits (background.image):
//   wallpaper:<id>  one of WALLPAPERS, served from /studio/wallpapers/<id>.jpg
//   upload:<id>     uploaded in this browser, kept in IndexedDB (this site's own storage)
//   url:<address>   saved next to a video in Cloudflare (see saveSources / loadFromCloud)

/** Our wallpapers: public/studio/wallpapers/<id>.jpg (1920×1080) and <id>-thumb.jpg (320×180). */
export const WALLPAPERS: { id: string; name: string }[] = [
  { id: "alpine-sunrise-with-a-wooden-rowboat", name: "Alpine Sunrise" },
  { id: "dreamy-floating-island-cottage", name: "Floating Island" },
  { id: "golden-hour-lavender-valley-cottage", name: "Lavender Valley" },
  { id: "misty-coastal-japanese-temple-landscape", name: "Coastal Temple" },
  { id: "neon-coastal-city-at-sunset", name: "Neon City" },
  { id: "neon-moonlit-desert-highway", name: "Moonlit Highway" },
  { id: "neon-sunset-highway-through-the-mountains", name: "Neon Mountains" },
  { id: "rainy-cherry-blossom-tea-house", name: "Cherry Blossom" },
  { id: "sunlit-pastoral-path-to-the-farmhouse", name: "Pastoral Path" },
  { id: "sunlit-sky-kingdom-with-floating-ruins", name: "Sky Kingdom" },
  { id: "watercolour-village-beneath-mount-fuji", name: "Mount Fuji" },
];

export const wallpaperUrl = (id: string, thumb = false) => `/studio/wallpapers/${id}${thumb ? "-thumb" : ""}.jpg`;

/** Ready-to-draw pictures, and their files (for saving next to a video). */
const bitmaps = new Map<string, ImageBitmap>();
const blobs = new Map<string, Blob>();
const loading = new Map<string, Promise<boolean>>();

/** The picture for `ref`, if it has been loaded. */
export const backgroundBitmap = (ref: string | null | undefined) => (ref ? (bitmaps.get(ref) ?? null) : null);

// ---- Uploads, kept in IndexedDB ----

const DB = "studio-backgrounds";
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("images");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = fn(d.transaction("images", mode).objectStore("images"));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

/** Keeps an uploaded picture (made at most 3840 px wide, as JPEG) and returns its name. */
export async function saveUpload(file: File): Promise<string> {
  const source = await createImageBitmap(file);
  const scale = Math.min(1, 3840 / source.width, 2160 / source.height);
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d")!.drawImage(source, 0, 0, w, h);
  source.close();
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
  const ref = `upload:${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
  await idb("readwrite", (s) => s.put(blob, ref));
  blobs.set(ref, blob);
  bitmaps.set(ref, await createImageBitmap(blob));
  return ref;
}

/** The uploads kept in this browser, newest last. */
export async function listUploads(): Promise<string[]> {
  try {
    return ((await idb<IDBValidKey[]>("readonly", (s) => s.getAllKeys())) ?? []).map(String);
  } catch {
    return [];
  }
}

export async function removeUpload(ref: string) {
  bitmaps.delete(ref);
  blobs.delete(ref);
  await idb("readwrite", (s) => s.delete(ref)).catch(() => {});
}

// ---- Loading ----

async function fetchBlob(ref: string): Promise<Blob | null> {
  if (ref.startsWith("wallpaper:")) {
    const res = await fetch(wallpaperUrl(ref.slice(10)));
    return res.ok ? res.blob() : null;
  }
  if (ref.startsWith("url:")) {
    const res = await fetch(ref.slice(4));
    return res.ok ? res.blob() : null;
  }
  if (ref.startsWith("upload:")) return (await idb<Blob | undefined>("readonly", (s) => s.get(ref)).catch(() => undefined)) ?? null;
  return null;
}

/** Loads the picture `ref` names. Resolves false if it can't be found (it's drawn dark then). */
export function loadBackground(ref: string | null | undefined): Promise<boolean> {
  if (!ref) return Promise.resolve(false);
  if (bitmaps.has(ref)) return Promise.resolve(true);
  let job = loading.get(ref);
  if (!job) {
    job = (async () => {
      try {
        const blob = blobs.get(ref) ?? (await fetchBlob(ref));
        if (!blob) return false;
        blobs.set(ref, blob);
        bitmaps.set(ref, await createImageBitmap(blob));
        return true;
      } catch {
        return false;
      } finally {
        loading.delete(ref);
      }
    })();
    loading.set(ref, job);
  }
  return job;
}

/** The file behind `ref` (loads it if needed), for saving it next to a video. */
export async function backgroundBlob(ref: string): Promise<Blob | null> {
  if (!blobs.has(ref)) await loadBackground(ref);
  return blobs.get(ref) ?? null;
}

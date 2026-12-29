import { IMAGE_FILES, IMAGE_FOLDERS } from "./image-sizes.mjs";

/** Where <Image> gets a picture in one width: a copy made at build time (scripts/pack-images.mjs). */
export default function imageLoader({ src, width }: { src: string; width: number }) {
  const ours = IMAGE_FILES.includes(src) || IMAGE_FOLDERS.includes(src.slice(0, src.lastIndexOf("/")));
  // In development, and for anything without copies, the picture itself.
  return ours && process.env.NODE_ENV === "production" ? `/_img${src}.${width}.webp` : `${src}?w=${width}`;
}

// Which of our pictures get smaller copies, and how wide (scripts/pack-images.mjs, lib/image-loader.ts,
// next.config.ts). A picture shown with <Image> must be in here; any other is served as it is.
export const IMAGE_FOLDERS = ["/blog", "/guide", "/guide/team", "/studio/wallpapers"];
export const IMAGE_FILES = ["/harsh.jpg", "/loom.png", "/dashboard-image.png", "/demo/poster.webp"];
export const SMALL_WIDTHS = [32, 64, 128, 256, 384];
export const LARGE_WIDTHS = [640, 828, 1080, 1200, 1600, 1920];
export const IMAGE_WIDTHS = [...SMALL_WIDTHS, ...LARGE_WIDTHS];

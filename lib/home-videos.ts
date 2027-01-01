// The home page's clips: the videos are in the "home-videos" folder on assets.showthrough.com, and
// each one's first frame is a still in public/home-videos under the same name, shown until it plays.
// Save new clips with their index at the front (ffmpeg -movflags +faststart), or they start late.
export type HomeVideo = "instant-tab" | "studio-tab" | "screenshot-tab" | "instant-section" | "studio-section" | "mac";

export const homeVideo = (name: HomeVideo) => `https://assets.showthrough.com/home-videos/${name}.mp4`;
export const homeStill = (name: HomeVideo) => `/home-videos/${name}.webp`;

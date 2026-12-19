// The Mac landing page's clips and pictures, in their folder on assets.showthrough.com.
// Kept out of the client components so server pages can build an address too.
const BASE = "https://assets.showthrough.com/mac-app-landing-page";
/** A file in that folder, by its name there. */
export const macAsset = (name: string) => `${BASE}/${encodeURIComponent(name)}`;

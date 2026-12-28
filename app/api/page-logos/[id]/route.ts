import { pageLogoFile } from "@/lib/page-look";

// A video page's logo. Open to anyone who has its address, like the page it's on. The picture behind
// an address never changes, so browsers keep it.

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const logo = await pageLogoFile((await params).id);
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(logo.image), {
    headers: {
      "content-type": logo.type,
      "cache-control": "public, max-age=31536000, immutable",
      // Only ever a picture, whatever is in the file.
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}

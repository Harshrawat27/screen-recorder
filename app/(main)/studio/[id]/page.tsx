import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioEditor } from "@/components/studio-editor";
import { ownerFeatures } from "@/lib/plan";
import { getSession } from "@/lib/session";
import { STUDIO_ID } from "@/lib/studio/project";
import { getTeamContext } from "@/lib/team";
import { petAllowed } from "@/lib/pet-access";

export const metadata: Metadata = { title: "Studio", robots: { index: false } };

// Opens right after a Studio recording stops (the extension sends people here). The recording
// is still only in this browser, kept by the extension; the editor reads it from there. It opens
// without an account too.

export default async function StudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ext?: string }>;
}) {
  const [{ id }, { ext }] = await Promise.all([params, searchParams]);
  if (!STUDIO_ID.test(id)) notFound();
  const extensionId = ext && /^[a-p]{32}$/.test(ext) ? ext : null;
  const source = { kind: "local" as const, id, extensionId };
  // Not signed in: recording and editing work (the video is only in this browser); exporting asks
  // them to sign in first, and brings them back here with their edits.
  const session = await getSession();
  if (!session) {
    const back = `/studio/${id}${extensionId ? `?ext=${extensionId}` : ""}`;
    return <StudioEditor source={source} watermark signInHref={`/login?next=${encodeURIComponent(back)}`} />;
  }
  const team = await getTeamContext(session.user);
  // The paid plan has no Showthrough mark on the video.
  const paid = (await ownerFeatures(team.ownerId)).editor;
  return <StudioEditor source={source} watermark={!paid} pet={petAllowed(session.user.email)} />;
}

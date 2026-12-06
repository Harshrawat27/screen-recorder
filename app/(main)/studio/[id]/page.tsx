import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioEditor } from "@/components/studio-editor";
import { ownerFeatures } from "@/lib/plan";
import { requireSession } from "@/lib/session";
import { STUDIO_ID } from "@/lib/studio/project";
import { getTeamContext } from "@/lib/team";

export const metadata: Metadata = { title: "Studio", robots: { index: false } };

// Opens right after a Studio recording stops (the extension sends people here). The recording
// is still only in this browser, kept by the extension; the editor reads it from there.

export default async function StudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ext?: string }>;
}) {
  const [{ id }, { ext }] = await Promise.all([params, searchParams]);
  if (!STUDIO_ID.test(id)) notFound();
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  // The paid plan has no "Created using Showthrough" on the video.
  const paid = (await ownerFeatures(team.ownerId)).editor;
  return <StudioEditor source={{ kind: "local", id, extensionId: ext && /^[a-p]{32}$/.test(ext) ? ext : null }} watermark={!paid} />;
}

import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getTeamContext } from "@/lib/team";
import { VIDEO_ID } from "@/lib/video-files";

// The editor moved to its own full-screen page, /editor/<space>/<id>.
export default async function OldEditLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!VIDEO_ID.test(id)) notFound();
  const { user } = await requireSession();
  const ws = (await getTeamContext(user)).workspace;
  if (!ws) redirect("/dashboard");
  redirect(`/editor/${ws.space}/${id}`);
}

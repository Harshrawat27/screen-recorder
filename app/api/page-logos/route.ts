import { NextResponse } from "next/server";
import { getWorkspaceBySpace } from "@/lib/db";
import { logoType } from "@/lib/organizations";
import { PAGE_LOGO_BYTES, cleanLogoFacts, savePageLogo } from "@/lib/page-look";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";
import { getMembership } from "@/lib/team";

// A logo for a video page ("Customize page"). POST ?space=&width=&height=&tones= with the picture
// itself, from anyone in that organization. Its picture is served by /api/page-logos/<id>.

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const query = new URL(request.url).searchParams;
  const space = query.get("space") ?? "";
  const ws = /^[a-z0-9-]{1,63}$/.test(space) ? await getWorkspaceBySpace(space).catch(() => null) : null;
  if (!ws || (ws.admin_id !== session.user.id && !(await getMembership(session.user.id, ws.owner_id)))) {
    return NextResponse.json({ error: "Only people in this organization can add a logo." }, { status: 403 });
  }
  if (!(await ownerFeatures(ws.owner_id)).pageLook) return planRequired("Your own logo comes with a paid plan.", "pageLook");

  const tones = query.get("tones");
  const facts = cleanLogoFacts({ width: Number(query.get("width")), height: Number(query.get("height")), tones: tones ? tones.split(",").map(Number) : null });
  if (!facts) return NextResponse.json({ error: "We couldn’t use that picture. Try another one." }, { status: 400 });
  if (Number(request.headers.get("content-length") ?? 0) > PAGE_LOGO_BYTES) return NextResponse.json({ error: "That logo is too big." }, { status: 413 });
  const image = Buffer.from(await request.arrayBuffer());
  if (image.length > PAGE_LOGO_BYTES) return NextResponse.json({ error: "That logo is too big." }, { status: 413 });
  const type = logoType(image);
  if (!type) return NextResponse.json({ error: "Use a PNG, JPG or WebP." }, { status: 415 });
  return NextResponse.json({ logo: await savePageLogo(ws.owner_id, image, type, facts) });
}

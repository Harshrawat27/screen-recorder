import { NextResponse } from "next/server";
import { ownAccess } from "@/lib/billing";
import { LOGO_MAX_BYTES, ORG_NAME_MAX, adminOf, cleanName, createOrganization, getOrganization, logoType, renameOrganization, removeLogo, setLogo } from "@/lib/organizations";
import { can } from "@/lib/plan";
import { getSession } from "@/lib/session";
import { getTeamName } from "@/lib/team";

// POST (a form: name, logo?, draft?): starts a new organization, just before Cloudflare's Allow
// screen. It's hidden until its Cloudflare is connected (/api/cloudflare/connect opens it).
// `draft`: the one they started a moment ago and came back to change.

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!can(await ownAccess(session.user), "organizations")) {
    return NextResponse.json({ error: "New organizations come with the Business plan." }, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const name = cleanName(form?.get("name"));
  if (!name) return NextResponse.json({ error: "Give it a name." }, { status: 400 });
  if (name.length > ORG_NAME_MAX) return NextResponse.json({ error: `Keep the name under ${ORG_NAME_MAX} characters.` }, { status: 400 });

  const file = form?.get("logo");
  let logo: { image: Buffer; type: string } | null = null;
  if (file instanceof Blob && file.size) {
    if (file.size > LOGO_MAX_BYTES) return NextResponse.json({ error: "That logo is too big." }, { status: 413 });
    const image = Buffer.from(await file.arrayBuffer());
    const type = logoType(image);
    if (!type) return NextResponse.json({ error: "Use a PNG, JPG or WebP." }, { status: 415 });
    logo = { image, type };
  }

  const draft = form?.get("draft");
  const started = typeof draft === "string" && (await adminOf(draft)) === session.user.id ? await getOrganization(draft) : null;
  let id: string;
  if (started && !started.opened_at) {
    id = started.id;
    await renameOrganization(id, name);
    getTeamName.clear(id);
  } else {
    id = await createOrganization(session.user.id, name);
  }
  if (logo) await setLogo(id, logo.image, logo.type);
  else await removeLogo(id);
  return NextResponse.json({ id });
}

import { NextResponse } from "next/server";
import { LOGO_MAX_BYTES, adminOrg, getLogo, logoType, logoUrl, removeLogo, setLogo } from "@/lib/organizations";
import { getSession } from "@/lib/session";

// An organization's logo. GET is open to anyone who has its address (invites show it before
// someone is a member); it carries a version (?v=…), so a browser keeps it until it changes. Its
// admin sets it with PUT (the picture itself) and takes it away with DELETE.

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const logo = await getLogo((await params).id);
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

async function admin(params: Params["params"]) {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  const org = await adminOrg(session.user.id, (await params).id);
  return org ? { org } : { error: NextResponse.json({ error: "Only its admin can change this." }, { status: 403 }) };
}

export async function PUT(request: Request, { params }: Params) {
  const me = await admin(params);
  if ("error" in me) return me.error;
  if (Number(request.headers.get("content-length") ?? 0) > LOGO_MAX_BYTES) return NextResponse.json({ error: "That logo is too big." }, { status: 413 });
  const image = Buffer.from(await request.arrayBuffer());
  if (image.length > LOGO_MAX_BYTES) return NextResponse.json({ error: "That logo is too big." }, { status: 413 });
  const type = logoType(image);
  if (!type) return NextResponse.json({ error: "Use a PNG, JPG or WebP." }, { status: 415 });
  await setLogo(me.org, image, type);
  return NextResponse.json({ logo: await logoUrl(me.org) });
}

export async function DELETE(_request: Request, { params }: Params) {
  const me = await admin(params);
  if ("error" in me) return me.error;
  await removeLogo(me.org);
  return NextResponse.json({ logo: null });
}

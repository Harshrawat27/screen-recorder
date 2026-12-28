import { NextResponse } from "next/server";
import { logoUrl } from "@/lib/organizations";
import { cleanChoice, forgetLook, lookChoice, pageLogos, saveLook } from "@/lib/page-look";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";
import { managesVideo } from "@/lib/video-files";
import { watchAccess } from "@/lib/watch-access";

// "Customize page" for one video: its logo, its colors and what's on it (lib/page-look.ts).
//   GET     what's chosen, and the logos this organization has used
//   PUT     { logo, theme, colors, show }: what isn't chosen is null or left out
//   DELETE  everything back to the default
// Only for whoever may change the video. What people see comes with the page itself.

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ space: string; id: string }> };

async function manager(params: Params["params"]) {
  const { space, id } = await params;
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  const access = await watchAccess(space, id, "manager");
  if (!access.ok) return { error: NextResponse.json({ error: "This video wasn’t found." }, { status: 404 }) };
  if (!(await managesVideo(access.ws, id, session.user.id))) {
    return { error: NextResponse.json({ error: "Only whoever recorded this video can change its page." }, { status: 403 }) };
  }
  if (!(await ownerFeatures(access.ws.owner_id)).pageLook) return { error: planRequired("Your own logo and colors come with a paid plan.", "pageLook") };
  return { ws: access.ws, id };
}

export async function GET(_request: Request, { params }: Params) {
  const me = await manager(params);
  if ("error" in me) return me.error;
  const [{ choice, logo }, logos, organizationLogo] = await Promise.all([lookChoice(me.ws, me.id), pageLogos(me.ws.owner_id), logoUrl(me.ws.owner_id).catch(() => null)]);
  return NextResponse.json({ choice, logo, logos, organizationLogo }, { headers: { "cache-control": "private, no-store" } });
}

export async function PUT(request: Request, { params }: Params) {
  const me = await manager(params);
  if ("error" in me) return me.error;
  const choice = await cleanChoice(me.ws.owner_id, await request.json().catch(() => null));
  if (typeof choice === "string") return NextResponse.json({ error: choice }, { status: 400 });
  await saveLook(me.ws, me.id, choice);
  return NextResponse.json({ choice });
}

export async function DELETE(_request: Request, { params }: Params) {
  const me = await manager(params);
  if ("error" in me) return me.error;
  await forgetLook(me.ws, me.id);
  return NextResponse.json({ ok: true });
}

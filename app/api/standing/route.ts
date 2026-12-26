import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { freshStanding } from "@/lib/standing";

// GET ?space=…: what the organization's version and plan allow right now, for the people in it. Asked
// when someone comes back from Cloudflare or a payment (components/app/ready.tsx).
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const space = new URL(request.url).searchParams.get("space") ?? "";
  const session = await getSession();
  const standing = session && /^[a-z0-9-]{1,63}$/.test(space) ? await freshStanding(space, session.user.id) : null;
  if (!standing) return NextResponse.json({ error: "not_allowed" }, { status: 403 });
  return NextResponse.json(standing, { headers: { "cache-control": "no-store" } });
}

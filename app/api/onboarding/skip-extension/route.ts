import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SKIP_EXTENSION_COOKIE } from "@/lib/onboarding";
import { getSession } from "@/lib/session";

// "Skip for now" on onboarding's extension step: for people not on Chrome (or only using the
// Mac app). The dashboard then opens without a linked extension; connecting it later still works.

export const dynamic = "force-dynamic";

export async function POST() {
  if (!(await getSession())) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  (await cookies()).set(SKIP_EXTENSION_COOKIE, "1", {
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  return NextResponse.json({ ok: true });
}

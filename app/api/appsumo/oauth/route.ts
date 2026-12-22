import { NextResponse } from "next/server";
import { LICENSE_COOKIE, licenseFromCode, sealKey } from "@/lib/appsumo-licensing";
import { requestOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

// AppSumo sends buyers here after they press activate (the OAuth Redirect URL in the Partner
// Portal). We read their license key, keep it in a short-lived signed cookie, and hand over to
// /api/appsumo/link, which asks them to sign in first if needed.
export async function GET(request: Request) {
  const origin = await requestOrigin();
  const code = new URL(request.url).searchParams.get("code");
  // AppSumo checks this URL with a plain GET (no code) and needs 200 to save it. People who
  // land here without a code get a short note instead of an error.
  if (!code) {
    return new NextResponse(
      `<!doctype html><meta charset="utf-8"><title>Showthrough</title><body style="font-family:system-ui;max-width:420px;margin:80px auto;padding:0 20px;line-height:1.5"><h1 style="font-size:22px">Activate from AppSumo</h1><p>Open your Showthrough purchase on AppSumo and press Activate. You'll come back here signed in to your license.</p><p><a href="${origin}/appsumo">Have a code instead?</a></p></body>`,
      { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
  const key = await licenseFromCode(code).catch((err) => {
    console.error("AppSumo OAuth failed", err);
    return null;
  });
  if (!key) return NextResponse.redirect(`${origin}/appsumo?error=failed`, 303);
  const res = NextResponse.redirect(`${origin}/api/appsumo/link`, 303);
  res.cookies.set(LICENSE_COOKIE, sealKey(key), { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", path: "/", maxAge: 60 * 60 });
  return res;
}

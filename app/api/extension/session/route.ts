import { getSession } from "@/lib/session";

// Who is signed in on this browser, for the Chrome extension. Its script on showthrough.com
// pages asks here (as the page, so the sign-in cookie comes along) and forgets saved
// connections that belong to someone else, or to no one after signing out.
export const dynamic = "force-dynamic";

export async function GET() {
  let session;
  try {
    session = await getSession();
  } catch {
    // Couldn't tell (the database is busy): say nothing, so no one is disconnected by mistake.
    return new Response(null, { status: 503, headers: { "cache-control": "no-store" } });
  }
  const body = session ? { signedIn: true, userId: session.user.id, email: session.user.email } : { signedIn: false, userId: null, email: null };
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}

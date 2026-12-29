import { type NextRequest, NextResponse } from "next/server";

// Tells the dashboard frame which page is open (layouts can't see the path), so Offline videos
// can open before Cloudflare is connected while every other dashboard page still needs setup.
//
// Called "middleware" and not "proxy", Next.js's new name for it: on Cloudflare the new one is still
// an experiment (opennext.js.org/cloudflare).
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/dashboard", "/dashboard/:path*"] };

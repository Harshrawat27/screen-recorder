import { type NextRequest, NextResponse } from "next/server";

// Tells the dashboard frame which page is open (layouts can't see the path), so Offline videos
// can open before Cloudflare is connected while every other dashboard page still needs setup.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/dashboard", "/dashboard/:path*"] };

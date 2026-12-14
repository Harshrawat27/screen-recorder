import { NextResponse } from "next/server";
import { cleanDomain, spaceForDomain } from "@/lib/custom-domain";

// For the custom-domain Worker (../domain-proxy): which space a customer's domain shows. Only
// domains that work are answered. A space is public anyway (it's in every share link).
export async function GET(request: Request) {
  const host = new URL(request.url).searchParams.get("host") ?? "";
  const clean = cleanDomain(host);
  const space = "domain" in clean ? await spaceForDomain(clean.domain).catch(() => null) : null;
  if (!space) return NextResponse.json({ space: null }, { status: 404, headers: { "cache-control": "public, max-age=60" } });
  return NextResponse.json({ space }, { headers: { "cache-control": "public, max-age=300" } });
}

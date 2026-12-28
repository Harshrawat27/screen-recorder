import { NextResponse } from "next/server";
import { folderAccess } from "@/lib/folder-access";
import { openWithPassword } from "@/lib/watch-access";

// POST { password }: types the password of a shared folder. It opens the videos that follow it too.

export const dynamic = "force-dynamic";

const answer = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "private, no-store" } });

export async function POST(request: Request, { params }: { params: Promise<{ space: string; id: string }> }) {
  const { space, id } = await params;
  const access = await folderAccess(space, id);
  if (access.ok) return answer({ ok: true });
  if (!access.ws || access.reason !== "password") return answer({ ok: false, error: access.reason }, access.reason === "not_found" ? 404 : 403);
  const { password } = (await request.json().catch(() => ({}))) as { password?: unknown };
  if (typeof password !== "string" || !password) return answer({ ok: false, error: "wrong" }, 403);
  const result = await openWithPassword(access.ws, id, password, "folder");
  return result === "ok" ? answer({ ok: true }) : answer({ ok: false, error: result }, { wrong: 403, too_many: 429, unavailable: 502 }[result]);
}

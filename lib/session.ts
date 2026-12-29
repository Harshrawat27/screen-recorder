import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export async function getSession() {
  const sent = await headers();
  return auth.api.getSession({ headers: sent }).catch((err) => {
    // Better Auth's own errors come without a stack, and then the log on Cloudflare shows nothing.
    console.error(`Could not read a session: ${err?.name} ${err?.code ?? ""} ${err?.message}`, err?.cause ?? "");
    throw err;
  });
}

/** For signed-in pages: returns the session or sends the visitor to /login. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

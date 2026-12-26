import type { Metadata } from "next";
import Link from "next/link";
import { FocusHead, FocusPage } from "@/components/app/focus";
import { btn } from "@/components/app/ui";
import { CodeLinkSignIn } from "@/components/auth-buttons";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

// Opened from the link in a sign-in email (lib/auth.ts). Shows who's signing in and a button.
export default async function CodeLinkPage({ searchParams }: PageProps<"/login/code">) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : "";
  const code = typeof params.code === "string" && /^\d{6}$/.test(params.code) ? params.code : "";
  return (
    <FocusPage>
      {email && code ? (
        <>
          <FocusHead title="Sign in to Showthrough">
            As <span className="font-medium text-text">{email}</span>
          </FocusHead>
          <div className="mt-7">
            <CodeLinkSignIn email={email} code={code} next={safeNext(params.next)} />
          </div>
        </>
      ) : (
        <>
          <FocusHead icon="link-2-off" title="This link doesn’t work">
            Sign in again to get a new code.
          </FocusHead>
          <Link href="/login" className={btn("primary", "lg", "mt-7 w-full")}>
            Go to sign in
          </Link>
        </>
      )}
    </FocusPage>
  );
}

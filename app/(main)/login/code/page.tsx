import type { Metadata } from "next";
import Link from "next/link";
import { CodeLinkSignIn } from "@/components/auth-buttons";
import { Logo } from "@/components/header";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

// Opened from the link in a sign-in email (lib/auth.ts). Shows who's signing in and a button.
export default async function CodeLinkPage({ searchParams }: PageProps<"/login/code">) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : "";
  const code = typeof params.code === "string" && /^\d{6}$/.test(params.code) ? params.code : "";
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pb-24">
        <div className="w-full max-w-[400px] rounded-panel border border-line bg-surface p-8 shadow-pop sm:p-10">
          {email && code ? (
            <>
              <h1 className="text-[28px] font-bold tracking-[-0.02em]">Sign in to Showthrough</h1>
              <p className="mt-2 text-muted">
                as <span className="font-semibold text-text">{email}</span>
              </p>
              <div className="mt-8">
                <CodeLinkSignIn email={email} code={code} />
              </div>
            </>
          ) : (
            <>
              <h1 className="text-[28px] font-bold tracking-[-0.02em]">This link doesn&rsquo;t work</h1>
              <p className="mt-2 text-muted">Sign in again to get a new code.</p>
              <Link href="/login" className="mt-8 inline-flex text-sm font-semibold underline underline-offset-2">
                Go to sign in
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

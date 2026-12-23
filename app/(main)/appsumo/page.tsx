import type { Metadata } from "next";
import { EmailSignIn, GoogleSignInButton, OrDivider } from "@/components/auth-buttons";
import { Logo } from "@/components/header";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui";
import { getAccess } from "@/lib/billing";
import { getSession } from "@/lib/session";
import { emailConfigured } from "@/lib/email";

export const metadata: Metadata = { title: "Redeem your AppSumo purchase", robots: { index: false } };
export const dynamic = "force-dynamic";

const errors: Record<string, string> = {
  invalid: "That doesn't look like a license key or code. Copy it again from your AppSumo account.",
  not_found: "We couldn't find that code. Check it against your AppSumo account, or email harsh@showthrough.com.",
  key_not_found: "We couldn't find that license key. If you just bought it, wait a minute and try again, or email harsh@showthrough.com.",
  used: "That license has already been redeemed on another account. Email harsh@showthrough.com if that wasn't you.",
  refunded: "That license is no longer active, usually because the purchase was refunded.",
  failed: "Something went wrong on our side. Try again in a minute.",
  pending: "AppSumo hasn't told us about this purchase yet. Wait a minute, then press Activate on AppSumo again.",
  expired: "That activation link expired. Press Activate on your AppSumo purchase again.",
  test: "AppSumo test license received: activation works. Test licenses don't unlock anything.",
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function AppsumoPage({ searchParams }: PageProps<"/appsumo">) {
  const params = await searchParams;
  const code = first(params.code).slice(0, 200);
  const error = errors[first(params.error)];
  const session = await getSession();
  const access = session ? await getAccess(session.user) : null;
  // Coming from AppSumo's Activate button (license, not a code): sign in, then back to linking.
  const license = first(params.license) === "1";
  const next = license ? "/api/appsumo/link" : `/appsumo${code ? `?code=${encodeURIComponent(code)}` : ""}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pb-24">
        <div className="w-full max-w-[440px] rounded-panel border border-line bg-surface p-8 shadow-pop sm:p-10">
          <h1 className="text-[28px] font-bold tracking-[-0.02em]">{license ? "Activate your AppSumo license" : "Redeem your AppSumo purchase"}</h1>

          {!session ? (
            <>
              <p className="mt-2 text-muted">
                {license
                  ? "Your lifetime license is tied to your Showthrough account. Sign in, and it's activated right away."
                  : "Your lifetime license is tied to your Showthrough account. Sign in with Google first, then paste your license key or code."}
              </p>
              <div className="mt-8">
                <GoogleSignInButton callbackURL={next} />
                {emailConfigured() && (
                  <>
                    <OrDivider />
                    <EmailSignIn callbackURL={next} />
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 text-muted">
                Signed in as {session.user.email}. Paste the license key or code from your AppSumo account to unlock Showthrough for life,
                with every future update.
              </p>
              {access?.paid && (
                <p className="mt-6 rounded-control bg-sunken px-4 py-3 text-sm">
                  This account already has a lifetime license.{" "}
                  <a href="/dashboard" className="font-semibold underline underline-offset-2">
                    Go to your dashboard
                  </a>
                </p>
              )}
              {error && (
                <p role="alert" className="mt-6 rounded-control bg-brand-soft px-4 py-3 text-sm text-brand-ink">
                  {error}
                </p>
              )}
              <form action="/api/appsumo/redeem" method="post" className="mt-8 space-y-4">
                <label className="block text-sm font-semibold" htmlFor="code">
                  License key or code
                </label>
                <input
                  id="code"
                  name="code"
                  required
                  defaultValue={code}
                  autoComplete="off"
                  spellCheck={false}
                  className="h-11 w-full rounded-control border border-line bg-canvas px-4 font-mono text-sm outline-none focus:border-line-strong"
                />
                <button type="submit" className={buttonClass("primary", "md", "w-full")}>
                  Redeem
                </button>
              </form>
              <p className="mt-6 text-xs leading-relaxed text-faint">
                Next you&rsquo;ll connect your Cloudflare account. It&rsquo;s a simple click on your side, and we handle the rest.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

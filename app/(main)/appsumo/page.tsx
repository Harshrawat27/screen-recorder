import type { Metadata } from "next";
import Link from "next/link";
import { FocusHead, FocusPage, Problem } from "@/components/app/focus";
import { Notice, btn, input } from "@/components/app/ui";
import { EmailSignIn, GoogleSignInButton, OrDivider } from "@/components/auth-buttons";
import { getAccess } from "@/lib/billing";
import { getSession } from "@/lib/session";
import { emailConfigured } from "@/lib/email";
import { site } from "@/lib/site";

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
    <FocusPage right={session && <span className="truncate text-small text-muted">{session.user.email}</span>}>
      <FocusHead title={license ? "Activate your AppSumo license" : "Redeem your AppSumo purchase"}>
        Your lifetime license is tied to your Showthrough account.
        {!session && (license ? " Sign in, and it’s activated right away." : " Sign in, then paste your license key or code.")}
      </FocusHead>
      <div className="mt-7">
        {!session ? (
          <>
            <GoogleSignInButton callbackURL={next} />
            {emailConfigured() && (
              <>
                <OrDivider />
                <EmailSignIn callbackURL={next} />
              </>
            )}
          </>
        ) : (
          <>
            {access?.paid && (
              <div className="mb-5">
                <Notice icon="check" action={<Link href="/dashboard" className={btn("secondary", "sm")}>Open library</Link>}>
                  This account already has a lifetime license.
                </Notice>
              </div>
            )}
            <form action="/api/appsumo/redeem" method="post">
              <label className="mb-1.5 block font-medium" htmlFor="code">
                License key or code
              </label>
              <input id="code" name="code" required defaultValue={code} autoComplete="off" spellCheck={false} aria-invalid={error ? true : undefined} className={input("h-11! px-3.5! font-mono")} />
              {error && (
                <div className="mt-2">
                  <Problem>{error}</Problem>
                </div>
              )}
              <button type="submit" className={btn("primary", "lg", "mt-4 w-full")}>
                Redeem
              </button>
            </form>
            <p className="mt-4 text-small text-muted">Still stuck? Write to {site.contactEmail}.</p>
          </>
        )}
      </div>
    </FocusPage>
  );
}

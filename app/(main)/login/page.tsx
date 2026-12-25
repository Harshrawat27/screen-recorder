import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FocusHead, FocusPage, Problem } from "@/components/app/focus";
import { EmailSignIn, GoogleSignInButton, OrDivider } from "@/components/auth-buttons";
import { getSession } from "@/lib/session";
import { emailConfigured } from "@/lib/email";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

// Only same-site paths, so a crafted link can't send people somewhere else after sign-in.
function safeNext(value: string | string[] | undefined) {
  const next = Array.isArray(value) ? value[0] : value;
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getSession()) redirect(next);
  const { error } = params;
  const buying = next === "/buy" || next.startsWith("/buy?");

  return (
    <FocusPage>
      <FocusHead title={buying ? "Sign in to continue" : "Sign in to Showthrough"}>
        {buying
          ? "Your purchase is tied to your account. Checkout comes right after."
          : emailConfigured()
            ? "Use Google or your email. New here? This creates your account."
            : "Use your Google account. New here? This creates your account."}
      </FocusHead>
      <div className="mt-7">
        {error && (
          <div className="mb-4">
            <Problem>Google sign-in didn&rsquo;t finish. Try again, and pick the account you want to use.</Problem>
          </div>
        )}
        <GoogleSignInButton callbackURL={next} />
        {/* Email sign-in turns on by itself once email sending is set up (BREVO_API_KEY). */}
        {emailConfigured() && (
          <>
            <OrDivider />
            <EmailSignIn callbackURL={next} />
          </>
        )}
      </div>
      <p className="mt-6 text-pretty text-small text-faint">
        By continuing you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-text">
          terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-text">
          privacy policy
        </Link>
        .
      </p>
    </FocusPage>
  );
}

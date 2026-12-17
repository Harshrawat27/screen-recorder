"use client";

import { resetAnalytics } from "@/components/analytics";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { buttonClass } from "@/components/ui";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 01-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0012 24z" />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 010-4.8V6.5h-4a12 12 0 000 11l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 001.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
    </svg>
  );
}

export function GoogleSignInButton({ callbackURL = "/dashboard" }: { callbackURL?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signIn() {
    setPending(true);
    setError("");
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL,
      errorCallbackURL: `/login?error=google&next=${encodeURIComponent(callbackURL)}`,
    });
    if (error) {
      setError(error.message || "Google sign-in didn’t start. Try again.");
      setPending(false);
    }
    // On success the browser is already on its way to Google.
  }

  return (
    <div>
      <button type="button" onClick={signIn} disabled={pending} className={buttonClass("secondary", "lg", "w-full")}>
        <GoogleIcon />
        {pending ? "Opening Google…" : "Continue with Google"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await authClient.signOut();
    resetAnalytics();
    router.push("/");
    router.refresh();
  }

  return (
    <button type="button" onClick={signOut} disabled={pending} className={buttonClass("ghost", "sm")}>
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}

const fieldClass =
  "h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-3.5 text-[15px] text-text outline-none! transition-colors placeholder:text-faint focus:border-text";

/**
 * "Continue with email": type your email, get a 6-digit code (the email also has a link that
 * fills it in), type the code. No passwords. New emails get an account, like Google sign-in.
 */
export function EmailSignIn({ callbackURL = "/dashboard" }: { callbackURL?: string }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sentAgain, setSentAgain] = useState(false);

  async function send(again = false) {
    setPending(true);
    setError("");
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" });
    setPending(false);
    if (error) return setError(error.message || "Couldn’t send the code. Check the email and try again.");
    setStep("code");
    setSentAgain(again);
  }

  async function verify(value = code) {
    const otp = value.replace(/\D/g, "");
    if (otp.length !== 6) return;
    setPending(true);
    setError("");
    const { error } = await authClient.signIn.emailOtp({ email: email.trim(), otp });
    if (error) {
      setPending(false);
      return setError(error.message || "That code didn’t work. Check it, or send a new one.");
    }
    window.location.href = callbackURL;
  }

  if (step === "email") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) void send();
        }}
        className="space-y-2.5"
      >
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" aria-label="Email" autoComplete="email" className={fieldClass} />
        <button type="submit" disabled={pending || !email.trim()} className={buttonClass("secondary", "lg", "w-full")}>
          {pending ? "Sending code…" : "Continue with email"}
        </button>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void verify();
      }}
      className="space-y-2.5"
    >
      <p className="text-sm text-muted">
        {sentAgain ? "We sent a new code to " : "We sent a 6-digit code to "}
        <span className="font-semibold text-text">{email.trim()}</span>.
      </p>
      <input
        value={code}
        onChange={(e) => {
          const value = e.target.value.replace(/\D/g, "").slice(0, 6);
          setCode(value);
          if (value.length === 6) void verify(value);
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        placeholder="123456"
        aria-label="Code"
        className={`${fieldClass} text-center font-mono text-lg tracking-[0.4em]`}
      />
      <button type="submit" disabled={pending || code.length !== 6} className={buttonClass("primary", "lg", "w-full")}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-between text-sm">
        <button type="button" onClick={() => { setStep("email"); setCode(""); setError(""); }} className="text-muted hover:text-text">
          Use another email
        </button>
        <button type="button" onClick={() => send(true)} disabled={pending} className="text-muted hover:text-text disabled:opacity-50">
          Send a new code
        </button>
      </div>
    </form>
  );
}

/** "or", between Google and email sign-in. */
export function OrDivider() {
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-faint">
      <span className="h-px flex-1 bg-line" />
      or
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/**
 * The link in a sign-in email: it only fills in the code. Signing in takes a press of the
 * button, so an email scanner opening the link doesn't use the code up.
 */
export function CodeLinkSignIn({ email, code }: { email: string; code: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function signIn() {
    setPending(true);
    setError("");
    const { error } = await authClient.signIn.emailOtp({ email, otp: code });
    if (error) {
      setPending(false);
      return setError("This link has expired or was already used. Sign in again to get a new code.");
    }
    window.location.href = "/dashboard";
  }
  return (
    <div>
      <button type="button" onClick={signIn} disabled={pending} className={buttonClass("primary", "lg", "w-full")}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

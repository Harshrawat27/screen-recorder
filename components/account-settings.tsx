"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSignOut } from "@/components/account-menu";
import { Icon } from "@/components/app/icon";
import { SavedText } from "@/components/app/saved-text";
import { Field, Row, btn, input, segment, segments } from "@/components/app/ui";
import { setTheme, useTheme } from "@/components/theme-toggle";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";

// Settings, Profile: the name people see (invites, comments, the team), the email used to sign
// in, the theme and signing out. A new email is confirmed with a 6-digit code sent to it
// (lib/auth.ts); everything on the account (purchase, team, videos) stays as it is.

export function AccountRows({ name, email, canChangeEmail = false }: { name: string; email: string; canChangeEmail?: boolean }) {
  const router = useRouter();
  return (
    <>
      <Row title="Name" note="On your videos and comments.">
        <SavedText
          label="Your name"
          value={name}
          max={80}
          required
          save={async (next) => {
            const { error } = await authClient.updateUser({ name: next });
            if (error) throw new Error("Couldn’t save your name. Try again.");
            router.refresh();
            return next;
          }}
        />
      </Row>
      <EmailRow email={email} canChange={canChangeEmail} />
    </>
  );
}

function EmailRow({ email: first, canChange }: { email: string; canChange: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState(first);
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendCode() {
    if (!next.trim() || busy) return;
    setBusy(true);
    setError("");
    const { error } = await authClient.emailOtp.requestEmailChange({ newEmail: next.trim() });
    setBusy(false);
    if (error) return setError(error.message || "Couldn’t send a code to that email.");
    setStep("code");
  }

  async function confirm(value = code) {
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    const { error } = await authClient.emailOtp.changeEmail({ newEmail: next.trim(), otp: value });
    setBusy(false);
    if (error) return setError(error.message || "That code didn’t work. Check it, or send a new one.");
    setEmail(next.trim().toLowerCase());
    setOpen(false);
    router.refresh();
  }

  return (
    <Row title="Email" note="Used to sign in. Google keeps working too.">
      <span className="min-w-0 truncate text-muted">{email}</span>
      {canChange && (
        <button type="button" onClick={() => setOpen(true)} className={btn("secondary")}>
          Change
        </button>
      )}
      <Dialog
        open={open}
        onOpenChange={(o) => !busy && setOpen(o)}
        onOpenChangeComplete={(isOpen) => {
          if (isOpen) return;
          setNext("");
          setCode("");
          setStep("email");
          setError("");
        }}
      >
        <DialogContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void (step === "email" ? sendCode() : confirm());
            }}
          >
            <DialogHeader>
              <DialogTitle>{step === "email" ? "Change your email" : "Check your new email"}</DialogTitle>
              <DialogDescription>{step === "email" ? "We’ll send a code to the new address." : `We sent a 6-digit code to ${next.trim()}.`}</DialogDescription>
            </DialogHeader>
            <div className="mt-5">
              {step === "email" ? (
                <Field label="New email" error={error}>
                  <input type="email" autoFocus value={next} onChange={(e) => setNext(e.target.value)} placeholder="you@company.com" className={input()} />
                </Field>
              ) : (
                <Field label="Code" error={error}>
                  <input
                    autoFocus
                    value={code}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setCode(value);
                      if (value.length === 6) void confirm(value);
                    }}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="123456"
                    className={input("tabular tracking-[0.3em]")}
                  />
                </Field>
              )}
            </div>
            <DialogFooter>
              <DialogClose className={btn("quiet")} disabled={busy}>
                Cancel
              </DialogClose>
              <button type="submit" disabled={busy || (step === "email" ? !next.trim() : code.length !== 6)} className={btn("primary")}>
                {step === "email" ? (busy ? "Sending…" : "Send code") : busy ? "Confirming…" : "Change email"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Row>
  );
}

export function ThemeChoice() {
  const theme = useTheme();
  const [system, setSystem] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows it
      setSystem(!localStorage.getItem("theme") && !/(?:^|; )theme=(light|dark)/.test(document.cookie));
    } catch {}
  }, []);
  const now = system ? "system" : theme;
  return (
    <div role="group" aria-label="Theme" className={segments}>
      {(["light", "dark", "system"] as const).map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={now === t}
          onClick={() => {
            setSystem(t === "system");
            setTheme(t);
          }}
          className={segment(now === t)}
        >
          {t !== "system" && <Icon name={t === "light" ? "sun" : "moon"} size={14} />}
          {t === "light" ? "Light" : t === "dark" ? "Dark" : "System"}
        </button>
      ))}
    </div>
  );
}

export function SignOutButton() {
  const { busy, signOut } = useSignOut();
  return (
    <button type="button" onClick={signOut} disabled={busy} className={btn("secondary")}>
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}

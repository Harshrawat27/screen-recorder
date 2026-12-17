"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

// Profile → Account: the name people see (invites, comments, the team) and the email used to
// sign in. A new email is confirmed with a 6-digit code sent to it (lib/auth.ts); everything on
// the account (purchase, team, videos) stays as it is.

const fieldClass =
  "h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-3.5 text-[15px] text-text outline-none! transition-colors placeholder:text-faint focus:border-text";

export function AccountSettings({ name: initialName, email: initialEmail, canChangeEmail = false }: { name: string; email: string; canChangeEmail?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [savedName, setSavedName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [newEmail, setNewEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"idle" | "email" | "code">("idle");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  async function saveName() {
    const next = name.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!next || next === savedName) return;
    setBusy(true);
    setMessage(null);
    const { error } = await authClient.updateUser({ name: next });
    setBusy(false);
    if (error) return setMessage({ text: "Couldn’t save your name. Try again.", error: true });
    setSavedName(next);
    setName(next);
    setMessage({ text: "Name saved." });
    router.refresh();
  }

  async function sendCode() {
    setBusy(true);
    setMessage(null);
    const { error } = await authClient.emailOtp.requestEmailChange({ newEmail: newEmail.trim() });
    setBusy(false);
    if (error) return setMessage({ text: error.message || "Couldn’t send a code to that email.", error: true });
    setStep("code");
  }

  async function confirm(value = code) {
    if (value.length !== 6) return;
    setBusy(true);
    setMessage(null);
    const { error } = await authClient.emailOtp.changeEmail({ newEmail: newEmail.trim(), otp: value });
    setBusy(false);
    if (error) return setMessage({ text: error.message || "That code didn’t work. Check it, or send a new one.", error: true });
    setEmail(newEmail.trim().toLowerCase());
    setStep("idle");
    setNewEmail("");
    setCode("");
    setMessage({ text: "Email changed. Sign in with it from now on (Google still works too)." });
    router.refresh();
  }

  return (
    <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl">Account</h2>

      <label className="mt-5 block">
        <span className="mb-1.5 block text-sm font-semibold">Name</span>
        <span className="flex flex-col gap-2 sm:flex-row">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Name" className={fieldClass} />
          <button type="button" onClick={saveName} disabled={busy || !name.trim() || name.trim() === savedName} className={buttonClass("secondary", "md", "shrink-0")}>
            Save
          </button>
        </span>
      </label>

      <div className="mt-6">
        <p className="mb-1.5 text-sm font-semibold">Email</p>
        {step === "idle" && (
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-[15px]">{email}</span>
            {canChangeEmail && (
              <button type="button" onClick={() => { setStep("email"); setMessage(null); }} className={buttonClass("secondary", "md", "shrink-0")}>
                Change email
              </button>
            )}
          </div>
        )}
        {step === "email" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newEmail.trim()) void sendCode();
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input type="email" autoFocus value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="you@company.com" aria-label="New email" className={fieldClass} />
            <button type="submit" disabled={busy || !newEmail.trim()} className={buttonClass("primary", "md", "shrink-0")}>
              {busy ? "Sending…" : "Send code"}
            </button>
            <button type="button" onClick={() => setStep("idle")} className={buttonClass("ghost", "md", "shrink-0")}>
              Cancel
            </button>
          </form>
        )}
        {step === "code" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void confirm();
            }}
          >
            <p className="mb-2 text-sm text-muted">
              Enter the 6-digit code we sent to <span className="font-semibold text-text">{newEmail.trim()}</span>.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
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
                aria-label="Code"
                className={`${fieldClass} font-mono tracking-[0.3em]`}
              />
              <button type="submit" disabled={busy || code.length !== 6} className={buttonClass("primary", "md", "shrink-0")}>
                {busy ? "Confirming…" : "Confirm"}
              </button>
              <button type="button" onClick={() => { setStep("idle"); setCode(""); }} className={buttonClass("ghost", "md", "shrink-0")}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {message && (
        <p role={message.error ? "alert" : "status"} className={`mt-4 text-sm ${message.error ? "text-danger" : "text-muted"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}

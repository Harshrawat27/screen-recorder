import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { pool } from "@/lib/db";
import { layout, sendEmail } from "@/lib/email";
import { perRequest } from "@/lib/request-scope";
import { NEXT_HEADER, safeNext } from "@/lib/safe-next";
import { site } from "@/lib/site";

/**
 * The emails behind "Continue with email" and changing your email. Sign-in emails carry both a
 * 6-digit code and a link: company email scanners often open links before people do, and a
 * code still works then (and on another device). The link only fills in the code: it opens a
 * page with a "Sign in" button, so a scanner opening it signs nobody in.
 */
async function sendCode({ email, otp, type }: { email: string; otp: string; type: string }, ctx?: { headers?: Headers }) {
  const base = process.env.BETTER_AUTH_URL ?? site.url;
  if (type === "sign-in") {
    // Back to where they were signing in from, e.g. a video shared with them.
    let next = "";
    try {
      next = safeNext(decodeURIComponent(ctx?.headers?.get(NEXT_HEADER) ?? ""), "");
    } catch {}
    const url = `${base}/login/code?email=${encodeURIComponent(email)}&code=${otp}${next && next !== "/dashboard" ? `&next=${encodeURIComponent(next)}` : ""}`;
    const { html, text } = layout({
      heading: "Your Showthrough sign-in code",
      lines: ["Enter this code on the sign-in page, or use the button. It works for 10 minutes."],
      code: otp,
      button: { label: "Sign in to Showthrough", url },
      footer: "Didn't try to sign in? You can ignore this email.",
    });
    await sendEmail({ to: email, subject: `${otp} is your Showthrough code`, html, text });
    return;
  }
  if (type === "change-email") {
    const { html, text } = layout({
      heading: "Confirm your new email",
      lines: ["Enter this code in Showthrough to use this address for your account. It works for 10 minutes."],
      code: otp,
      footer: "Didn't ask for this? You can ignore this email; nothing changes.",
    });
    await sendEmail({ to: email, subject: `${otp} confirms your new Showthrough email`, html, text });
    return;
  }
  const { html, text } = layout({ heading: "Your Showthrough code", lines: ["Enter this code in Showthrough. It works for 10 minutes."], code: otp });
  await sendEmail({ to: email, subject: `${otp} is your Showthrough code`, html, text });
}

// Accounts for the Showthrough website and dashboard. Users, sessions and linked
// Google accounts are stored in our Postgres (Neon) database.
//
// This is not where the Cloudflare connection happens: that runs in the user's
// browser so our server never holds their Cloudflare access.
//
// One for each request on Cloudflare: it starts work and remembers promises that belong to whoever came
// first, and the next visitor can't use those there (lib/request-scope.ts).
const makeAuth = () => betterAuth({
  appName: "Showthrough",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: pool,
  // Its tables are looked after by hand (README.md): comparing them on every start only costs time.
  advanced: { database: { validateSchema: false } },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      prompt: "select_account",
    },
  },
  // Google and email codes reach the same account when the email matches.
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "email-otp"] } },
  // Email sign-ups have no name yet: start with the part before the @ (changeable on Profile).
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({ data: { ...user, name: user.name?.trim() || user.email.split("@")[0] } }),
      },
    },
  },
  trustedOrigins: ["https://www.showthrough.com", "https://showthrough.com", "http://localhost:3000"],
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh the expiry at most once a day
    // The signed-in check reads a signed cookie for 5 minutes instead of the database on every
    // request (lets Neon scale to zero). Signing out on one device reaches others within 5 minutes.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  plugins: [
    // "Continue with email": a 6-digit code (and a link that fills it in), no passwords.
    emailOTP({
      sendVerificationOTP: sendCode,
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      storeOTP: "hashed",
      changeEmail: { enabled: true },
    }),
    nextCookies(), // must stay last
  ],
});

const authOf = perRequest(makeAuth);

/** Used like what betterAuth() gives back; which one it is gets decided when it's used. */
export const auth = new Proxy({} as ReturnType<typeof makeAuth>, {
  has: (_, key) => key in authOf(),
  get: (_, key) => Reflect.get(authOf(), key),
});

export type Session = typeof auth.$Infer.Session;

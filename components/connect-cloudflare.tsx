"use client";

import { useState } from "react";
import { CLOUDFLARE_AUTHORIZE_URL, CLOUDFLARE_CLIENT_ID, CLOUDFLARE_SCOPES, cloudflareRedirectUri } from "@/lib/config";
import { btn } from "@/components/app/ui";

export const OAUTH_STORAGE_KEY = "showthrough:cf-oauth";
/** What they typed for a new organization, kept in this tab while Cloudflare's screen is open. */
export const NEW_ORGANIZATION_KEY = "showthrough:new-organization";

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * What a connection is for. Kept in this tab while Cloudflare's screen is open, so coming back
 * always finishes the organization it was started from, whatever was opened in the meantime.
 */
export type ConnectFor = {
  /** The organization. Nothing: their first one. */
  org?: string;
  /** Its name, while it's being added. */
  name?: string;
  /** For a new one: the same Cloudflare as `like`, or another. */
  where?: "same" | "another";
  like?: string;
  /** Where to go once it's connected, instead of setup: a path on this site. Without `name` it's an update from the middle of something (components/app/ready.tsx). */
  next?: string;
};

/** Starts Cloudflare's "Allow" screen using PKCE (no client secret anywhere). */
export async function startCloudflareConnect(what: ConnectFor = {}) {
  if (!CLOUDFLARE_CLIENT_ID) throw new Error("Cloudflare connection isn’t configured yet (missing client ID).");
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem(OAUTH_STORAGE_KEY, JSON.stringify({ ...what, state, verifier }));

  const url = new URL(CLOUDFLARE_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: CLOUDFLARE_CLIENT_ID,
    redirect_uri: cloudflareRedirectUri(window.location.origin),
    scope: CLOUDFLARE_SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  window.location.assign(url.toString());
}

export function ConnectCloudflareButton({ org, label = "Connect Cloudflare", size = "md" }: { org: string; label?: string; size?: "sm" | "md" | "lg" }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function onClick() {
    setPending(true);
    setError("");
    try {
      await startCloudflareConnect({ org });
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={onClick} disabled={pending} className={btn("primary", size)}>
        {pending ? "Opening Cloudflare…" : label}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

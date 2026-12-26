"use client";

import Link from "next/link";
import { useState } from "react";
import { Light, btn } from "@/components/app/ui";
import { startCloudflareConnect } from "@/components/connect-cloudflare";

// "Update ready" in the sidebar. Updating runs Cloudflare's Allow screen again, because we don't
// keep access to the user's Cloudflare: the server then redeploys their video backend with the
// new features. Videos and links aren't touched.
export function UpdateBox({ org, version, notes, included }: { org: string; version: number; notes: string; included: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function update() {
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
    <div className="rounded-card border border-line bg-canvas p-3">
      <p className="flex items-center gap-3 pl-[3px] font-medium">
        <Light />
        Update ready
      </p>
      <p className="mb-2.5 mt-1 line-clamp-4 text-small text-muted" title={notes}>
        {notes}
      </p>
      {included ? (
        <button type="button" onClick={update} disabled={pending} className={btn("secondary", "sm", "w-full")}>
          {pending ? "Opening Cloudflare…" : `Update to version ${version}`}
        </button>
      ) : (
        <p className="text-small text-muted">It isn&rsquo;t included in your purchase.</p>
      )}
      {included && !error && (
        <p className="mt-2 text-center text-xs text-faint">
          Takes about 10 seconds.{" "}
          <Link href="/guide/update" className="underline underline-offset-2 hover:text-text">
            How it works
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

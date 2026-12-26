"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/app/icon";
import { shrinkLogo, useLogoFile } from "@/components/app/logo";
import { OrgMark, Row, btn } from "@/components/app/ui";

/** The organization's logo in General settings: add, change or remove it. It saves by itself. */
export function OrgLogo({ org, name, logo }: { org: string; name: string; logo: string | null }) {
  const router = useRouter();
  const [shown, setShown] = useState(logo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(send: () => Promise<Response>) {
    setBusy(true);
    setError("");
    try {
      const res = await send();
      const body = (await res.json().catch(() => ({}))) as { logo?: string | null; error?: string };
      if (!res.ok) throw new Error(body.error || "Couldn’t save the logo. Try again.");
      setShown(body.logo ?? null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const url = `/api/organizations/${encodeURIComponent(org)}/logo`;
  const { pick, field } = useLogoFile((file) => save(async () => fetch(url, { method: "PUT", body: await shrinkLogo(file) })));

  return (
    <Row
      left={<OrgMark name={name} logo={shown} size="2xl" />}
      title="Logo"
      note={
        error ? (
          <span role="alert" className="text-danger">
            {error}
          </span>
        ) : (
          !shown && "Without one we show the first letter."
        )
      }
    >
      {shown ? (
        <>
          <button type="button" onClick={() => save(() => fetch(url, { method: "DELETE" }))} disabled={busy} className={btn("quiet")}>
            Remove
          </button>
          <button type="button" onClick={pick} disabled={busy} className={btn("secondary")}>
            {busy ? "Saving…" : "Change"}
          </button>
        </>
      ) : (
        <button type="button" onClick={pick} disabled={busy} className={btn("new")}>
          <Icon name="plus" />
          {busy ? "Saving…" : "Add a logo"}
        </button>
      )}
      {field}
    </Row>
  );
}

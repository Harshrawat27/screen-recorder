import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FocusHead, FocusPage } from "@/components/app/focus";
import { btn } from "@/components/app/ui";
import { MacHandoff } from "@/components/mac-handoff";
import { createHandoff, macAccounts } from "@/lib/mac-handoff";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Connect the Mac app", robots: { index: false } };
export const dynamic = "force-dynamic";

// The Mac app opens this page in the browser. Signed in, it hands the app every place this
// person can record into and sends them back with showthrough://connect.
export default async function MacConnectPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { state = "" } = await searchParams;
  const safeState = /^[A-Za-z0-9_-]{8,64}$/.test(state) ? state : "";
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/mac/connect?state=${safeState}`)}`);
  const { user } = session;
  const { accounts, needsUpdate } = await macAccounts(user, await requestOrigin());

  let content;
  if (!safeState) {
    content = (
      <FocusHead icon="laptop" title="Start from the app">
        Open Showthrough on your Mac and press Connect. It brings you back here.
      </FocusHead>
    );
  } else if (!accounts.length) {
    content = (
      <>
        <FocusHead icon={needsUpdate.length ? "refresh-cw" : "cloud"} title={needsUpdate.length ? "Your team’s storage needs an update" : "Connect Cloudflare first"}>
          {needsUpdate.length
            ? "Ask your admin to press Update in their library, then press Connect in the app again."
            : "The app needs to know where to save your videos. Connect Cloudflare from your library, then press Connect in the app again. Saving on your Mac works without it."}
        </FocusHead>
        <Link href="/dashboard" className={btn("primary", "lg", "mt-7 w-full")}>
          Go to your library
        </Link>
      </>
    );
  } else {
    const code = await createHandoff(user.id, accounts);
    const href = `showthrough://connect?code=${encodeURIComponent(code)}&state=${encodeURIComponent(safeState)}`;
    content = <MacHandoff href={href} places={accounts.map((a) => a.teamName)} />;
  }

  return <FocusPage foot={false}>{content}</FocusPage>;
}

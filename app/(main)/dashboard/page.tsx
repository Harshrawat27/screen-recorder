import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SharedRow } from "@/components/shared-with-me";
import { pages } from "@/lib/dashboard-pages";
import { mustSetUp, readyForDashboard } from "@/lib/onboarding";
import { requireSession } from "@/lib/session";
import { sharedWithMe } from "@/lib/shared-folders";
import { getTeamContext } from "@/lib/team";
import { GuestHome } from "./guest-home";
import { Library } from "./library";

export const metadata: Metadata = { title: pages.library.title, robots: { index: false } };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  if (!(await readyForDashboard(team))) {
    // Asked here too: the frame around the pages isn't asked again when someone comes from another one.
    if (await mustSetUp(user, team)) redirect("/onboarding");
    return <GuestHome />;
  }
  return (
    <>
      <Suspense>
        <SharedOnPhones />
      </Suspense>
      <Library params={await searchParams} />
    </>
  );
}

const SharedOnPhones = async () => <SharedRow count={(await sharedWithMe()).length} />;

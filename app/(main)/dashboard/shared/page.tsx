import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/app/page";
import { Empty, btn } from "@/components/app/ui";
import { SetupBox, SharedList } from "@/components/shared-with-me";
import { readyForDashboard } from "@/lib/onboarding";
import { requireSession } from "@/lib/session";
import { sharedWithMe } from "@/lib/shared-folders";
import { getTeamContext } from "@/lib/team";

// Every folder someone shared with you, also the ones you didn't open yet. On phones this is the way to
// them; with a sidebar they're listed there.

export const metadata: Metadata = { title: "Shared with me", robots: { index: false } };

export default async function SharedPage() {
  const { user } = await requireSession();
  const [items, team] = await Promise.all([sharedWithMe(), getTeamContext(user)]);
  const guest = !(await readyForDashboard(team));
  return (
    <Page>
      {items.length ? (
        <SharedList items={items} />
      ) : (
        <Empty
          icon="folder"
          title="No shared folders"
          action={
            guest && (
              <Link href="/onboarding" className={btn("secondary")}>
                Record your own videos
              </Link>
            )
          }
        >
          When you open a folder someone shared with you, it’s kept here.
        </Empty>
      )}
      {guest && items.length > 0 && <SetupBox className="mt-8 lg:hidden" />}
    </Page>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Section } from "@/components/app/ui";
import { BadgeSetting } from "@/components/badge-setting";
import { CaptionsSetting } from "@/components/captions-setting";
import { DomainSetting } from "@/components/domain-setting";
import { DOMAIN_TARGET, getDomain } from "@/lib/custom-domain";
import { libraryOf } from "@/lib/dashboard-data";
import { getCaptionsOff, getHideBadge, lockOf, ownerAccess, writesCaptions } from "@/lib/plan";
import { isScreenshot } from "@/lib/screenshots";
import { requireSession } from "@/lib/session";
import { getTeamContext } from "@/lib/team";
import { AI_VERSION } from "@/lib/video-ai";
import { videoFileNames } from "@/lib/video-files-names";
import { mediaBase } from "@/lib/watch-access";

export const metadata: Metadata = { title: "Share pages", robots: { index: false } };

export default async function SharePagesPage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  if (team.role === "member") redirect("/dashboard/team-members"); // the admin's to change
  const ws = team.workspace;
  // As they are now: share pages may remember them for a minute, but not the page that changes them.
  getHideBadge.clear(team.ownerId);
  getCaptionsOff.clear(team.ownerId);
  // Hiding our name is paid; free accounts see the switch, and turning it off opens the upgrade popup.
  const [hidden, captions, domain, library] = await Promise.all([
    lockOf(await ownerAccess(team.ownerId), "hideBadge") ? false : getHideBadge(team.ownerId).catch(() => false),
    (ws?.worker_version ?? AI_VERSION) >= AI_VERSION && writesCaptions(team.ownerId),
    getDomain(team.ownerId).catch(() => null),
    ws ? libraryOf(ws) : { videos: [] },
  ]);
  // The preview is their own newest video (the ones they recorded have no "recorded by").
  const newest = library.videos.filter((v) => v.ready && !isScreenshot(v) && !v.recordedBy).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))[0];
  return (
    <>
      <Section title="What people see">
        <BadgeSetting
          org={team.ownerId}
          initialHidden={hidden}
          video={ws && newest ? { title: newest.title || "Untitled recording", thumb: `${mediaBase(ws, newest.id, newest)}/${videoFileNames(newest.thumbnail).thumbSmall}` } : null}
        >
          <CaptionsSetting org={team.ownerId} initialOn={captions} />
        </BadgeSetting>
      </Section>
      <Section title="Your own domain" note="Links like videos.yourcompany.com/abc instead of showthrough.com.">
        <DomainSetting org={team.ownerId} initial={domain} target={DOMAIN_TARGET} />
      </Section>
    </>
  );
}

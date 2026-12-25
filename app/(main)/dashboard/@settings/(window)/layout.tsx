import { SettingsWindow } from "@/components/app/settings-window";
import { requireSession } from "@/lib/session";
import { getTeamContext } from "@/lib/team";

// Every section of settings opens inside this one window (lib/settings-pages.ts).
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  return <SettingsWindow member={team.role === "member"}>{children}</SettingsWindow>;
}

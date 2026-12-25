import type { IconName } from "@/components/app/icon";

// Settings opens as one window over the dashboard (app/(main)/dashboard/@settings). Each section
// has its own address. Most are the addresses the old pages had, because emails, checkout, the Mac
// app and the Chrome extension already use them: the extension only listens on /dashboard/profile*
// and /dashboard/team*, which is why Members is "team-members".

export type SettingsSection = { href: string; label: string; icon: IconName; group: "You" | "Organization"; adminOnly?: boolean };

export const SETTINGS: SettingsSection[] = [
  { href: "/dashboard/profile", label: "Profile", icon: "circle-user-round", group: "You" },
  { href: "/dashboard/general", label: "General", icon: "building-2", group: "Organization", adminOnly: true },
  { href: "/dashboard/team-members", label: "Members", icon: "users", group: "Organization" },
  { href: "/dashboard/share-pages", label: "Share pages", icon: "globe", group: "Organization", adminOnly: true },
  { href: "/dashboard/usage", label: "Storage", icon: "database", group: "Organization", adminOnly: true },
  { href: "/dashboard/billing", label: "Billing", icon: "credit-card", group: "Organization" },
  { href: "/dashboard/mac", label: "Apps", icon: "monitor-smartphone", group: "Organization" },
];

/** The list of sections by itself: how settings starts on a phone. */
export const SETTINGS_HOME = "/dashboard/settings";

export const isSettings = (pathname: string) => pathname === SETTINGS_HOME || SETTINGS.some((s) => s.href === pathname);

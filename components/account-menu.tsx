"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { resetAnalytics } from "@/components/analytics";
import { Icon } from "@/components/app/icon";
import { Face } from "@/components/app/ui";
import { setTheme, useTheme } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";

/** Signs out and goes to the website's front page. Shared by the menu below and Settings, Profile. */
export function useSignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    await authClient.signOut();
    resetAnalytics();
    router.push("/");
    router.refresh();
  }
  return { busy, signOut };
}

/** You, at the bottom of the sidebar. Pressing your name opens settings, the theme and sign out. */
export function AccountMenu({ name, email, image }: { name: string; email: string; image?: string | null }) {
  const router = useRouter();
  const theme = useTheme();
  const { busy, signOut } = useSignOut();
  const other = theme === "dark" ? "light" : "dark";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id="account"
        className="flex h-11 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-control px-2 text-left font-medium transition-colors duration-75 hover:bg-sunken/60 data-popup-open:bg-sunken"
      >
        <Face name={name} image={image} />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <Icon name="chevrons-up-down" size={14} className="text-faint" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" sideOffset={6} className="w-62">
        <div className="flex items-center gap-2.5 p-2">
          <Face name={name} image={image} size="lg" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{name}</span>
            <span className="block truncate text-small text-muted">{email}</span>
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/dashboard/profile")}>
          <Icon name="settings" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme(other)}>
          <Icon name={other === "dark" ? "moon" : "sun"} />
          {other === "dark" ? "Dark theme" : "Light theme"}
        </DropdownMenuItem>
        <DropdownMenuLinkItem href="/guide" target="_blank">
          <Icon name="book-open" />
          Guide
        </DropdownMenuLinkItem>
        <DropdownMenuLinkItem href="/support" target="_blank">
          <Icon name="life-buoy" />
          Get help
        </DropdownMenuLinkItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} disabled={busy}>
          <Icon name="log-out" />
          {busy ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

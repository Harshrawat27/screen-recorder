"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { Icon } from "@/components/app/icon";
import { usePlace } from "@/components/app/nav";
import { iconBtn } from "@/components/app/ui";
import { SETTINGS, SETTINGS_HOME, type SettingsSection } from "@/lib/settings-pages";

const GROUPS = ["You", "Organization"] as const;

/**
 * Settings: one window over whatever was open. Sections on the left, the open one on the right,
 * and only that part scrolls. On a phone it fills the screen: the list first, then one section
 * with a way back. Closing it returns to the page it was opened over.
 */
export function SettingsWindow({ member, children }: { member: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const place = usePlace();
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const sections = SETTINGS.filter((s) => !(member && s.adminOnly));
  const home = pathname === SETTINGS_HOME;
  const current = sections.find((s) => s.href === pathname);
  const close = useCallback(() => router.replace(place, { scroll: false }), [router, place]);

  // The page behind doesn't scroll while this is open, and keeps its width without a scrollbar.
  useEffect(() => {
    const { style } = document.documentElement;
    const bar = window.innerWidth - document.documentElement.clientWidth;
    style.overflow = "hidden";
    if (bar) style.paddingRight = `${bar}px`;
    panel.current?.focus({ preventScroll: true });
    return () => {
      style.overflow = "";
      style.paddingRight = "";
      document.getElementById("account")?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A dialog, menu or popover on top handles Escape itself.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[data-slot="dialog-content"][data-open], [data-slot="dropdown-menu-content"][data-open]')) return;
      close();
    };
    // Before the dialog on top sees it, so what's open is still open when this looks.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [close]);

  // The list by itself is for phones; on a bigger screen the first section opens beside it.
  useEffect(() => {
    if (home && window.matchMedia("(min-width: 768px)").matches) router.replace(SETTINGS[0].href, { scroll: false });
  }, [home, router]);

  return (
    <div className="fixed inset-0 z-40 grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center bg-[rgb(14_14_14/0.48)] md:p-6" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        tabIndex={-1}
        className="settings-in flex h-full w-full flex-col overflow-hidden bg-surface outline-none! md:h-[760px] md:max-h-full md:max-w-[1000px] md:flex-row md:rounded-dialog md:shadow-dialog"
      >
        <nav
          aria-label="Settings sections"
          className={`shrink-0 overflow-y-auto bg-ground md:block md:w-[216px] md:border-r md:border-line md:px-2.5 md:pb-2.5 ${home ? "flex-1 px-4 pb-8" : "hidden"}`}
        >
          <div className="-mx-4 flex h-14 items-center border-b border-line bg-surface pl-4 pr-2 md:mx-0 md:border-0 md:bg-transparent md:pl-2">
            <p className="flex-1 text-heading font-semibold">Settings</p>
            <button type="button" onClick={close} aria-label="Close settings" className={iconBtn("lg", "md:hidden!")}>
              <Icon name="x" size={20} />
            </button>
          </div>
          {GROUPS.map((group, i) => (
            <div key={group}>
              <p className={`mt-5 flex h-7 items-center pl-2 text-small font-medium text-faint ${i ? "" : "md:mt-0"}`}>{group}</p>
              <div className="flex flex-col divide-y divide-line rounded-card bg-surface md:gap-0.5 md:divide-y-0 md:bg-transparent">
                {sections.filter((s) => s.group === group).map((s) => <SectionLink key={s.href} section={s} on={s === current} />)}
              </div>
            </div>
          ))}
        </nav>

        <div className={`min-h-0 min-w-0 flex-1 flex-col ${home ? "hidden md:flex" : "flex"}`}>
          <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line pl-2 pr-2 md:pl-8 md:pr-3">
            <Link href={SETTINGS_HOME} replace scroll={false} aria-label="Back to settings" className={iconBtn("lg", "md:hidden!")}>
              <Icon name="chevron-left" size={22} />
            </Link>
            <h1 className="min-w-0 flex-1 truncate text-heading">{current?.label ?? "Settings"}</h1>
            <button type="button" onClick={close} aria-label="Close settings" className={iconBtn("md", "max-md:size-11!")}>
              <Icon name="x" size={18} />
            </button>
          </header>
          <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-6 md:px-8 md:pb-8">
            <div className="flex flex-col gap-8">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionLink({ section, on }: { section: SettingsSection; on: boolean }) {
  return (
    <Link
      href={section.href}
      replace
      scroll={false}
      aria-current={on ? "page" : undefined}
      className={`flex h-12 items-center gap-3 rounded-control px-3 font-medium md:h-8 md:gap-2.5 md:px-2 ${on ? "md:bg-sunken md:text-text" : "md:text-muted md:hover:bg-sunken/60"}`}
    >
      <Icon name={section.icon} />
      {section.label}
      <Icon name="chevron-right" className="ml-auto text-faint md:hidden" />
    </Link>
  );
}

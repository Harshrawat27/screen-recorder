"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/** The theme showing now. */
export const useTheme = () => useSyncExternalStore(subscribe, read, () => "light" as Theme);

/** Switches the theme and remembers it. "system" forgets the choice and follows the computer again. */
export function setTheme(next: Theme | "system") {
  const system = next === "system";
  document.documentElement.dataset.theme = system ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : next;
  try {
    if (system) localStorage.removeItem("theme");
    else localStorage.setItem("theme", next);
  } catch {
    // Storage blocked: the cookie below still remembers it.
  }
  // Also a cookie, read by the script in app/root-shell.tsx if localStorage isn't available.
  document.cookie = `theme=${system ? "" : next}; path=/; max-age=${system ? 0 : 31536000}; samesite=lax`;
}

export function ThemeToggle() {
  const theme = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  const toggle = () => setTheme(next);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      className="grid size-11 place-items-center rounded-control text-muted hover:bg-sunken hover:text-text"
    >
      {theme === "dark" ? (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-[18px]">
          <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M4.7 15.3L6 14M14 6l1.3-1.3"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-[18px]">
          <path d="M16.5 12.2A6.8 6.8 0 017.8 3.5a6.8 6.8 0 108.7 8.7z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

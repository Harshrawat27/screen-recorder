"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/app/icon";

// One short message at the bottom of the window, with at most one thing to do. It goes by itself.

type Message = { id: number; text: string; action?: { label: string; icon?: IconName; run: () => void } };

let now: Message | null = null;
let count = 0;
const listeners = new Set<() => void>();
const set = (next: Message | null) => {
  now = next;
  listeners.forEach((listener) => listener());
};

export const toast = (text: string, action?: Message["action"]) => set({ id: ++count, text, action });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** `tabs`: phones have a bar at the bottom of the page, and it stays above that. */
export function Toaster({ tabs = false }: { tabs?: boolean }) {
  const message = useSyncExternalStore(subscribe, () => now, () => null);
  return (
    <div role="status" className={`pointer-events-none fixed inset-x-4 z-[210] flex justify-center ${tabs ? "bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-7" : "bottom-7"}`}>
      {message && <Bar key={message.id} {...message} />}
    </div>
  );
}

function Bar({ text, action }: Message) {
  // Stays while someone is on it.
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(() => set(null), action ? 8000 : 4000);
    return () => window.clearTimeout(timer);
  }, [held, action]);
  return (
    <div
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-card bg-[#161616] py-1 pl-4 pr-4 text-white shadow-pop ring-1 ring-white/10 has-[button]:pr-1.5"
    >
      <span className="min-w-0 truncate">{text}</span>
      {action && (
        <button
          type="button"
          onClick={() => {
            action.run();
            set(null);
          }}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-control px-2.5 font-medium hover:bg-white/12 focus-visible:outline-white!"
        >
          {action.icon && <Icon name={action.icon} />}
          {action.label}
        </button>
      )}
    </div>
  );
}

export const copyFolderLink = (space: string, id: string) => navigator.clipboard?.writeText(`${window.location.origin}/f/${space}/${id}`).catch(() => {});
/** Right after adding people: no emails are sent, so the link has to be. */
export const toastSendLink = (space: string, id: string) =>
  toast("Saved. Now send them the link", {
    label: "Copy link",
    icon: "link",
    run: () => {
      void copyFolderLink(space, id);
      window.setTimeout(() => toast("Link copied"), 0);
    },
  });

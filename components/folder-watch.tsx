"use client";

import { useRef } from "react";
import { Icon } from "@/components/app/icon";
import { useReady } from "@/components/app/ready";
import { Badge, btn, iconBtn, input, radio } from "@/components/app/ui";
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PASSWORD_MAX, PASSWORD_MIN, type WatchChoice, addEntries } from "@/lib/watch";

// Who can open a folder: the same choices as "Who can watch" (components/watch-dialog.tsx), small enough
// for the folder's popup. And the question before a video, or a folder with videos in it, gets a lock.

export type Opening = {
  access: WatchChoice;
  /** Typed now. */
  password: string;
  /** There's one already, and it stays. */
  kept: boolean;
  list: string[];
  /** Still in the field for people. */
  entry: string;
};
export const ANYONE: Opening = { access: "link", password: "", kept: false, list: [], entry: "" };
/** What to open on, for someone who pressed it before updating or paying. */
export type OpenStart = WatchChoice | "password";
export type OpenProblem = { at: "password" | "list"; text: string };
export type Rules = { access: WatchChoice; list?: string[]; password?: string | null };

/** What to save, null when nothing changed, or what's wrong with it. */
export function rulesToSave(now: Opening, before: Opening): Rules | null | OpenProblem {
  const { access, password, kept } = now;
  if (access === "people") {
    const added = addEntries(now.list, now.entry);
    if ("error" in added) return { at: "list", text: added.error };
    const same = before.access === access && [...before.list].sort().join() === [...added.list].sort().join();
    return same ? null : { access, list: added.list };
  }
  if (access === "team") return before.access === access ? null : { access };
  if (password && password.length < PASSWORD_MIN) return { at: "password", text: `Use at least ${PASSWORD_MIN} characters.` };
  if (password) return { access, password };
  if (kept) return before.access === access ? null : { access };
  return before.access === access && !before.kept ? null : { access, password: null };
}

const tall = "max-sm:h-11! max-sm:text-base!";

/** `id`: the folder's, to come back to its popup after an update or a payment. */
export function OpenField({ id, value, problem, onChange, onStop }: { id: string | null; value: Opening; problem: OpenProblem | null; onChange: (patch: Partial<Opening>) => void; onStop: () => void }) {
  const { ready, lockOf } = useReady();
  const field = useRef<HTMLInputElement>(null);
  // Once it's allowed, it isn't asked again with every letter.
  const allowed = useRef(false);
  const lock = lockOf("folderLock");
  const need = (start: OpenStart, apply: () => void) => {
    if (allowed.current) return apply();
    ready(
      "folderLock",
      () => {
        allowed.current = true;
        apply();
      },
      { as: `folder:${id ?? "new"}:${start}`, onStop },
    );
  };
  const badge = <Badge tone="line">Team</Badge>;
  const wrong = (at: OpenProblem["at"]) =>
    problem?.at === at && (
      <p role="alert" className="mt-1.5 text-small text-danger">
        {problem.text}
      </p>
    );
  const add = () => {
    if (!value.entry.trim()) return;
    const added = addEntries(value.list, value.entry);
    if ("list" in added) onChange({ list: added.list, entry: "" });
  };

  const row = (access: WatchChoice, name: string, more?: React.ReactNode) => (
    <div>
      <label className="flex min-h-10 cursor-pointer items-center gap-3 px-3 max-sm:min-h-11">
        <input
          type="radio"
          name="who-can-open"
          checked={value.access === access}
          onChange={() => (access === "link" ? onChange({ access }) : need(access, () => onChange({ access })))}
          className={radio}
        />
        <span className="flex-1">{name}</span>
        {lock && access !== "link" && badge}
      </label>
      {value.access === access && more && <div className="pb-3 pl-[42px] pr-3 pt-0.5">{more}</div>}
    </div>
  );

  const passwordField = value.kept ? (
    <div className="flex items-center gap-2">
      <input type="text" readOnly aria-label="Password" value="••••••••••" className={input(tall)} />
      {!lock && (
        <button
          type="button"
          onClick={() => {
            onChange({ kept: false });
            window.setTimeout(() => field.current?.focus(), 0);
          }}
          className={btn("secondary", "md", "max-sm:h-11!")}
        >
          Change
        </button>
      )}
      <button type="button" onClick={() => onChange({ kept: false, password: "" })} aria-label="Remove password" title="Remove password" className={iconBtn("md", "max-sm:size-11!")}>
        <Icon name="x" />
      </button>
    </div>
  ) : (
    <div className="relative">
      <input
        ref={field}
        type="text"
        aria-label="Password"
        aria-invalid={problem?.at === "password"}
        placeholder="Password, if you want one"
        value={value.password}
        maxLength={PASSWORD_MAX}
        // It's for other people: the browser shouldn't offer or save one of theirs.
        autoComplete="new-password"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => {
          const password = e.target.value;
          need("password", () => onChange({ password }));
        }}
        className={input(`${tall} ${lock ? "pr-16!" : ""}`)}
      />
      {lock && <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center">{badge}</span>}
    </div>
  );

  const people = (
    <>
      {value.list.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {value.list.map((item) => (
            <li key={item} className="flex h-7 min-w-0 max-w-full items-center gap-1 rounded-[6px] bg-sunken pl-2 text-small font-medium max-sm:h-9">
              <span className="truncate" title={item}>
                {item}
              </span>
              <button
                type="button"
                onClick={() => need("people", () => onChange({ list: value.list.filter((x) => x !== item) }))}
                aria-label={`Remove ${item}`}
                title="Remove"
                className="grid h-full w-7 shrink-0 cursor-pointer place-items-center rounded-[6px] text-muted hover:text-text max-sm:w-9"
              >
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        type="text"
        inputMode="email"
        aria-label="Email or company"
        aria-invalid={problem?.at === "list"}
        placeholder="Email or @company.com"
        value={value.entry}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={Boolean(lock)}
        onChange={(e) => onChange({ entry: e.target.value })}
        onKeyDown={(e) => {
          if ((e.key !== "Enter" && e.key !== ",") || !value.entry.trim()) return;
          e.preventDefault(); // adds, doesn't save
          const added = addEntries(value.list, value.entry);
          if ("list" in added) onChange({ list: added.list, entry: "" });
          else e.currentTarget.form?.requestSubmit(); // says what's wrong with it
        }}
        onBlur={add}
        className={input(tall)}
      />
    </>
  );

  return (
    <div role="radiogroup" aria-label="Who can open it">
      <p className="mb-2 font-medium">Who can open it</p>
      <div className="divide-y divide-line rounded-card border border-line-strong">
        {row(
          "link",
          "Anyone with the link",
          <>
            {passwordField}
            {wrong("password")}
          </>,
        )}
        {row("team", "My team")}
        {row(
          "people",
          "Only people I add",
          <>
            {people}
            {wrong("list")}
          </>,
        )}
      </div>
    </div>
  );
}

type Locked = { name: string; access?: WatchChoice | null; hasPassword?: boolean };

/** Moving a video into a folder that isn't open to everyone. `open`: its own link still is. */
export function MoveAsk({ folder, open, busy, onAnswer }: { folder: Locked; open: boolean; busy: boolean; onAnswer: (keep: boolean) => void }) {
  const who = folder.access === "people" ? `Only people you added can open ${folder.name}.` : folder.access === "team" ? `Only your team can open ${folder.name}.` : `${folder.name} has a password.`;
  const then = !open ? "This video follows that from now on." : folder.hasPassword ? "If you already sent this video’s link, it asks for the password too." : "If you already sent this video’s link, it stops working for everyone else.";
  return <Ask title={`Add to ${folder.name}?`} text={`${who} ${then}`} keep={open ? "Keep its link open" : null} yes={busy ? "Adding…" : "Add"} busy={busy} onAnswer={onAnswer} />;
}

/** Locking a folder that has videos nobody chose anything for. */
export function LockAsk({ folder, videos, busy, onAnswer }: { folder: Locked; videos: number; busy: boolean; onAnswer: (keep: boolean) => void }) {
  const one = videos === 1;
  const all = `${folder.name} and its ${one ? "video" : `${videos} videos`}`;
  const text =
    folder.access === "link"
      ? `The password is for ${all}. If you already sent ${one ? "its link, it asks" : "their links, they ask"} for it too.`
      : `Only ${folder.access === "team" ? "your team" : "people you added"} can open ${all}. If you already sent ${one ? "its link, it stops" : "their links, they stop"} working for everyone else.`;
  return <Ask title={`Lock ${folder.name}?`} text={text} keep={one ? "Keep its link open" : "Keep their links open"} yes={busy ? "Saving…" : "Lock"} busy={busy} onAnswer={onAnswer} />;
}

function Ask({ title, text, keep, yes, busy, onAnswer }: { title: string; text: string; keep: string | null; yes: string; busy: boolean; onAnswer: (keep: boolean) => void }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle className="line-clamp-2 break-words">{title}</DialogTitle>
        <DialogDescription className="break-words">{text}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        {keep && (
          <button type="button" onClick={() => onAnswer(true)} disabled={busy} className={btn("quiet", "md", "sm:-ml-3 sm:mr-auto")}>
            {keep}
          </button>
        )}
        <DialogClose disabled={busy} className={btn("quiet")}>
          Cancel
        </DialogClose>
        <button type="button" onClick={() => onAnswer(false)} disabled={busy} className={btn("primary")}>
          {yes}
        </button>
      </DialogFooter>
    </>
  );
}

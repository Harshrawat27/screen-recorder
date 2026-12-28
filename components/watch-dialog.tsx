"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { useReady } from "@/components/app/ready";
import { Switch } from "@/components/app/switch";
import { toastSendLink } from "@/components/app/toast";
import { Badge, Face, btn, iconBtn, input, radio } from "@/components/app/ui";
import { LockAsk } from "@/components/folder-watch";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { forgetEmailPreview } from "@/lib/email-preview";
import type { Lock } from "@/lib/plan";
import { PASSWORD_MAX, PASSWORD_MIN, type WatchChoice, addEntries, isLocked, watchLabel } from "@/lib/watch";

type Person = { name: string; email: string; image: string | null };
type Choice = WatchChoice | "folder";
/** What GET /api/v/<space>/<id>/access answers, and /api/folders/<id>/access for a folder. */
type Settings = {
  /** "folder": nothing chosen for the video itself, so whoever can open its folder. */
  access: Choice;
  /** The folder it's in, if it can follow it (version 12). */
  folder: { name: string; access: WatchChoice; hasPassword: boolean } | null;
  hasPassword: boolean;
  list: string[];
  /** From "Who can see this", before this popup: the teammates who find it, until this is saved. */
  chosen: { name: string; email: string }[] | null;
  always: (Person & { you: boolean })[];
  people: Person[];
  organization: string;
  link: string;
  lock: Lock | null;
  /** Only for a folder: when each person last opened it, by email, and which version of the list this is. */
  opened?: Record<string, number>;
  version?: number;
};
/** What to open on, for someone who pressed it before paying. */
export type WatchStart = WatchChoice | "password";
export type Watched = { access: WatchChoice; hasPassword: boolean };

/**
 * "Who can watch": anyone with the link (with a password or not), the team, or only people on a
 * list. For the admin and whoever recorded the video, in the library and on the video's page.
 *
 * With `folder` (its name) it's "Who can open <name>", for a folder: the same, with who opened it.
 */
export function WatchDialog({ space, id, folder, open, start, onClose, onSaved }: { space: string; id: string; folder?: string; open: boolean; start?: WatchStart; onClose: () => void; onSaved: (watched: Watched) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      {/* On a phone it's the whole screen, with its buttons at the bottom. */}
      <DialogContent flush className="max-sm:h-dvh max-sm:max-h-none! max-sm:w-full! max-sm:max-w-none! max-sm:rounded-none!">
        {open && <Choices space={space} id={id} folder={folder} start={start} busy={busy} setBusy={setBusy} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

const head = "shrink-0 px-6 pb-4 pt-5 max-sm:px-4 max-sm:pb-3.5 max-sm:pt-[18px]";
const body = "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-1 max-sm:px-4";
const foot = "flex shrink-0 items-center gap-2 px-6 pb-6 pt-5 max-sm:border-t max-sm:border-line max-sm:px-4 max-sm:pb-[max(12px,env(safe-area-inset-bottom))] max-sm:pt-3";
const tall = "max-sm:h-11!"; // easier to press on a phone

function openedText(at: number | undefined) {
  if (!at) return "Not opened yet";
  const day = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
  const days = Math.round((day(Date.now()) - day(at)) / 86_400_000);
  return `Opened it ${days <= 0 ? "today" : days === 1 ? "yesterday" : new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}

function Choices({ space, id, folder, start, busy, setBusy, onClose, onSaved }: { space: string; id: string; folder?: string; start?: WatchStart; busy: boolean; setBusy: (busy: boolean) => void; onClose: () => void; onSaved: (watched: Watched) => void }) {
  const api = folder ? `/api/folders/${id}/access` : `/api/v/${space}/${id}/access`;
  const heading = folder ? `Who can open ${folder}` : "Who can watch";
  const { ready } = useReady();
  const [now, setNow] = useState<Settings | null>(null);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<Choice>("link");
  const [locked, setLocked] = useState(false); // the password switch
  const [changing, setChanging] = useState(false); // typing a password, not keeping the saved one
  const [password, setPassword] = useState("");
  const [hidden, setHidden] = useState(false);
  const [list, setList] = useState<string[]>([]);
  const [entry, setEntry] = useState("");
  const [problem, setProblem] = useState<{ at: "password" | "list" | "save"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  /** How many videos would be locked with the folder. Asked first. */
  const [asks, setAsks] = useState<number | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    fetch(api, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Settings>) : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (!live) return;
        setNow(data);
        setChoice(data.access);
        setLocked(data.hasPassword);
        setChanging(!data.hasPassword);
        setList(data.chosen ? data.chosen.map((p) => p.email) : data.list);
        if (!start || data.lock) return;
        setChoice(start === "password" ? "link" : start);
        if (start === "password") setLocked(true);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [api, start]);

  const title = (
    <div className={head}>
      <DialogTitle className="line-clamp-2 break-words pr-8">{heading}</DialogTitle>
    </div>
  );
  if (!now) {
    return (
      <>
        {title}
        <div className={body} aria-busy={!failed}>
          {failed ? (
            <p role="alert" className="pb-6 text-muted">
              Your Cloudflare didn&rsquo;t answer just now. Close this and try again in a moment.
            </p>
          ) : (
            <div className="space-y-2 pb-6">
              {[107, 66, 66].map((height, i) => (
                <div key={i} className="animate-pulse rounded-card bg-sunken" style={{ height }} />
              ))}
            </div>
          )}
        </div>
      </>
    );
  }
  const { lock } = now;
  // On a lower plan: the upgrade, in place of this popup. After paying it opens again, on what they pressed.
  const upgrade = (wanted: WatchStart, apply: () => void) => ready(folder ? "folderLock" : "whoCanWatch", apply, { as: `${folder ? "open" : "watch"}:${id}:${wanted}`, onStop: onClose });

  const pick = (value: Choice) => {
    // Without the plan a video can only be opened up. What it's on now stays pressed.
    const apply = () => {
      setProblem(null);
      setChoice(value);
    };
    const opens = value === "link" || (value === "folder" && now.folder && !isLocked(now.folder));
    if (lock && !opens && value !== now.access) return upgrade(value === "folder" ? "people" : value, apply);
    apply();
  };
  const switchPassword = (on: boolean) => {
    const apply = () => {
      setProblem(null);
      setLocked(on);
      if (on && !now.hasPassword) window.setTimeout(() => field.current?.focus(), 0);
    };
    if (on && lock) return upgrade("password", apply);
    apply();
  };

  /** The list with what's still in the field, or null if that isn't an email or a company. */
  function withEntry() {
    const next = addEntries(list, entry);
    if ("list" in next) return next.list;
    setProblem({ at: "list", text: next.error });
    return null;
  }
  function add() {
    const next = withEntry();
    if (!next) return;
    setList(next);
    setEntry("");
    setProblem(null);
  }

  /** `keep`: whether a folder's videos stay open, once that was asked. */
  async function save(keep?: boolean) {
    if (!now || busy) return;
    setProblem(null);
    const people = choice === "people" ? withEntry() : [];
    if (!people) return;
    const typed = choice === "link" && locked && changing;
    if (typed && password.length < PASSWORD_MIN) {
      setProblem({ at: "password", text: `Use at least ${PASSWORD_MIN} characters.` });
      return field.current?.focus();
    }
    const same =
      !now.chosen &&
      choice === now.access &&
      (choice === "team" || choice === "folder" || (choice === "link" ? !typed && locked === now.hasPassword : [...people].sort().join() === [...now.list].sort().join()));
    if (same) return onClose();
    setBusy(true);
    const rules = { access: choice, ...(choice === "people" ? { list: people } : {}), ...(choice !== "link" ? {} : !locked ? { password: null } : typed ? { password } : {}) };
    try {
      const res = await fetch(folder ? `/api/folders/${id}` : api, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(folder ? { watch: { ...rules, version: now.version, keep } } : rules),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<Watched> & { error?: string; plan?: boolean; following?: number; added?: number };
      if (res.status === 402) return onClose(); // the upgrade popup opens by itself
      if (data.error === "asks") return setAsks(data.following ?? 1);
      setAsks(null);
      if (folder) {
        if (!res.ok) throw new Error(data.error === "update_needed" ? "This needs an update first. Reload the page, then try again." : data.error?.includes(" ") ? data.error : "Couldn’t save this. Try again in a moment.");
        onSaved({ access: choice as WatchChoice, hasPassword: choice === "link" && locked });
        onClose();
        // No emails are sent: whoever is new still needs the link.
        if (data.added) toastSendLink(space, id);
        return;
      }
      if (res.status === 409) throw new Error("This needs an update first. Reload the page, then try again.");
      if (!res.ok || !data.access) throw new Error(data.error && data.error.includes(" ") ? data.error : "Couldn’t save this. Try again in a moment.");
      forgetEmailPreview(space, id);
      onSaved({ access: data.access, hasPassword: Boolean(data.hasPassword) });
      onClose();
    } catch (err) {
      setAsks(null);
      setProblem({ at: "save", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    await navigator.clipboard?.writeText(now!.link).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  const teamOnly = <Badge tone="line">Team</Badge>;
  const option = (value: Choice, name: string, note: string, more?: React.ReactNode) => (
    <div className={`rounded-card border ${choice === value ? "border-text ring-1 ring-inset ring-text" : "border-line-strong"}`}>
      <label className="flex cursor-pointer items-start gap-3 p-3.5">
        <input type="radio" name="who-can-watch" checked={choice === value} onChange={() => pick(value)} className={`${radio} mt-px`} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words font-medium">{name}</span>
          <span className="block text-small text-muted">{note}</span>
        </span>
        {lock && value !== "link" && value !== "folder" && teamOnly}
      </label>
      {choice === value && more && <div className="border-t border-line px-3.5 pb-3.5 pt-3">{more}</div>}
    </div>
  );
  const wrong = (at: "password" | "list") =>
    problem?.at === at && (
      <p role="alert" className="mt-1.5 text-small text-danger">
        {problem.text}
      </p>
    );

  const passwordRow = (
    <>
      {lock && !now.hasPassword ? (
        <button type="button" onClick={() => switchPassword(true)} className="flex min-h-6 w-full cursor-pointer items-center gap-3 text-left">
          <Icon name="key-round" className="text-muted" />
          <span className="flex-1 font-medium">Password</span>
          {teamOnly}
        </button>
      ) : (
        <div className="flex min-h-6 items-center gap-3">
          <Icon name="key-round" className="text-muted" />
          <span className="flex-1 font-medium">Password</span>
          <Switch on={locked} onChange={switchPassword} label="Password" />
        </div>
      )}
      {locked && (
        <div className="mt-3 flex gap-2">
          {changing ? (
            <>
              <input
                ref={field}
                type={hidden ? "password" : "text"}
                aria-label="Password"
                aria-invalid={problem?.at === "password"}
                value={password}
                maxLength={PASSWORD_MAX}
                // It's for other people: the browser shouldn't offer or save one of theirs.
                autoComplete="new-password"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => setPassword(e.target.value)}
                className={input(`flex-1 ${tall}`)}
              />
              <button type="button" onClick={() => setHidden(!hidden)} aria-label={hidden ? "Show password" : "Hide password"} title={hidden ? "Show password" : "Hide password"} className={iconBtn("md", "max-sm:size-11!")}>
                <Icon name={hidden ? "eye" : "eye-off"} size={18} />
              </button>
            </>
          ) : (
            <>
              <input type="text" aria-label="Password" readOnly value="••••••••••" className={input(`flex-1 ${tall}`)} />
              {!lock && (
                <button
                  type="button"
                  onClick={() => {
                    setChanging(true);
                    window.setTimeout(() => field.current?.focus(), 0);
                  }}
                  className={btn("secondary", "md", tall)}
                >
                  Change
                </button>
              )}
            </>
          )}
        </div>
      )}
      {locked && wrong("password")}
      {now.chosen && (
        <p className="mt-3 border-t border-line pt-3 text-small text-muted">Until now only the teammates you chose found this video. Once you save, your whole team does.</p>
      )}
    </>
  );

  const known = new Map(now.people.map((p) => [p.email, p]));
  const line = "flex min-h-12 items-center gap-3 py-1.5";
  const peopleRows = (
    <>
      {!lock && (
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="email"
            aria-label="Email or company"
            aria-invalid={problem?.at === "list"}
            placeholder="Email or @company.com"
            value={entry}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => {
              setEntry(e.target.value);
              if (problem?.at === "list") setProblem(null);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !entry.trim()) return;
              e.preventDefault(); // adds, doesn't save
              add();
            }}
            className={input(`flex-1 ${tall}`)}
          />
          <button type="button" onClick={add} disabled={!entry.trim()} className={btn("new", "md", tall)}>
            <Icon name="plus" />
            Add
          </button>
        </div>
      )}
      {wrong("list")}
      <ul className={lock ? "" : "mt-2"}>
        {now.always.map((p) => (
          <li key={p.email} className={line}>
            <Face name={p.name} image={p.image} />
            <span className="min-w-0 flex-1 truncate font-medium">{p.you ? "You" : p.name}</span>
            <span className="pr-1.5 text-small text-muted">Always</span>
          </li>
        ))}
        {list.map((item) => {
          const company = item.startsWith("@");
          const person = known.get(item);
          const name = person?.name ?? item;
          // Someone only just typed in has nothing to say yet.
          const seen = !company && now.opened && now.access === "people" && now.list.includes(item) ? openedText(now.opened[item]) : null;
          const under = company ? "Everyone at this company" : person ? [item, seen].filter(Boolean).join(", ") : seen;
          return (
            <li key={item} className={line}>
              {company ? (
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-[6px] bg-sunken">
                  <Icon name="building-2" size={15} />
                </span>
              ) : (
                <Face name={name} image={person?.image} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{name}</span>
                {under && <span className="block truncate text-small text-muted">{under}</span>}
              </span>
              {!lock && (
                <button type="button" onClick={() => setList(list.filter((x) => x !== item))} aria-label={`Remove ${name}`} title="Remove" className={iconBtn("sm")}>
                  <Icon name="x" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="flex min-h-0 grow flex-col"
    >
      {title}
      <div className={body}>
        <div role="radiogroup" aria-label={heading} className="space-y-2">
          {now.folder && option("folder", `Same as ${now.folder.name}`, watchLabel(now.folder).text)}
          {option("link", "Anyone with the link", "No account needed", passwordRow)}
          {option("team", "My team", `Everyone in ${now.organization}`)}
          {option("people", "Only people I add", "By email, or a whole company", peopleRows)}
        </div>
        {lock && (now.access === "folder" ? now.folder && isLocked(now.folder) : now.access !== "link" || now.hasPassword) && (
          <p className="mt-3 text-small text-muted">This {folder ? "folder" : "video"} stays as it is. Without the Team plan you can only open it to anyone with the link.</p>
        )}
        {problem?.at === "save" && (
          <p role="alert" className="mt-3 text-small text-danger">
            {problem.text}
          </p>
        )}
      </div>
      <div className={foot}>
        <button type="button" onClick={copy} className={btn("quiet", "md", "mr-auto -ml-3 max-sm:m-0 max-sm:h-11 max-sm:flex-1 max-sm:raised-line max-sm:border max-sm:border-line-strong max-sm:bg-surface")}>
          <Icon name={copied ? "check" : "link"} />
          {copied ? "Copied" : "Copy link"}
        </button>
        <DialogClose className={btn("quiet", "md", "max-sm:hidden!")} disabled={busy}>
          Cancel
        </DialogClose>
        <button type="submit" disabled={busy} className={btn("primary", "md", "max-sm:h-11 max-sm:flex-1")}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {folder && (
        <Dialog open={asks !== null} onOpenChange={(next) => !next && !busy && setAsks(null)}>
          <DialogContent over>
            <LockAsk folder={{ name: folder, access: choice as WatchChoice }} videos={asks ?? 1} busy={busy} onAnswer={(keep) => void save(keep)} />
          </DialogContent>
        </Dialog>
      )}
    </form>
  );
}

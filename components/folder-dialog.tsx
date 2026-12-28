"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useLogoDrop } from "@/components/app/logo";
import { btn, input } from "@/components/app/ui";
import { type Draft, LoadingFields, LogoField, PagePreview, PlanNeeded, ShowField, ThemeField, body, draftOf, foot, head, keepLogo } from "@/components/page-look";
import { FolderMark, PageLogo } from "@/components/page-logo";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FOLDER_COLORS, type LookChoice, OUR_LOOK, PARTS, type PageLogo as Logo, choiceFor, followsAll, lookOn, schemeOf, themeVars } from "@/lib/page-theme";

// "New folder" and "Folder settings", for the admin: the name, and how the pages of the videos inside
// look. Only the name is needed. Every video in the folder follows it, until it's changed in its own
// "Customize page" (components/page-look.tsx). Saved by /api/folders.

export type EditedFolder = { id: string; name: string };
type Logos = { logos: Logo[]; organizationLogo: string | null };
type Saved = Logos & { choice: LookChoice; logo: Logo | null };

const NAME_MAX = 80;
const DEFAULT = draftOf(OUR_LOOK, FOLDER_COLORS);
const WRONG = "Something went wrong. Please try again.";

/** `folder`: the one to change, or null for a new one. */
export function FolderDialog({ folder, space, open, onClose, onDelete }: { folder: EditedFolder | null; space: string; open: boolean; onClose: () => void; onDelete?: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      {/* On a phone it's the whole screen, with its buttons at the bottom. */}
      <DialogContent flush className="max-w-[800px]! max-sm:h-dvh max-sm:max-h-none! max-sm:w-full! max-sm:max-w-none! max-sm:rounded-none!">
        {open && <Fields folder={folder} space={space} busy={busy} setBusy={setBusy} onClose={onClose} onDelete={onDelete} />}
      </DialogContent>
    </Dialog>
  );
}

function Fields({ folder, space, busy, setBusy, onClose, onDelete }: { folder: EditedFolder | null; space: string; busy: boolean; setBusy: (busy: boolean) => void; onClose: () => void; onDelete?: () => void }) {
  const router = useRouter();
  const address = folder ? `/api/folders/${folder.id}` : `/api/page-logos?space=${space}`;
  // A new folder can be filled in straight away: only the logos used before are still on their way.
  const [now, setNow] = useState<Logos | null>(folder ? null : { logos: [], organizationLogo: null });
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState(folder?.name ?? "");
  const [draft, setDraft] = useState<Draft>(DEFAULT);
  const [before, setBefore] = useState<{ look: Draft; choice: LookChoice } | null>(null);
  // Whether their colors are worth keeping while our theme is on.
  const [mixed, setMixed] = useState(false);
  const [problem, setProblem] = useState("");
  const clean = name.replace(/\s+/g, " ").trim();
  const change = (patch: Partial<Draft>) => {
    setProblem("");
    setDraft((d) => ({ ...d, ...patch }));
  };

  const changing = Boolean(folder);
  useEffect(() => {
    let live = true;
    fetch(address, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Logos & Partial<Saved>>) : Promise.reject(new Error(String(res.status)))))
      .then(({ choice, logo, ...logos }) => {
        if (!live) return;
        setNow(logos);
        if (!choice) return;
        const look = draftOf(lookOn(OUR_LOOK, choice, logo ?? null), choice.colors ?? FOLDER_COLORS);
        setMixed(Boolean(choice.colors));
        setBefore({ look, choice });
        setDraft(look);
      })
      .catch(() => live && changing && setFailed(true));
    return () => {
      live = false;
    };
  }, [address, changing]);

  // Closes once the page behind has the new name and logo, so it never shows the old ones again.
  const [refreshing, refresh] = useTransition();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved || refreshing) return;
    setBusy(false);
    onClose();
  }, [saved, refreshing, setBusy, onClose]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!now || !clean || busy) return;
    setBusy(true);
    setProblem("");
    try {
      const logo = await keepLogo(space, draft.logo);
      setDraft((d) => ({ ...d, logo }));
      const look = choiceFor({ ...draft, logo }, DEFAULT, before, mixed);
      const { folder: made } = await send(
        folder ? `/api/folders/${folder.id}` : "/api/folders",
        folder ? "PATCH" : "POST",
        // A folder without any choices saves nothing more than its name.
        { ...(clean !== folder?.name && { name: clean }), ...((folder || !followsAll(look) || look.colors) && { look }) },
      );
      setSaved(true);
      refresh(() => {
        if (made) router.push(`/dashboard/folders/${made.id}`);
        router.refresh();
      });
    } catch (err) {
      setBusy(false);
      if (err instanceof PlanNeeded) return onClose(); // the upgrade popup opens by itself
      setProblem((err as Error).message);
    }
  }

  const dropped = useRef<((file: File) => void) | null>(null);
  const { over, area } = useLogoDrop((file) => dropped.current?.(file));
  const heading = (
    <div className={head}>
      <DialogTitle>{folder ? "Folder settings" : "New folder"}</DialogTitle>
    </div>
  );
  if (!now) {
    return (
      <>
        {heading}
        <div className={body} aria-busy={!failed}>
          {failed ? (
            <p role="alert" className="pb-6 text-muted">
              This didn&rsquo;t load. Close it and try again in a moment.
            </p>
          ) : (
            <LoadingFields heights={[64, 130, 128]} />
          )}
        </div>
      </>
    );
  }

  return (
    <form onSubmit={save} className="flex min-h-0 grow flex-col" {...area}>
      {heading}
      <div className={body}>
        <div className="grid items-start gap-8 pt-0.5 sm:grid-cols-[minmax(0,1fr)_288px]">
          <div className="flex min-w-0 flex-col gap-5">
            <div className="grid gap-x-4 gap-y-5 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="block min-w-0">
                <span className="mb-2 block font-medium">Name</span>
                <input
                  autoFocus={!folder}
                  value={name}
                  maxLength={NAME_MAX}
                  onChange={(e) => {
                    setProblem("");
                    setName(e.target.value);
                  }}
                  placeholder="Client demos"
                  className={input("max-sm:h-11! max-sm:text-base!")}
                />
              </label>
              {/* What's wrong with a file needs the whole width. */}
              <div className={`min-w-0 ${draft.logo ? "sm:max-w-[216px]" : "sm:w-[208px]"} sm:has-[[role=alert]]:col-span-full sm:has-[[role=alert]]:w-auto sm:has-[[role=alert]]:max-w-none`}>
                <LogoField logo={draft.logo} earlier={now.logos.slice(0, 3)} organizationLogo={now.organizationLogo} over={over} takeRef={dropped} box={{ width: 92, height: 32 }} onChange={(logo) => change({ logo })} />
              </div>
            </div>
            <ThemeField
              name="Theme of its video pages"
              draft={draft}
              onChange={(patch) => {
                if (patch.colors) setMixed(true);
                change(patch);
              }}
            />
            <ShowField name="Show on its video pages" parts={PARTS} show={draft.show} onChange={(show) => change({ show })} />
          </div>
          <div className="max-sm:hidden sm:sticky sm:top-0.5">
            <p className="mb-2 font-medium">Shared folder</p>
            <FolderPreview draft={draft} name={clean || "New folder"} />
            <p className="mb-2 mt-5 font-medium">Its video pages</p>
            <PagePreview draft={draft} title="Homepage feedback" poster={null} shot={false} />
          </div>
        </div>
      </div>
      {problem && (
        <p role="alert" className="shrink-0 px-6 pt-4 text-small text-danger max-sm:px-4 max-sm:pb-3 max-sm:pt-0">
          {problem}
        </p>
      )}
      <div className={foot}>
        {onDelete && (
          <button type="button" onClick={onDelete} disabled={busy} className={btn("quiet", "md", "-ml-3 text-danger! max-sm:h-11!")}>
            Delete folder
          </button>
        )}
        <DialogClose disabled={busy} className={btn("quiet", "md", "ml-auto max-sm:hidden!")}>
          Cancel
        </DialogClose>
        <button type="submit" disabled={!clean || busy} className={btn("primary", "md", `max-sm:h-11! ${folder ? "max-sm:ml-auto max-sm:min-w-36" : "max-sm:flex-1"}`)}>
          {busy ? (folder ? "Saving…" : "Creating…") : folder ? "Save" : "Create folder"}
        </button>
      </div>
    </form>
  );
}

async function send(url: string, method: string, data: unknown): Promise<{ folder?: { id: string } }> {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) }).catch(() => null);
  if (res?.status === 402) throw new PlanNeeded();
  const answer = (await res?.json().catch(() => ({}))) as { error?: string; folder?: { id: string } };
  // The server names what's wrong with a word, or says it in a sentence.
  if (!res?.ok) throw new Error(answer?.error?.includes(" ") ? answer.error : WRONG);
  return answer;
}

/** A small drawing of the page its link opens. */
function FolderPreview({ draft: { logo, own, colors }, name }: { draft: Draft; name: string }) {
  return (
    <div
      role="img"
      aria-label="The shared folder, small"
      style={own ? { ...themeVars(colors), colorScheme: schemeOf(colors) } : undefined}
      className="select-none overflow-hidden rounded-card bg-canvas text-text shadow-[0_0_0_1px_var(--line-strong)]"
    >
      <div className="flex items-center gap-2 px-3 pb-2.5 pt-3 font-semibold">
        {logo ? <PageLogo logo={logo} colors={own ? colors : null} box={{ width: 96, height: 20 }} className="shrink-0" /> : <FolderMark name={name} />}
        <span className="truncate">{name}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 px-3 pb-3.5">
        {[0, 1, 2].map((i) => (
          <span key={i}>
            <span className="block aspect-video rounded-[4px] bg-[color-mix(in_srgb,var(--text)_16%,transparent)]" />
            <span className="mt-1.5 block h-1 w-[70%] rounded-full bg-[color-mix(in_srgb,var(--text)_32%,transparent)]" />
          </span>
        ))}
      </div>
    </div>
  );
}

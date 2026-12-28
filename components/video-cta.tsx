"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/app/icon";
import { useContinue, useReady } from "@/components/app/ready";
import { Badge, btn, iconBtn, input } from "@/components/app/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useVideoDownload } from "@/components/video-download";
import Link from "next/link";
import { type Cta, CTA_LABEL_MAX, CTA_MAX, cleanButtons } from "@/lib/cta";
import { openUpgrade } from "@/components/upgrade";
import { EmailDialog } from "@/components/email-dialog";
import { EmbedDialog } from "@/components/embed-dialog";
import { PageLookDialog } from "@/components/page-look";
import { prepareEmailPreview } from "@/lib/email-preview";

// The call-to-action buttons under a shared video, which the owner adds and changes right on the
// page, and the owner's tools for the video (in the share page's top bar).

type Row = Cta & { key: number };
let nextKey = 0;
const row = (b: Cta = { label: "", url: "" }): Row => ({ ...b, key: nextKey++ });

/** Saves a screenshot under its title. */
async function saveImage(image: string) {
  try {
    const res = await fetch(image, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const url = URL.createObjectURL(await res.blob());
    const name = document.title.replace(/\s*\|\s*Showthrough\s*$/, "").replace(/[\\/:*?"<>|]+/g, " ").trim() || "Screenshot";
    const a = Object.assign(document.createElement("a"), { href: url, download: `${name}.png` });
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    window.open(image, "_blank", "noopener");
  }
}

export type CtaState = { buttons: Cta[]; isOwner: boolean; enabled: boolean; loaded: boolean };

/** The video's buttons and whether the viewer may edit them, loaded once for the page. */
export function useCta(space: string, id: string) {
  const [state, setState] = useState<CtaState>({ buttons: [], isOwner: false, enabled: false, loaded: false });
  const api = `/api/v/${space}/${id}/cta`;
  useEffect(() => {
    let live = true;
    fetch(api)
      .then((res) => res.json())
      .then(
        (data: { buttons?: Cta[]; isOwner?: boolean; enabled?: boolean }) =>
          live && setState({ buttons: data.buttons ?? [], isOwner: Boolean(data.isOwner), enabled: Boolean(data.enabled), loaded: true }),
      )
      .catch(() => live && setState((s) => ({ ...s, loaded: true })));
    return () => {
      live = false;
    };
  }, [api]);
  return { ...state, api, setButtons: (buttons: Cta[]) => setState((s) => ({ ...s, buttons })) };
}
export type CtaHandle = ReturnType<typeof useCta>;

/** The buttons under the video. The owner adds and changes them here. `aside`: larger, on the right of the title. */
export function CtaButtons({ cta, owner, aside = false }: { cta: CtaHandle; owner: boolean; aside?: boolean }) {
  const [editing, setEditing] = useState(false);
  const { buttons } = cta;
  const canEdit = owner && cta.loaded && cta.isOwner;
  // Buttons under videos are on the paid plan: on free, pressing it offers the upgrade.
  const edit = () => (cta.enabled ? setEditing(true) : openUpgrade("cta"));
  if (!buttons.length && !canEdit) return null;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${aside ? "justify-end max-sm:w-full sm:max-w-[60%]" : "mt-4 justify-center"}`}>
      {buttons.map((b, i) => (
        <a key={`${b.url}-${i}`} href={b.url} target="_blank" rel="noopener noreferrer nofollow ugc" title={b.url} className={btn(i === 0 ? "primary" : "secondary", aside ? "lg" : "md", "max-w-full max-sm:h-11 max-sm:w-full")}>
          <span className="truncate">{b.label}</span>
          <Icon name="arrow-up-right" />
        </a>
      ))}
      {canEdit &&
        (buttons.length ? (
          <button type="button" onClick={edit} aria-label="Edit buttons" title="Edit buttons" className={iconBtn()}>
            <Icon name="pencil" />
          </button>
        ) : (
          <button type="button" onClick={edit} className={btn("new")}>
            <Icon name="plus" className="-ml-0.5" />
            Add a button
          </button>
        ))}
      {editing && <CtaEditor cta={cta} onClose={() => setEditing(false)} />}
    </div>
  );
}

/** What whoever recorded it can do, in the share page's top bar: Edit (or Download), and a menu. */
export function OwnerTools({
  space,
  id,
  src,
  title,
  locked,
  finished,
  image,
  downloadLocked,
  editLocked,
  fresh,
  poster,
  lookLocked,
  later,
}: {
  space: string;
  id: string;
  /** The playlist, for downloading it as one MP4. */
  src: string;
  title: string | null;
  /** Not everyone with the link can watch it: its name stays out of the embed code. */
  locked: boolean;
  /** False while its last seconds are still uploading. */
  finished: boolean;
  /** A screenshot: its picture. */
  image: string | null;
  downloadLocked: boolean;
  editLocked: boolean;
  /** Just recorded: get the email preview ready in the background. */
  fresh: boolean;
  /** Its picture, for the small preview in "Customize page". */
  poster: string;
  /** "Customize page" isn't in their plan. */
  lookLocked: boolean;
  later: { saved: boolean; toggle: () => void } | null;
}) {
  const [embed, setEmbed] = useState(false);
  const [email, setEmail] = useState(false);
  const [look, setLook] = useState(false);
  const { ready } = useReady();
  const customize = () => ready("pageLook", () => setLook(true), { as: `look:${id}` });
  useContinue("look", (video) => (video === id ? customize() : false));
  const download = useVideoDownload();
  const prepare = fresh && !image;
  useEffect(() => (prepare ? prepareEmailPreview(space, id) : undefined), [prepare, space, id]);
  const main = btn("secondary", "md", "max-sm:w-9 max-sm:px-0!");
  return (
    <>
      {image ? (
        // Downloading a screenshot is on the paid plan: on free it offers the upgrade.
        <button type="button" onClick={() => (downloadLocked ? openUpgrade("screenshotDownload") : void saveImage(image))} aria-label="Download" className={main}>
          <Icon name="download" />
          <span className="hidden sm:inline">Download</span>
        </button>
      ) : editLocked ? (
        <button type="button" onClick={() => openUpgrade("editor")} aria-label="Edit" className={main}>
          <Icon name="scissors" />
          <span className="hidden sm:inline">Edit</span>
        </button>
      ) : (
        <Link href={`/editor/${space}/${id}`} aria-label="Edit" className={main}>
          <Icon name="scissors" />
          <span className="hidden sm:inline">Edit</span>
        </Link>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="More" title="More" className={iconBtn()}>
          <Icon name="ellipsis" size={18} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className={lookLocked ? "w-60" : "w-52"}>
          {!image && (
            <>
              <DropdownMenuItem disabled={!finished} onClick={() => download(src, title ?? "")}>
                <Icon name="download" />
                Download MP4
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEmbed(true)}>
                <Icon name="code" />
                Embed
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEmail(true)}>
                <Icon name="mail" />
                Copy for email
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuItem onClick={customize}>
            <Icon name="palette" />
            <span className="flex-1">Customize page</span>
            {lookLocked && <Badge tone="line">Individual</Badge>}
          </DropdownMenuItem>
          {later && (
            <DropdownMenuItem onClick={later.toggle}>
              <Icon name="bookmark" className={later.saved ? "fill-current" : ""} />
              {later.saved ? "Saved for later" : "Save for later"}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <PageLookDialog space={space} id={id} title={title} poster={poster} shot={Boolean(image)} open={look} onClose={() => setLook(false)} />
      {!image && (
        <>
          <EmbedDialog space={space} id={id} title={locked ? null : title} open={embed} onOpenChange={setEmbed} />
          <EmailDialog space={space} id={id} open={email} onOpenChange={setEmail} />
        </>
      )}
    </>
  );
}

/** Adds, changes and removes the buttons. */
function CtaEditor({ cta, onClose }: { cta: CtaHandle; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => (cta.buttons.length ? cta.buttons.map((b) => row(b)) : [row()]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (key: number, patch: Partial<Cta>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    // Rows left completely empty are ignored, so an unused "Add another" doesn't block saving.
    const filled = rows.filter((r) => r.label.trim() || r.url.trim()).map(({ label, url }) => ({ label, url }));
    const checked = cleanButtons(filled);
    if (typeof checked === "string") return setError(checked);
    setBusy(true);
    setError("");
    try {
      const res = await fetch(cta.api, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ buttons: filled }) });
      const data = (await res.json().catch(() => ({}))) as { buttons?: Cta[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
      cta.setButtons(data.buttons ?? []);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
      <Dialog open onOpenChange={(next) => !next && !busy && onClose()}>
        <DialogContent>
          <form onSubmit={save}>
            <DialogHeader>
              <DialogTitle>Buttons under the video</DialogTitle>
              <DialogDescription>Book a call, open your doc, try your product. People see the site each one opens.</DialogDescription>
            </DialogHeader>

            <div className="-mx-1 mt-5 max-h-[50vh] space-y-3 overflow-y-auto px-1">
              {rows.map((r, i) => (
                <div key={r.key} className="flex items-start gap-2 rounded-card border border-line p-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <input
                      autoFocus={i === rows.length - 1}
                      value={r.label}
                      maxLength={CTA_LABEL_MAX}
                      onChange={(e) => update(r.key, { label: e.target.value })}
                      placeholder="Book a call"
                      aria-label={`Button ${i + 1} label`}
                      className={input()}
                    />
                    <input
                      value={r.url}
                      onChange={(e) => update(r.key, { url: e.target.value })}
                      placeholder="https://cal.com/you"
                      aria-label={`Button ${i + 1} link`}
                      inputMode="url"
                      autoCapitalize="off"
                      spellCheck={false}
                      className={input()}
                    />
                  </div>
                  <button type="button" onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))} aria-label={`Remove button ${i + 1}`} className={iconBtn()}>
                    <Icon name="trash-2" />
                  </button>
                </div>
              ))}
            </div>

            {rows.length < CTA_MAX && (
              <button type="button" onClick={() => setRows((list) => [...list, row()])} className={btn("new", "md", "mt-3 w-full")}>
                <Icon name="plus" />
                {rows.length ? "Add another" : "Add a button"}
              </button>
            )}
            {error && (
              <p role="alert" className="mt-3 text-small text-danger">
                {error}
              </p>
            )}
            <DialogFooter>
              <DialogClose className={btn("quiet")} disabled={busy}>
                Cancel
              </DialogClose>
              <button type="submit" disabled={busy} className={btn("primary")}>
                {busy ? "Saving…" : "Save"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
  );
}

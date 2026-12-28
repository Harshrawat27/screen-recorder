"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/app/icon";
import { OrgMark, Row, btn, iconBtn } from "@/components/app/ui";
import { resetAnalytics } from "@/components/analytics";
import { authClient } from "@/lib/auth-client";
import type { WaitingInvite } from "@/lib/team";

// The interactive parts of teams: joining, inviting, removing people and leaving.

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>;
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

function useJoin(token: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function join() {
    setBusy(true);
    setError("");
    try {
      await call("/api/team/join", "POST", { token });
      // Connect the extension to the new team right away, if it's installed. A full page load,
      // because the extension only listens on /extension/connect when that page loads. Without
      // the extension it sends them on to the dashboard, where the setup card takes over.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- needs a full page load (see above)
      window.location.assign("/extension/connect?after=join");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return { busy, error, join };
}

/** "Join team" on an invite link. */
export function JoinTeamButton({ token, label }: { token: string; label: string }) {
  const { busy, error, join } = useJoin(token);
  return (
    <>
      <button type="button" onClick={join} disabled={busy} className={btn("primary", "lg", "w-full")}>
        {busy ? "Joining…" : label}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-small text-danger">
          {error}
        </p>
      )}
    </>
  );
}

/** An invite that's waiting for you, in your dashboard. */
export function WaitingInviteRow({ invite }: { invite: WaitingInvite }) {
  const { busy, error, join } = useJoin(invite.token);
  return (
    <Row
      left={<OrgMark name={invite.label} logo={invite.logo} size="lg" />}
      title={<span className="block truncate font-semibold">{invite.label}</span>}
      note={
        error ? (
          <span role="alert" className="text-danger">
            {error}
          </span>
        ) : (
          `${invite.from} invited you`
        )
      }
    >
      <button type="button" onClick={join} disabled={busy} aria-label={`Join ${invite.label}`} className={btn("primary")}>
        {busy ? "Joining…" : "Join"}
      </button>
    </Row>
  );
}

export type PendingInvite = { token: string; email: string; link: string };

/** Someone invited who hasn't joined yet. */
export function InviteRow({ org, invite, sent }: { org: string; invite: PendingInvite; sent: string }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <Row
      left={
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-control text-sm font-semibold text-muted">
          {invite.email.charAt(0).toUpperCase()}
        </span>
      }
      title={<span className="block truncate">{invite.email}</span>}
      note={`${sent}, hasn’t joined`}
    >
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(invite.link);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {}
        }}
        className={btn("secondary", "sm")}
      >
        <Icon name={copied ? "check" : "link"} size={14} />
        {copied ? "Copied" : "Copy link"}
      </button>
      <button
        type="button"
        onClick={async () => {
          setGone(true);
          await call("/api/team/invites", "DELETE", { org, token: invite.token }).catch(() => setGone(false));
          router.refresh();
        }}
        className={btn("quiet", "sm")}
      >
        Cancel
      </button>
    </Row>
  );
}

/** A confirm dialog with one destructive action. */
function Confirm({
  open,
  onClose,
  title,
  body,
  action,
  run,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  action: string;
  run: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="mt-3 text-small text-danger">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose className={btn("quiet")} disabled={busy}>
            Cancel
          </DialogClose>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await run();
              } catch (err) {
                setError((err as Error).message);
                setBusy(false);
              }
            }}
            className={btn("danger")}
          >
            {busy ? "Working…" : action}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** What the admin can do with someone on the team. */
export function MemberMenu({ org, id, name, videos }: { org: string; id: string; name: string; videos: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={`Options for ${name}`} className={iconBtn("sm")}>
          <Icon name="ellipsis" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-52">
          <DropdownMenuItem onClick={() => router.push(`/dashboard/team/${encodeURIComponent(id)}`)}>
            <Icon name="play-square" />
            See their videos
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setOpen(true)}>
            <Icon name="user-minus" />
            Remove from the team
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Confirm
        open={open}
        onClose={() => setOpen(false)}
        title={`Remove ${name}?`}
        body={`Their extension stops working right away.${videos ? ` The ${videos === 1 ? "video they recorded stays" : `${videos} videos they recorded stay`} in your Cloudflare, and you can still watch ${videos === 1 ? "it" : "them"}.` : ""}`}
        action={`Remove ${name}`}
        run={async () => {
          await call(`/api/team/members/${encodeURIComponent(id)}`, "DELETE", { org });
          setOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}

/** "Leave team", for members. */
export function LeaveTeamButton({ admin, ownerId, space }: { admin: string; ownerId: string; space: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn("danger-quiet")}>
        Leave team
      </button>
      <Confirm
        open={open}
        onClose={() => setOpen(false)}
        title="Leave this team?"
        body={`Your extension stops recording to ${admin}’s Cloudflare right away. The videos you made stay there; ${admin} can still see them.`}
        action="Leave team"
        run={async () => {
          await call("/api/team/leave", "POST", { ownerId });
          // Tell the extension (if it's installed) to forget this team's connection.
          window.postMessage({ type: "showthrough:forget", space }, window.location.origin);
          setOpen(false);
          router.push("/dashboard");
          router.refresh();
        }}
      />
    </>
  );
}

/** Signs out and comes back to the same invite, so they can join with a different account. */
export function SwitchAccountButton({ back, label = "Use a different account", primary = false }: { back: string; label?: string; primary?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut().catch(() => undefined);
        resetAnalytics();
        router.push(`/login?next=${encodeURIComponent(back)}`);
        router.refresh();
      }}
      className={btn(primary ? "primary" : "secondary", "lg", "w-full")}
    >
      {busy ? "Signing out…" : label}
    </button>
  );
}

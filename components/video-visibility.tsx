"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
import { type TeamPerson, type Visibility, VisibilityDialog } from "@/components/visibility-dialog";

type State = {
  title: string;
  recordedBy: string | null;
  visibility: Visibility;
  sharedWith: string[];
  team: { ownerId: string; people: TeamPerson[] };
};

/** Who can find a team video in the library, in the share page's top bar, for the admin and whoever recorded it. */
export function VideoVisibility({ space, id }: { space: string; id: string }) {
  const [state, setState] = useState<State | null>(null);
  const [open, setOpen] = useState(false);
  const url = `/api/v/${space}/${id}/visibility`;

  useEffect(() => {
    let live = true;
    fetch(url, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ({ enabled: boolean } & State) | null) => live && data?.enabled && setState(data))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);

  if (!state) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Who can find it" className={btn("quiet", "md", "min-w-0 shrink! px-2.5! text-muted hover:text-text")}>
        <Icon name={state.visibility === "chosen" ? "lock" : "users"} />
        <span className="hidden truncate md:inline">{state.visibility === "chosen" ? "Only people you chose can find it" : "Everyone on the team can find it"}</span>
      </button>
      {open && (
        <VisibilityDialog
          title={state.title}
          recordedBy={state.recordedBy}
          team={state.team}
          initial={{ visibility: state.visibility, sharedWith: state.sharedWith }}
          saveUrl={url}
          open={open}
          onClose={() => setOpen(false)}
          onSaved={(visibility, sharedWith) => setState({ ...state, visibility, sharedWith })}
        />
      )}
    </>
  );
}

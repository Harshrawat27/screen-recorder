import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/app/icon";
import { RefreshButton } from "@/components/app/refresh-button";
import { Empty, Meter, Row, Rows, Section, btn } from "@/components/app/ui";
import { ConnectCloudflareButton } from "@/components/connect-cloudflare";
import { ConnectionCheck } from "@/components/connection-check";
import { DisconnectCloudflare } from "@/components/disconnect-cloudflare";
import { MEDIA_URL } from "@/lib/config";
import { libraryOf } from "@/lib/dashboard-data";
import type { Workspace } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { sharingAccount } from "@/lib/organizations";
import { getTeamContext, teamLabel, teamNameNow } from "@/lib/team";
import { FREE, PRICE, type Usage, getUsage, money, size, storageCost, together } from "@/lib/usage";

export const metadata: Metadata = { title: "Storage", robots: { index: false } };

const number = (n: number) => n.toLocaleString("en-US");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

function hours(sec: number) {
  if (sec < 3600) return `${Math.max(1, Math.round(sec / 60))} minutes`;
  const h = sec / 3600;
  return `${h < 10 ? h.toFixed(1) : Math.round(h)} hours`;
}

function Used({ title, note, used, of, value, calm }: { title: string; note: React.ReactNode; used: string; of: string; value: number; calm?: boolean }) {
  return (
    <Row title={title} note={note} className="items-start!">
      <div className="tabular w-full sm:w-60">
        <p className="mb-2">
          <b className="font-semibold">{used}</b> <span className="text-muted">of {of}</span>
        </p>
        <Meter value={value} calm={calm} label={title} />
      </div>
    </Row>
  );
}

// The Cloudflare the videos are in: what it costs, how full the free plan is, and the connection.
// It's the admin's Cloudflare, so only the admin sees this.
export default async function StoragePage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  if (team.role === "member") redirect("/dashboard/team-members");
  const ws = team.workspace;
  if (!ws) {
    return (
      <Empty icon="cloud" title="Connect your Cloudflare" action={<ConnectCloudflareButton org={team.ownerId} />}>
        Your videos are stored there, in your own account.
      </Empty>
    );
  }
  const [result, library, others] = await Promise.all([ws.worker_version < 4 ? null : getUsage(ws), libraryOf(ws), sharingAccount(ws.admin_id, ws.owner_id, ws.cf_account_id)]);
  // Their other organizations in this Cloudflare account: the free plan is for all of them together.
  const shared = await Promise.all(
    others.map(async (o) => {
      const usage = o.worker_version < 4 ? null : await getUsage(o);
      return { name: o.name || teamLabel(team.owner, await teamNameNow(o.org).catch(() => null)), usage: usage && "usage" in usage ? usage.usage : null };
    }),
  );
  return (
    <>
      {!result ? (
        <p className="text-muted">Press Update in the sidebar to see how much you use.</p>
      ) : "error" in result ? (
        <p role="alert" className="text-muted">
          Your Cloudflare didn&rsquo;t answer just now. Try again in a moment. If it keeps happening, send us this: {result.error}
        </p>
      ) : (
        <Numbers own={result.usage} shared={shared} ws={ws} recorded={library.videos.reduce((total, v) => total + (v.durationSec ?? 0), 0)} />
      )}
      <Section title="Connection">
        <Rows>
          <ConnectionCheck
            row
            org={team.ownerId}
            title={ws.cf_account_name || "Your Cloudflare"}
            since={new Date(ws.created_at).toLocaleDateString("en-US", { day: "numeric", month: "long" })}
            workerUrl={ws.worker_url}
            uploadKey={ws.upload_key}
            space={ws.space}
            mediaBase={MEDIA_URL}
          />
          <Row title="Exact numbers" note="Ours are counted by your worker, so they’re close. Cloudflare has the exact ones.">
            <a href={`https://dash.cloudflare.com/${ws.cf_account_id}/r2/overview`} target="_blank" rel="noopener noreferrer" className={btn("quiet")}>
              Open Cloudflare
              <Icon name="arrow-up-right" size={14} />
            </a>
          </Row>
          <DisconnectCloudflare org={team.ownerId} email={user.email} space={ws.space} />
        </Rows>
      </Section>
    </>
  );
}

/** "Fernway", "Fernway and Halden", "Fernway, Halden and Northwind". */
/** "Halden, Acme and Lumen", or "Halden, Acme and 5 more". */
function list(names: string[]) {
  const shown = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} more`] : names;
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

function Numbers({ own, shared, ws, recorded }: { own: Usage; shared: { name: string; usage: Usage | null }[]; ws: Workspace; recorded: number }) {
  const { storage, today, month } = together([own, ...shared.flatMap((o) => o.usage ?? [])]);
  const silent = shared.filter((o) => !o.usage).map((o) => o.name);
  const perSec = recorded > 60 && own.storage.pending === 0 ? own.storage.bytes / recorded : null;
  const left = FREE.storageBytes - storage.bytes;
  const extraA = Math.max(0, month.classA - FREE.classAPerMonth);
  const extraB = Math.max(0, month.classB - FREE.classBPerMonth);
  const cost = storageCost(storage.bytes) + (extraA / 1e6) * PRICE.classAPerMillion + (extraB / 1e6) * PRICE.classBPerMillion;
  const busiest = month.days.reduce((a, b) => (b.requests > a.requests ? b : a), month.days[0] ?? { day: today.day, requests: 0 });
  const videos = `${number(storage.recordings)} video${storage.recordings === 1 ? "" : "s"}.`;
  return (
    <>
      <div className="flex items-end gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-muted">Your Cloudflare bill this month</p>
          <p className="tabular mt-0.5 text-display font-semibold tracking-[-0.02em]">{cost === 0 ? "$0.00" : money(cost)}</p>
          <p className="mt-1 text-pretty text-muted">
            {cost === 0 ? "Everything fits in Cloudflare’s free plan." : "For what’s above Cloudflare’s free plan."} People watching your videos is always free.
          </p>
          {shared.length > 0 && (
            <p className="mt-1 text-pretty text-muted">
              {list(shared.map((o) => o.name))} {shared.length === 1 ? "is" : "are"} in the same Cloudflare account, so these numbers are for all of them together.
              {silent.length > 0 && ` ${list(silent)} didn’t answer just now and ${silent.length === 1 ? "isn’t" : "aren’t"} counted.`}
            </p>
          )}
        </div>
        <RefreshButton />
      </div>

      <Section title="Free plan">
        <Rows>
          <Used
            title="Storage"
            used={size(storage.bytes)}
            of="10 GB"
            value={(storage.bytes / FREE.storageBytes) * 100}
            calm={left < 0}
            note={
              storage.pending > 0
                ? `${videos} Still measuring ${number(storage.pending)} older ones; refresh to measure more.`
                : left < 0
                  ? `${videos} ${money(storageCost(storage.bytes))} a month for the ${size(-left)} above the free 10 GB.`
                  : perSec
                    ? `${videos} About ${hours(left / perSec)} more before you pass the free 10 GB.`
                    : videos
            }
          />
          <Used
            title="Requests today"
            used={number(today.requests)}
            of={number(FREE.requestsPerDay)}
            value={(today.requests / FREE.requestsPerDay) * 100}
            note={
              today.requests > FREE.requestsPerDay * 0.8
                ? "Close to the limit. Past it, uploads and playback pause until midnight UTC, unless you’re on Cloudflare’s $5 Workers plan."
                : "One for each piece uploaded or watched. Starts again at midnight UTC."
            }
          />
          <Used
            title="Uploads this month"
            used={number(month.classA)}
            of={number(FREE.classAPerMonth)}
            value={(month.classA / FREE.classAPerMonth) * 100}
            note="Saving, renaming and listing videos. Cloudflare calls these Class A."
          />
          <Used
            title="Reads this month"
            used={number(month.classB)}
            of={number(FREE.classBPerMonth)}
            value={(month.classB / FREE.classBPerMonth) * 100}
            note="Fetching a piece of a video. Cloudflare calls these Class B."
          />
        </Rows>
      </Section>

      {month.days.length > 1 && (
        <section className="tabular border-t border-line pt-4">
          <div className="mb-4 flex justify-between gap-4">
            <h2 className="text-sm font-medium!">Requests per day this month</h2>
            <span className="text-small text-muted">
              Busiest: {number(busiest.requests)} on {day(busiest.day)}
            </span>
          </div>
          <div role="img" aria-label={`Requests per day, up to ${number(busiest.requests)} on ${day(busiest.day)}`} className="flex h-26 items-end gap-1">
            {month.days.map((d) => (
              <span
                key={d.day}
                title={`${day(d.day)}: ${number(d.requests)}`}
                className={`flex-1 rounded-t-[4px] rounded-b-[2px] ${d.day === today.day ? "bg-text/40" : "bg-text"}`}
                style={{ height: `${Math.max(2, (d.requests / Math.max(1, busiest.requests)) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-faint">
            <span>{day(month.days[0].day)}</span>
            <span>{month.days.at(-1)!.day === today.day ? "Today, so far" : day(month.days.at(-1)!.day)}</span>
          </div>
        </section>
      )}

      {storage.largest.length > 0 && (
        <Section title="Largest videos" note="Deleting one from your library frees its space straight away.">
          <Rows>
            {storage.largest.map((v) => (
              <div key={v.id} className="flex min-h-12 items-center gap-4 py-2.5">
                <Link href={`/v/${ws.space}/${v.id}`} target="_blank" className="min-w-0 flex-1 truncate font-medium hover:underline hover:underline-offset-2">
                  {v.title || "Untitled recording"}
                </Link>
                <span className="tabular shrink-0 text-muted">{size(v.bytes)}</span>
              </div>
            ))}
          </Rows>
        </Section>
      )}
    </>
  );
}

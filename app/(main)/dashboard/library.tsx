import Link from "next/link";
import { AdsConversionEvent } from "@/components/analytics";
import { Icon } from "@/components/app/icon";
import { Page } from "@/components/app/page";
import { Badge, Notice, Row, Rows, btn } from "@/components/app/ui";
import { ConnectCloudflareButton } from "@/components/connect-cloudflare";
import { ConnectionCheck } from "@/components/connection-check";
import { LibraryView, NoVideosYet } from "@/components/library-ui";
import { getAccess, ownAccess, syncPayment } from "@/lib/billing";
import { MEDIA_URL } from "@/lib/config";
import { foldersOf, libraryOf } from "@/lib/dashboard-data";
import { foldersEnabled } from "@/lib/folders";
import { toLibraryVideos, videosBy } from "@/lib/library";
import { isAdded } from "@/lib/org-id";
import { getPersonal, personalEnabled } from "@/lib/personal";
import { ownerFeatures } from "@/lib/plan";
import { requireSession } from "@/lib/session";
import { getViewer } from "@/lib/watch-access";
import { site } from "@/lib/site";
import { firstName, getTeamContext, getTeamName, teamLabel, teamPeople, teamsEnabled } from "@/lib/team";

function Step({ n, done, title, body, children }: { n: number; done: boolean; title: string; body: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Row
      className="items-start! py-[18px]!"
      left={
        <span className={`tabular mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${done ? "text-success ring-[1.5px] ring-inset ring-success" : "bg-sunken"}`}>
          {done ? <Icon name="check" size={15} /> : n}
        </span>
      }
      title={<span className="font-semibold">{title}</span>}
      note={<span className="block max-w-[380px]">{body}</span>}
    >
      {children}
    </Row>
  );
}

const extensionBody = (
  <>
    <a href={site.chromeStoreUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-text">
      Add it from the Chrome Web Store
    </a>
    , then connect it. No keys to copy.
  </>
);

// The library: your own recordings (teammates' are under Team), or the steps left before you can
// record. Also what's behind the settings window when its address is opened directly.
export async function Library({ params = {} }: { params?: Record<string, string | string[] | undefined> }) {
  const { user } = await requireSession();

  // Back from Dodo checkout: confirm the payment with Dodo right away rather than waiting for the webhook.
  const returning = params.checkout === "done";
  const redeemed = params.redeemed === "appsumo";
  let access = await getAccess(user);
  // Their own purchase: a team member covered by their admin may have just bought a plan of their own.
  if (returning && typeof params.payment_id === "string" && !(await ownAccess(user)).paid) {
    try {
      if (await syncPayment(params.payment_id, user.id)) access = await getAccess(user);
    } catch (err) {
      console.error("Could not confirm payment on return", err);
    }
  }

  const team = await getTeamContext(user);
  const member = team.role === "member";
  const workspace = team.workspace;
  const [features, viewer] = await Promise.all([ownerFeatures(team.ownerId), getViewer()]);
  const [library, folders, later, people] = await Promise.all([
    workspace ? libraryOf(workspace) : { videos: [], reachable: true },
    foldersOf(workspace),
    personalEnabled(workspace) ? getPersonal(workspace, user.id, "watch_later") : null,
    features.team && teamsEnabled(workspace) ? teamPeople(team.ownerId) : [],
  ]);
  const videos = workspace ? videosBy(library.videos, workspace, user.id, viewer) : [];

  const connected = Boolean(workspace);
  // Connected here, but the Worker no longer accepts our key: needs connecting again.
  const keyRejected = connected && "keyRejected" in library && Boolean(library.keyRejected);
  const extension = team.extensionConnected;
  const recorded = videos.length > 0;
  // Someone with recordings always sees them, even if the extension needs connecting again.
  // An organization someone added opens empty: they've done these steps once already.
  const added = !member && isAdded(team.ownerId);
  const setup = !recorded && (!connected || (!extension && !added) || keyRejected);
  const admin = firstName(team.owner);
  const label = added ? teamLabel(team.owner, await getTeamName(team.ownerId).catch(() => null)) : "";

  return (
    <Page>
      {/* Google Ads "Purchase": back from a paid Dodo checkout (not AppSumo or team access). */}
      {returning && access.paid && access.purchase && !access.viaTeam && !access.purchase.tier.startsWith("appsumo") && (
        <AdsConversionEvent kind="purchase" id={access.purchase.payment_id} amount={access.purchase.amount / 100} currency={access.purchase.currency} />
      )}
      <div className="flex flex-col gap-3 has-[>*]:mb-6">
        {returning && access.paid && (
          <Notice icon="badge-check">
            <b className="font-semibold">Payment received. Thank you!</b> {connected ? "Every paid feature is on now." : "Connect Cloudflare below to start recording."}
          </Notice>
        )}
        {returning && !access.paid && (
          <Notice icon="clock">
            <b className="font-semibold">We&rsquo;re confirming your payment.</b> This usually takes a few seconds. Refresh the page if this stays.
          </Notice>
        )}
        {redeemed && (
          <Notice icon="badge-check">
            <b className="font-semibold">Code redeemed. Welcome, Sumo-ling! 🎉</b> Your lifetime license is active, with every future update.
          </Notice>
        )}
        {!setup && keyRejected && !member && (
          <Notice live alert action={<ConnectCloudflareButton org={team.ownerId} label="Connect again" size="sm" />}>
            Your Cloudflare no longer accepts this connection. Connect it again.
          </Notice>
        )}
        {!setup && !extension && (
          <Notice icon="puzzle" action={<a href="/extension/connect" className={btn("secondary", "sm")}>Connect extension</a>}>
            {added ? `The Chrome extension doesn’t save to ${label} yet.` : "The Chrome extension isn’t connected."}
          </Notice>
        )}
        {workspace && !library.reachable && !keyRejected && (
          <Notice alert icon="triangle-alert">
            We couldn&rsquo;t reach your Cloudflare just now. If you connected it a moment ago, give it a minute and refresh.
          </Notice>
        )}
      </div>

      {setup ? (
        <div className="mx-auto max-w-[640px] lg:pt-10">
          <h2 className="text-display tracking-[-0.02em]">Get ready to record</h2>
          <p className="mb-6 mt-1.5 text-muted">
            {member
              ? connected
                ? `Two steps. Your videos are kept in ${admin}’s Cloudflare.`
                : `${admin} hasn’t connected Cloudflare yet. You can connect your extension once they do.`
              : "Three steps, about three minutes. You only do this once."}
          </p>
          <Rows card>
            {!member && (
              <Step
                n={1}
                done={connected && !keyRejected}
                title="Connect your Cloudflare"
                body={
                  keyRejected
                    ? "Your Cloudflare no longer accepts this connection. Connect it again."
                    : connected
                      ? `Connected${workspace?.cf_account_name ? ` to ${workspace.cf_account_name}` : ""}. Your videos are stored there, in your own account.`
                      : "Press Allow on Cloudflare and we set up private storage for your videos in your own account. About 30 seconds."
                }
              >
                {keyRejected ? <ConnectCloudflareButton org={team.ownerId} label="Connect again" /> : connected ? <Badge tone="ok">Done</Badge> : <ConnectCloudflareButton org={team.ownerId} />}
              </Step>
            )}
            <Step n={member ? 1 : 2} done={extension} title="Connect the Chrome extension" body={extensionBody}>
              {extension ? (
                <Badge tone="ok">Done</Badge>
              ) : connected ? (
                // A full page load (not client-side navigation) so the extension's helper script runs.
                <a href="/extension/connect" className={btn("primary")}>
                  Connect extension
                </a>
              ) : (
                <Badge tone="line">{member ? `Waiting for ${admin}` : "After step 1"}</Badge>
              )}
            </Step>
            <Step n={member ? 2 : 3} done={false} title="Record your first video" body="Click the Showthrough icon, record, stop. The link is copied for you.">
              <Badge tone="line">{extension ? "Ready when you are" : `After step ${member ? 1 : 2}`}</Badge>
            </Step>
          </Rows>
          <p className="mt-6 text-small text-muted">
            Stuck?{" "}
            <Link href="/guide" target="_blank" className="underline underline-offset-2 hover:text-text">
              Read the setup guide
            </Link>
            .
          </p>
          {/* The check uses the admin's key in the browser, so it's for the admin only. */}
          {workspace && !member && (
            <div className="mt-8">
              <ConnectionCheck org={team.ownerId} workerUrl={workspace.worker_url} uploadKey={workspace.upload_key} space={workspace.space} mediaBase={MEDIA_URL} />
            </div>
          )}
        </div>
      ) : (
        workspace && (
          <LibraryView
            folderOptions={folders.map((f) => ({ id: f.id, name: f.name }))}
            foldersEnabled={foldersEnabled(workspace)}
            foldersLocked={!features.folders}
            space={workspace.space}
            watchLater={later?.filter((i) => i.space === workspace.space).map((i) => i.videoId)}
            videos={toLibraryVideos(videos, workspace, viewer, features.comments, features.screenshotDownload, features.editor)}
            team={people.length > 1 ? { people: people.map(({ id, name, email, image }) => ({ id, name, email, image })), ownerId: team.adminId } : null}
            empty={library.reachable ? <NoVideosYet /> : null}
          />
        )
      )}
    </Page>
  );
}

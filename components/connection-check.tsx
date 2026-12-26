"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/app/icon";
import { Badge, Row, Rows, Section, btn } from "@/components/app/ui";
import { ConnectCloudflareButton } from "@/components/connect-cloudflare";

// Checks the user's own video backend from *this* browser, the same path the
// extension uploads through: reach the workers.dev address, upload a chunk,
// play it back through media.showthrough.com, then delete it again.
// Test files live under videos/stcheck…/ and are hidden from the library.

type State = "waiting" | "running" | "ok" | "fail";
type Row = { state: State; detail: string; reconnect?: boolean };
type Steps = { address: Row; upload: Row; playback: Row };

type Stress = {
  state: "idle" | "running" | "done";
  done: number;
  total: number;
  times: number[];
  failures: string[];
  results: boolean[];
};

const CHUNK_BYTES = 700_000; // about one 2-second piece of a recording
const STRESS_CHUNKS = 15; // about 30 seconds of recording
const TIMEOUT_MS = 20_000;

const initialSteps = (): Steps => ({
  address: { state: "waiting", detail: "" },
  upload: { state: "waiting", detail: "" },
  playback: { state: "waiting", detail: "" },
});

function testId() {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return `stcheck${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function randomBytes(size: number) {
  const out = new Uint8Array(size);
  for (let i = 0; i < size; i += 65_536) crypto.getRandomValues(out.subarray(i, Math.min(i + 65_536, size)));
  return out;
}

function ms(n: number) {
  return n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(1)} s`;
}

function explain(status: number, what: string) {
  if (status === 0) return `Couldn't reach it from this browser. If you connected Cloudflare in the last few minutes, wait a minute and run the check again.`;
  if (status === 401) return "The upload key doesn't match. Connect Cloudflare again to refresh it.";
  if (status === 404) return `${what} isn't there. Connect Cloudflare again to redeploy it.`;
  if (status === 503 || status === 1102 || status === 429) return `Cloudflare turned the request away (HTTP ${status}). This usually means a free-plan limit on the Worker.`;
  return `${what} answered with HTTP ${status}.`;
}

async function timed(input: string, init?: RequestInit) {
  const start = performance.now();
  try {
    const res = await fetch(input, { cache: "no-store", ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = await res.arrayBuffer();
    return { status: res.status, ok: res.ok, body, time: performance.now() - start };
  } catch {
    return { status: 0, ok: false, body: new ArrayBuffer(0), time: performance.now() - start };
  }
}

function Dot({ state }: { state: State }) {
  if (state === "ok") return <Icon name="check" size={18} className="text-success" />;
  if (state === "fail") return <Icon name="x" size={18} className="text-danger" />;
  if (state === "running") return <Icon name="loader-circle" size={18} className="animate-spin text-muted" />;
  return <span aria-hidden className="size-[18px] shrink-0 rounded-full border-[1.5px] border-line-strong" />;
}

export function ConnectionCheck({
  org,
  workerUrl,
  uploadKey,
  space,
  mediaBase,
  row = false,
  title = "Connection",
  since,
}: {
  /** In Settings: a row that checks when asked. Otherwise it's a section, and checks by itself. */
  row?: boolean;
  title?: string;
  /** When it was connected. */
  since?: string;
  /** Whose Cloudflare it is. */
  org: string;
  workerUrl: string;
  uploadKey: string;
  space: string;
  mediaBase: string;
}) {
  const [steps, setSteps] = useState<Steps>(initialSteps);
  const [running, setRunning] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [stress, setStress] = useState<Stress>({ state: "idle", done: 0, total: STRESS_CHUNKS, times: [], failures: [], results: [] });
  const started = useRef(false);

  const auth = { authorization: `Bearer ${uploadKey}` };
  const fileUrl = (id: string, name: string) => `${workerUrl}/api/upload/videos/${id}/${name}`;

  const run = useCallback(async () => {
    setRunning(true);
    setSteps(initialSteps());
    const set = (key: keyof Steps, row: Row) => setSteps((s) => ({ ...s, [key]: row }));
    const skip = (...keys: (keyof Steps)[]) => keys.forEach((k) => set(k, { state: "fail", detail: "Skipped because the step above failed." }));

    // 1. The workers.dev address answers
    set("address", { state: "running", detail: "Contacting your video address…" });
    const health = await timed(`${workerUrl}/health`);
    let version: number | undefined;
    try {
      version = JSON.parse(new TextDecoder().decode(health.body)).version;
    } catch {}
    if (!health.ok) {
      set("address", { state: "fail", detail: explain(health.status, "Your video backend"), reconnect: health.status === 404 });
      skip("upload", "playback");
      setRunning(false);
      setCheckedAt(Date.now());
      return;
    }
    set("address", { state: "ok", detail: `Answered in ${ms(health.time)}${version ? `, backend version ${version}` : ""}.` });

    // 2. Upload one chunk the size the recorder sends
    const id = testId();
    const payload = randomBytes(CHUNK_BYTES);
    set("upload", { state: "running", detail: "Uploading a test chunk…" });
    const put = await timed(fileUrl(id, "check.bin"), {
      method: "PUT",
      headers: { ...auth, "content-type": "application/octet-stream", "cache-control": "no-store" },
      body: payload,
    });
    if (!put.ok) {
      set("upload", { state: "fail", detail: explain(put.status, "The upload"), reconnect: put.status === 401 || put.status === 404 });
      skip("playback");
      setRunning(false);
      setCheckedAt(Date.now());
      return;
    }
    const mbps = (CHUNK_BYTES * 8) / 1_000_000 / (put.time / 1000);
    set("upload", {
      state: "ok",
      detail: `${Math.round(CHUNK_BYTES / 1000)} KB in ${ms(put.time)} (${mbps.toFixed(1)} Mbps). ${put.time < 2000 ? "Fast enough to keep up while recording." : "Slower than recording speed, so uploads will fall behind."}`,
    });

    // 3. Play it back through media.showthrough.com, like a share link
    set("playback", { state: "running", detail: "Fetching it through your share link address…" });
    const get = await timed(`${mediaBase}/${space}/videos/${id}/check.bin`);
    if (!get.ok) set("playback", { state: "fail", detail: explain(get.status, "media.showthrough.com") });
    else if (get.body.byteLength !== CHUNK_BYTES)
      set("playback", { state: "fail", detail: `Got ${get.body.byteLength} bytes back instead of ${CHUNK_BYTES}.` });
    else set("playback", { state: "ok", detail: `Played back in ${ms(get.time)}.` });

    // 4. Clean up
    await timed(fileUrl(id, "check.bin"), { method: "DELETE", headers: auth });
    setRunning(false);
    setCheckedAt(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerUrl, uploadKey, space, mediaBase]);

  const runStress = useCallback(async () => {
    const id = testId();
    const payload = randomBytes(CHUNK_BYTES);
    const times: number[] = [];
    const failures: string[] = [];
    const results: boolean[] = [];
    setStress({ state: "running", done: 0, total: STRESS_CHUNKS, times, failures, results });
    // One at a time, in order: the same way the extension uploads.
    for (let i = 0; i < STRESS_CHUNKS; i++) {
      const put = await timed(fileUrl(id, `seg${i}.bin`), {
        method: "PUT",
        headers: { ...auth, "content-type": "application/octet-stream", "cache-control": "no-store" },
        body: payload,
      });
      results.push(put.ok);
      if (put.ok) times.push(put.time);
      else failures.push(put.status === 0 ? "network error" : `HTTP ${put.status}`);
      setStress({ state: "running", done: i + 1, total: STRESS_CHUNKS, times: [...times], failures: [...failures], results: [...results] });
    }
    await Promise.all(
      Array.from({ length: STRESS_CHUNKS }, (_, i) => timed(fileUrl(id, `seg${i}.bin`), { method: "DELETE", headers: auth })),
    );
    setStress({ state: "done", done: STRESS_CHUNKS, total: STRESS_CHUNKS, times, failures, results });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerUrl, uploadKey]);

  useEffect(() => {
    if (row || started.current) return;
    started.current = true;
    Promise.resolve().then(run);
  }, [run, row]);

  const rows: { key: keyof Steps; title: string }[] = [
    { key: "address", title: "Video address is online" },
    { key: "upload", title: "Uploads work" },
    { key: "playback", title: "Share links play" },
  ];
  const allOk = rows.every((r) => steps[r.key].state === "ok");
  const anyFail = rows.some((r) => steps[r.key].state === "fail");
  const needsReconnect = !running && rows.some((r) => steps[r.key].reconnect);
  const avg = stress.times.length ? stress.times.reduce((a, b) => a + b, 0) / stress.times.length : 0;
  const slowest = stress.times.length ? Math.max(...stress.times) : 0;
  const failureSummary = Object.entries(
    stress.failures.reduce<Record<string, number>>((acc, f) => ({ ...acc, [f]: (acc[f] ?? 0) + 1 }), {}),
  )
    .map(([f, n]) => `${f} ×${n}`)
    .join(", ");

  const checked = Boolean(checkedAt) || running;

  const steppers = checked && (row ? running || anyFail : true) && (
    <ol className={row ? "border-0! space-y-2.5 pb-3.5" : "space-y-3 border-t border-line pt-4"}>
      {rows.map(({ key, title }) => (
        <li key={key} className="flex gap-2.5">
          <Dot state={steps[key].state} />
          <div className="min-w-0">
            <p className={`font-medium ${steps[key].state === "waiting" ? "text-faint" : ""}`}>{title}</p>
            {steps[key].detail && <p className="text-pretty text-small text-muted">{steps[key].detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
  const actions = (
    <>
      {!running && allOk && <Badge tone="ok">{row ? "Works" : "All good"}</Badge>}
      {needsReconnect && <ConnectCloudflareButton org={org} label="Connect again" />}
      <button type="button" onClick={run} disabled={running || stress.state === "running"} className={btn("secondary")}>
        {running ? "Checking…" : row && !checkedAt ? "Check it" : "Check again"}
      </button>
    </>
  );
  const test = (
    <>
      <Row title="Recording test" note={`Uploads ${STRESS_CHUNKS} pieces one after another, like 30 seconds of recording.`}>
        <button type="button" onClick={runStress} disabled={running || stress.state === "running"} className={btn("secondary")}>
          {stress.state === "running" ? `Uploading ${stress.done} of ${stress.total}…` : stress.state === "done" ? "Run again" : "Run the test"}
        </button>
      </Row>
      {stress.state !== "idle" && (
        <div className="border-0! pb-3.5">
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: stress.total }, (_, i) => (
              <span key={i} className={`h-1 flex-1 rounded-full ${i >= stress.results.length ? "bg-sunken" : stress.results[i] ? "bg-text" : "bg-danger"}`} />
            ))}
          </div>
          {stress.state === "done" && (
            <p role="status" className={`mt-3 text-small ${stress.failures.length ? "text-danger" : "text-muted"}`}>
              {stress.times.length} of {stress.total} uploaded
              {stress.times.length > 0 && `, average ${ms(avg)}, slowest ${ms(slowest)}`}.
              {stress.failures.length > 0
                ? ` ${stress.failures.length} failed (${failureSummary}). Failed pieces make the extension pause and catch up later.`
                : slowest < 2000
                  ? " Every piece finished faster than the recorder makes them, so links stay live."
                  : " Some pieces took longer than 2 seconds, so uploads will fall behind on long recordings."}
            </p>
          )}
        </div>
      )}
    </>
  );

  if (row) {
    return (
      <>
        <Row
          title={title}
          note={
            checkedAt && !running
              ? `${since ? `Connected ${since}. ` : ""}Checked just now, ${allOk ? "everything works" : "and something is wrong"}.`
              : since && `Connected ${since}.`
          }
        >
          {actions}
        </Row>
        {steppers}
        {test}
      </>
    );
  }
  return (
    <Section title={title}>
      <Rows card>
        <Row title="Your Cloudflare" note="Tested from this browser.">
          {actions}
        </Row>
        <div className="border-0! pb-4">{steppers}</div>
        {test}
      </Rows>
    </Section>
  );
}

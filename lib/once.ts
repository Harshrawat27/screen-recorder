import { perRequest } from "@/lib/request-scope";

/** Runs `work` until it has worked once, e.g. creating a table on first use. A failure is tried again next time. */
export function once(work: () => Promise<unknown>): () => Promise<void> {
  let done = false;
  const running = perRequest<{ now?: Promise<void> }>(() => ({}));
  return async () => {
    if (done) return;
    const mine = running();
    mine.now ??= work().then(
      () => void (done = true),
      (err) => {
        mine.now = undefined;
        throw err;
      },
    );
    return mine.now;
  };
}

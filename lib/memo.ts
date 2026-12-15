// A small in-memory cache for database lookups that many requests repeat (share pages, embeds,
// view counts): who owns a workspace, what they bought. Each server instance keeps its own copy
// for `ms`, so a busy share page doesn't reach the database on every request and Neon can scale
// to zero when the site is quiet. Changes clear this instance's copy at once; other instances
// pick them up within `ms`.

export type Memo<K, V> = ((key: K) => Promise<V>) & { clear: (key?: K) => void };

export function memo<K, V>(ms: number, load: (key: K) => Promise<V>, max = 5000): Memo<K, V> {
  const entries = new Map<K, { at: number; value: Promise<V> }>();
  const get = ((key: K) => {
    const hit = entries.get(key);
    if (hit && Date.now() - hit.at < ms) return hit.value;
    const value = load(key);
    entries.set(key, { at: Date.now(), value });
    // A failed lookup isn't kept: the next request tries again.
    value.catch(() => entries.get(key)?.value === value && entries.delete(key));
    if (entries.size > max) entries.delete(entries.keys().next().value as K);
    return value;
  }) as Memo<K, V>;
  get.clear = (key?: K) => (key === undefined ? entries.clear() : void entries.delete(key));
  return get;
}

/**
 * Purchases changed (a payment, refund or AppSumo code). lib/plan.ts listens and forgets the
 * plans it keeps; billing calls `emit` (an event, so billing doesn't import plan.ts).
 */
export const purchasesChanged = {
  listeners: new Set<() => void>(),
  emit() {
    for (const listener of this.listeners) listener();
  },
};

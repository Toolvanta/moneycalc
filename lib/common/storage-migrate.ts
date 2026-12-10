// One-time localStorage key renames (old "shop-split:", "trip-cost." keys to "moneycalc:").
// Pure over a small store interface so it can be tested without a browser.

export type KeyValueStore = {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
};

export type MigrationResult = "migrated" | "already-new" | "nothing";

/**
 * When `newKey` is missing and `oldKey` holds data, copies it (optionally transformed) to `newKey`.
 * The old key is removed in both the "migrated" and "already-new" cases so it is read only once.
 * A transform that returns null drops unreadable old data instead of copying it.
 */
export function migrateKey(
  store: KeyValueStore,
  oldKey: string,
  newKey: string,
  transform?: (raw: string) => string | null,
): MigrationResult {
  const oldRaw = store.get(oldKey);
  if (store.get(newKey) !== null) {
    if (oldRaw !== null) store.remove(oldKey);
    return "already-new";
  }
  if (oldRaw === null) return "nothing";
  const next = transform ? transform(oldRaw) : oldRaw;
  if (next !== null) store.set(newKey, next);
  store.remove(oldKey);
  return next !== null ? "migrated" : "nothing";
}

/** Runs several renames in order. */
export function migrateKeys(store: KeyValueStore, pairs: [oldKey: string, newKey: string][]): MigrationResult[] {
  return pairs.map(([o, n]) => migrateKey(store, o, n));
}

/** In-memory store for tests and for code paths without localStorage. */
export function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { dump(): Record<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    get: (k) => (data.has(k) ? (data.get(k) as string) : null),
    set: (k, v) => void data.set(k, v),
    remove: (k) => void data.delete(k),
    dump: () => Object.fromEntries(data),
  };
}

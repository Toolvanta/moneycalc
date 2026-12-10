// One-time move of saved data from old localStorage keys to the moneycalc: prefix.
// The new key wins if both exist; the old key is removed either way.

export type KeyStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function migrateStorageKeys(store: KeyStore, pairs: [oldKey: string, newKey: string][]): string[] {
  const moved: string[] = [];
  for (const [oldKey, newKey] of pairs) {
    try {
      const old = store.getItem(oldKey);
      if (old === null) continue;
      if (store.getItem(newKey) === null) {
        store.setItem(newKey, old);
        moved.push(newKey);
      }
      store.removeItem(oldKey);
    } catch {
      /* storage blocked: nothing to migrate */
    }
  }
  return moved;
}

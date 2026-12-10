"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";
import { safeStorage } from "#shared/core";

const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, { raw: string; value: unknown }>();
const dirtyKeys = new Set<string>();

function emit(key: string) {
  cache.delete(key);
  listeners.get(key)?.forEach((fn) => fn());
}

function subscribe(key: string, cb: () => void) {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) emit(key);
  };
  window.addEventListener("storage", onStorage);
  return () => {
    set.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * One-time move of saved data from an old localStorage key to a new one. Runs only when the new key is
 * empty; the old key is removed afterwards. Safe to call on every load and on the server (no-op there).
 */
export function migrateStorageKey(oldKey: string, newKey: string): void {
  if (typeof window === "undefined") return;
  if (safeStorage.get(newKey) !== null) return;
  const old = safeStorage.get(oldKey);
  if (old === null) return;
  safeStorage.set(newKey, old);
  safeStorage.remove(oldKey);
}

/**
 * Persists string form inputs in localStorage and syncs non-default values to the URL query string
 * so `ShareLinkButton` shares exact inputs without snapping empty drafts back while typing.
 */
export function useToolParams<T extends Record<string, string>>(
  storageKey: string,
  defaults: T,
  legacyKey?: string,
): [T, (patch: Partial<T> | ((prev: T) => T)) => void, () => void] {
  const defaultsRef = useRef(defaults);

  const subscribeKey = useCallback((cb: () => void) => subscribe(storageKey, cb), [storageKey]);

  const getSnapshot = useCallback((): T => {
    if (legacyKey) migrateStorageKey(legacyKey, storageKey);
    const rawStorage = safeStorage.get(storageKey);
    const search = typeof window === "undefined" ? "" : window.location.search;
    const isDirty = dirtyKeys.has(storageKey);
    const cacheKey = `${rawStorage ?? ""}||${isDirty ? "" : search}`;
    const hit = cache.get(storageKey);
    if (hit && hit.raw === cacheKey) return hit.value as T;

    let merged: T = { ...defaultsRef.current };
    if (rawStorage !== null) {
      try {
        const parsed = JSON.parse(rawStorage) as Partial<T>;
        if (parsed && typeof parsed === "object") {
          for (const k of Object.keys(defaultsRef.current) as (keyof T)[]) {
            if (typeof parsed[k] === "string") merged[k] = parsed[k] as T[keyof T];
          }
        }
      } catch {
        merged = { ...defaultsRef.current };
      }
    }

    // Shared URL params take precedence on initial page load before local edits.
    if (!isDirty && search) {
      const params = new URLSearchParams(search);
      let hasAny = false;
      for (const k of Object.keys(defaultsRef.current) as (keyof T)[]) {
        const v = params.get(String(k));
        if (v !== null) {
          merged[k] = v as T[keyof T];
          hasAny = true;
        }
      }
      if (hasAny) {
        safeStorage.set(storageKey, JSON.stringify(merged));
      }
    }

    cache.set(storageKey, { raw: cacheKey, value: merged });
    return merged;
  }, [storageKey, legacyKey]);

  const getServerSnapshot = useCallback((): T => defaultsRef.current, []);

  const state = useSyncExternalStore(subscribeKey, getSnapshot, getServerSnapshot);

  const syncUrl = useCallback((next: T) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(next)) {
      if (v === "" || v === defaultsRef.current[k as keyof T]) {
        url.searchParams.delete(k);
      } else {
        url.searchParams.set(k, v);
      }
    }
    window.history.replaceState(null, "", url.toString());
  }, []);

  const update = useCallback(
    (patch: Partial<T> | ((prev: T) => T)) => {
      dirtyKeys.add(storageKey);
      const prev = getSnapshot();
      const next = typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
      safeStorage.set(storageKey, JSON.stringify(next));
      syncUrl(next);
      emit(storageKey);
    },
    [getSnapshot, storageKey, syncUrl],
  );

  const reset = useCallback(() => {
    dirtyKeys.add(storageKey);
    const next = { ...defaultsRef.current };
    safeStorage.set(storageKey, JSON.stringify(next));
    syncUrl(next);
    emit(storageKey);
  }, [storageKey, syncUrl]);

  return [state, update, reset];
}

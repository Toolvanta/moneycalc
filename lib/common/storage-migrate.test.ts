import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryStore, migrateKey, migrateKeys } from "./storage-migrate.ts";

test("old key is copied to the new key and removed", () => {
  const s = memoryStore({ "shop-split:bill-groups:v2": "[1]" });
  assert.equal(migrateKey(s, "shop-split:bill-groups:v2", "moneycalc:bill-groups:v1"), "migrated");
  assert.deepEqual(s.dump(), { "moneycalc:bill-groups:v1": "[1]" });
});

test("new key wins and the stale old key is dropped", () => {
  const s = memoryStore({ old: "a", new: "b" });
  assert.equal(migrateKey(s, "old", "new"), "already-new");
  assert.deepEqual(s.dump(), { new: "b" });
});

test("nothing stored means nothing happens", () => {
  const s = memoryStore();
  assert.equal(migrateKey(s, "old", "new"), "nothing");
  assert.deepEqual(s.dump(), {});
});

test("a transform can rewrite or drop old data", () => {
  const s = memoryStore({ a: "5", b: "bad" });
  migrateKey(s, "a", "a2", (raw) => String(Number(raw) * 2));
  migrateKey(s, "b", "b2", () => null);
  assert.deepEqual(s.dump(), { a2: "10" });
});

test("running twice is safe", () => {
  const s = memoryStore({ o1: "x", o2: "y" });
  migrateKeys(s, [["o1", "n1"], ["o2", "n2"]]);
  const again = migrateKeys(s, [["o1", "n1"], ["o2", "n2"]]);
  assert.deepEqual(again, ["already-new", "already-new"]);
  assert.deepEqual(s.dump(), { n1: "x", n2: "y" });
});

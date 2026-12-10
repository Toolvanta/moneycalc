import { test } from "node:test";
import assert from "node:assert/strict";
import { monthlyNeedComparison, pushRecent, type RecentProduct } from "./unit-extras.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("20 kg atta a month: bag against 1 kg packs", () => {
  const r = monthlyNeedComparison(
    [
      { id: 1, name: "20 kg bag", store: "Imtiaz", perBaseUnit: 2600 / 20000, group: "weight" },
      { id: 2, name: "1 kg pack", store: "Local kiryana", perBaseUnit: 140 / 1000, group: "weight" },
    ],
    20,
    "kg",
  );
  assert.ok(r.ok);
  if (!r.ok) return;
  near(r.best.monthlyCost, 2600);
  assert.equal(r.best.store, "Imtiaz");
  near(r.rows[1].extraPerMonth, 200);
  near(r.rows[1].extraPercent, (200 / 2600) * 100);
  near(r.maxSaving, 200);
});

test("seer works as a monthly need unit", () => {
  const r = monthlyNeedComparison([{ id: 1, name: "Rice", store: "", perBaseUnit: 0.3, group: "weight" }], 1, "seer");
  assert.ok(r.ok && Math.abs(r.best.monthlyCost - 0.3 * 933.105) < 1e-9);
});

test("mixed groups, zero need and no packs are refused", () => {
  const packs = [{ id: 1, name: "Oil", store: "", perBaseUnit: 0.5, group: "volume" }];
  assert.equal(monthlyNeedComparison(packs, 5, "kg").ok, false);
  assert.equal(monthlyNeedComparison(packs, 0, "l").ok, false);
  assert.equal(monthlyNeedComparison([], 5, "l").ok, false);
  assert.equal(monthlyNeedComparison(packs, 5, "nope").ok, false);
});

test("a free pack is the best and others show an infinite percent", () => {
  const r = monthlyNeedComparison(
    [
      { id: 1, name: "Free sample", store: "", perBaseUnit: 0, group: "weight" },
      { id: 2, name: "Bought", store: "", perBaseUnit: 0.1, group: "weight" },
    ],
    1,
    "kg",
  );
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.best.monthlyCost, 0);
    assert.equal(r.rows[1].extraPercent, Infinity);
  }
});

const prod = (name: string, store = "", size = "1"): RecentProduct => ({
  name,
  store,
  price: "100",
  packCount: "1",
  sizePerPack: size,
  unit: "kg",
  bonusPercent: "0",
  usedOn: "2026-12-01",
});

test("recent products dedupe by name, store and size and keep 12", () => {
  let list: RecentProduct[] = [];
  list = pushRecent(list, prod("Atta", "Imtiaz"));
  list = pushRecent(list, prod("Sugar"));
  list = pushRecent(list, { ...prod("atta ", "imtiaz"), price: "120" });
  assert.equal(list.length, 2);
  assert.equal(list[0].price, "120");
  list = pushRecent(list, prod("Atta", "Imtiaz", "5"));
  assert.equal(list.length, 3);
  assert.equal(pushRecent(list, prod("  ")).length, 3);
  for (let i = 0; i < 20; i++) list = pushRecent(list, prod(`Item ${i}`));
  assert.equal(list.length, 12);
  assert.equal(list[0].name, "Item 19");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { buySell, fromStored, listTotals, makingCharge, metalValue, purity, shortDate, toStored } from "./gold.ts";

const T = 11.6638038;
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("purity is karat over 24; silver is fine", () => {
  assert.equal(purity("gold", 24), 1);
  near(purity("gold", 22), 0.916666666);
  assert.equal(purity("gold", 18), 0.75);
  assert.equal(purity("silver", 18), 1);
  assert.ok(Number.isNaN(purity("gold", 0)));
  assert.ok(Number.isNaN(purity("gold", 25)));
});

test("22K set of 5 tola from a 24K rate per tola", () => {
  // 5 tola x 240,000 x 22/24 = 1,100,000
  near(metalValue(5 * T, 240000, "tola", "gold", 22), 1100000, 1e-4);
});

test("rate per 10 grams", () => {
  // 20 g of 24K at 200,000 per 10 g = 400,000
  near(metalValue(20, 200000, "10g", "gold", 24), 400000);
  // 20 g of 21K = 350,000
  near(metalValue(20, 200000, "10g", "gold", 21), 350000);
});

test("making charges per tola and percent; resale deduction", () => {
  near(makingCharge(2 * T, 480000, { mode: "perTola", amount: 5000 }), 10000);
  near(makingCharge(2 * T, 480000, { mode: "percent", amount: 8 }), 38400);
  const r = buySell(2 * T, 240000, "tola", "gold", 24, { mode: "perTola", amount: 5000 }, 10);
  near(r.value, 480000);
  near(r.buy, 490000);
  near(r.sell, 432000);
  near(r.deduction, 48000);
  const clamp = buySell(T, 100, "tola", "gold", 24, { mode: "percent", amount: -5 }, 150);
  assert.equal(clamp.making, 0);
  assert.equal(clamp.sell, 0);
});

test("stored list keeps the Zakat import shape and round-trips", () => {
  const stored = toStored([
    { name: "Bangles", weight: 2, unit: "tola", karat: 22, metal: "gold" },
    { name: "", weight: 30, unit: "g", karat: 21, metal: "silver" },
    { name: "Empty", weight: 0, unit: "g", karat: 22, metal: "gold" },
  ]);
  assert.equal(stored.length, 2);
  assert.deepEqual(Object.keys(stored[0]).sort(), ["grams", "karat", "metal", "name"]);
  near(stored[0].grams, 23.3276, 1e-4);
  assert.deepEqual(stored[1], { name: "Item", grams: 30, karat: 24, metal: "silver" });
  const back = fromStored(stored);
  near(back[0].weight, 2, 1e-4);
  assert.equal(back[0].unit, "tola");
  assert.deepEqual(fromStored("junk"), []);
  assert.deepEqual(fromStored([{ grams: "x" }, null]), []);
});

test("list totals per metal, unpriced when a rate is missing", () => {
  const t = listTotals(
    [
      { name: "Set", weight: 3, unit: "tola", karat: 22, metal: "gold" },
      { name: "Ring", weight: 1, unit: "tola", karat: 24, metal: "gold" },
      { name: "Anklet", weight: 2, unit: "tola", karat: 24, metal: "silver" },
    ],
    { gold: { rate: 240000, per: "tola" } },
  );
  near(t.gold.grams, 4 * T);
  near(t.gold.pureGrams, (3 * 22) / 24 * T + T);
  near(t.gold.value, 3 * 220000 + 240000, 1e-4);
  assert.equal(t.gold.priced, true);
  assert.equal(t.silver.priced, false);
});

test("date label", () => {
  assert.equal(shortDate("2026-03-12"), "12 March 2026");
  assert.equal(shortDate("bad"), "");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateZakat, goldItemValue, pureGoldTola, type ZakatInput } from "./zakat.ts";

const base: ZakatInput = {
  gold: [],
  silverWeight: 0,
  silverUnit: "tola",
  cashHome: 0,
  cashBank: 0,
  foreign: [],
  receivables: 0,
  businessStock: 0,
  investments: 0,
  liabilities: 0,
  goldRatePerTola: NaN,
  silverRatePerTola: NaN,
  basis: "silver",
  nisabGoldTola: 7.5,
  nisabSilverTola: 52.5,
  zakatRate: 1 / 40,
};

test("22K gold is valued from a 24K rate by karat / 24", () => {
  const item = { label: "Set", weight: 5, unit: "tola" as const, karat: 22 as const };
  assert.equal(pureGoldTola(item), 5 * (22 / 24));
  // 5 tola of 22K at Rs 240,000 per tola of 24K: 5 x 22/24 x 240,000 = 1,100,000
  assert.equal(Math.round(goldItemValue(item, 240000)), 1100000);
});

test("salaried family with 5 tola of 22K jewellery and savings", () => {
  const r = calculateZakat({
    ...base,
    gold: [{ label: "Jewellery", weight: 5, unit: "tola", karat: 22 }],
    cashBank: 300000,
    cashHome: 20000,
    liabilities: 50000,
    goldRatePerTola: 240000,
    silverRatePerTola: 2500,
  });
  assert.deepEqual(r.errors, []);
  assert.equal(r.totalAssets, 1100000 + 320000);
  assert.equal(r.net, 1370000);
  assert.equal(r.nisab, 52.5 * 2500);
  assert.equal(r.nisabMet, true);
  assert.equal(r.zakatDue, 34250); // 1,370,000 / 40
});

test("student with only cash below the silver nisab pays nothing", () => {
  const r = calculateZakat({ ...base, cashHome: 60000, silverRatePerTola: 2500 });
  assert.equal(r.nisab, 131250);
  assert.equal(r.nisabMet, false);
  assert.equal(r.zakatDue, 0);
});

test("exactly at nisab counts as met", () => {
  const r = calculateZakat({ ...base, cashBank: 131250, silverRatePerTola: 2500 });
  assert.equal(r.nisabMet, true);
  assert.equal(r.zakatDue, 3281.25);
});

test("grams are converted to tola for gold and silver", () => {
  const r = calculateZakat({
    ...base,
    gold: [{ label: "Ring", weight: 11.6638038, unit: "g", karat: 24 }],
    silverWeight: 116.638038,
    silverUnit: "g",
    goldRatePerTola: 200000,
    silverRatePerTola: 2000,
    basis: "gold",
  });
  assert.equal(r.lines.find((l) => l.id === "gold")?.amount, 200000);
  assert.equal(r.lines.find((l) => l.id === "silver")?.amount, 20000);
  assert.equal(r.nisab, 1500000);
  assert.equal(r.nisabMet, false);
});

test("missing rates block the result with a plain message", () => {
  const r = calculateZakat({ ...base, gold: [{ label: "Bangles", weight: 2, unit: "tola", karat: 21 }], cashBank: 500000 });
  assert.ok(r.errors.some((e) => e.includes("gold rate")));
  assert.ok(r.errors.some((e) => e.includes("silver rate")));
  assert.equal(r.nisabMet, false);
  assert.equal(r.zakatDue, 0);
});

test("foreign currency needs a rate", () => {
  const r = calculateZakat({ ...base, foreign: [{ code: "SAR", amount: 1000, rate: NaN }], silverRatePerTola: 2500 });
  assert.ok(r.errors.some((e) => e.includes("SAR")));
  const ok = calculateZakat({ ...base, foreign: [{ code: "SAR", amount: 1000, rate: 75 }], silverRatePerTola: 2500 });
  assert.equal(ok.lines.find((l) => l.id === "foreign")?.amount, 75000);
});

test("liabilities larger than assets give zero and a warning", () => {
  const r = calculateZakat({ ...base, cashBank: 200000, liabilities: 500000, silverRatePerTola: 2500 });
  assert.equal(r.net, 0);
  assert.equal(r.zakatDue, 0);
  assert.equal(r.warnings.length, 1);
});

test("negative values are refused", () => {
  const r = calculateZakat({ ...base, cashBank: -5, silverRatePerTola: 2500 });
  assert.ok(r.errors.some((e) => e.includes("Bank balances")));
  assert.equal(r.zakatDue, 0);
});

test("shopkeeper with stock: onlyGold is false and stock counts in full", () => {
  const r = calculateZakat({ ...base, businessStock: 2500000, cashBank: 400000, liabilities: 900000, silverRatePerTola: 2500 });
  assert.equal(r.net, 2000000);
  assert.equal(r.zakatDue, 50000);
  assert.equal(r.onlyGold, false);
});

test("only gold entered is flagged for the gold-nisab note", () => {
  const r = calculateZakat({
    ...base,
    gold: [{ label: "Set", weight: 3, unit: "tola", karat: 22 }],
    goldRatePerTola: 240000,
    silverRatePerTola: 2500,
  });
  assert.equal(r.onlyGold, true);
});

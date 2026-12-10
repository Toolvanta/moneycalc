import { test } from "node:test";
import assert from "node:assert/strict";
import { compareSnapshots, makeSnapshot, upsertSnapshot, type MonthSnapshot } from "./history.ts";
import { formatGrouped, missingSuggestions, monthlyZakatReserve, PK_CATEGORIES, PK_SAMPLE_ITEMS } from "./pk-household.ts";
import { decodeState, encodeState } from "./share-state.ts";
import { estimateFromElectricityState } from "./electricity-link.ts";
import { migrateStorageKeys } from "./migrate.ts";
import { classifyLineItems, type BudgetLineItem } from "./budget.ts";

test("sample items use only Pakistani household categories and fit a Rs 150,000 income", () => {
  for (const i of PK_SAMPLE_ITEMS) assert.ok((PK_CATEGORIES as readonly string[]).includes(i.expenseCategory ?? ""), i.name);
  const c = classifyLineItems(PK_SAMPLE_ITEMS);
  assert.equal(c.total, 143000);
  assert.ok(c.total <= 150000);
});

test("lakh and international grouping", () => {
  assert.equal(formatGrouped(1234567.5, "lakh"), "12,34,567.5");
  assert.equal(formatGrouped(1234567.5, "intl"), "1,234,567.5");
  assert.equal(formatGrouped(150000, "lakh", 0), "1,50,000");
  assert.equal(formatGrouped(NaN, "lakh"), "-");
});

test("charity and Zakat reserve suggestions disappear once added", () => {
  assert.equal(missingSuggestions(PK_SAMPLE_ITEMS).length, 2);
  const withCharity: BudgetLineItem[] = [...PK_SAMPLE_ITEMS, { id: "c", name: "Sadqa", amount: 1000, bucket: "needs", expenseCategory: "Sadqa and charity" }];
  const left = missingSuggestions(withCharity);
  assert.equal(left.length, 1);
  assert.equal(left[0].key, "zakat");
  assert.equal(monthlyZakatReserve(34250), 2855); // 34,250 / 12 = 2,854.17, rounded up
  assert.equal(monthlyZakatReserve(-5), 0);
});

const snap = (month: string, income: number, items: [string, number, "needs" | "wants" | "savings", string][]): MonthSnapshot =>
  makeSnapshot(
    month,
    income,
    [50, 30, 20],
    items.map(([name, amount, bucket, cat], i) => ({ id: String(i), name, amount, bucket, expenseCategory: cat })),
  );

test("history keeps one snapshot per month, newest first, at most 24", () => {
  let list: MonthSnapshot[] = [];
  list = upsertSnapshot(list, snap("2026-02", 150000, [["Rent", 40000, "needs", "Rent or kameti"]]));
  list = upsertSnapshot(list, snap("2026-03", 150000, [["Rent", 45000, "needs", "Rent or kameti"]]));
  list = upsertSnapshot(list, snap("2026-02", 155000, [["Rent", 40000, "needs", "Rent or kameti"]]));
  assert.deepEqual(list.map((s) => s.month), ["2026-03", "2026-02"]);
  assert.equal(list[1].income, 155000);
  assert.equal(upsertSnapshot(list, snap("2026-13", 1, [])).length, 2);
  for (let m = 1; m <= 30; m++) list = upsertSnapshot(list, snap(`2024-${String(((m - 1) % 12) + 1).padStart(2, "0")}`, m, []));
  assert.ok(list.length <= 24);
  for (let y = 2020; y < 2024; y++)
    for (let m = 1; m <= 12; m++) list = upsertSnapshot(list, snap(`${y}-${String(m).padStart(2, "0")}`, 1, []));
  assert.equal(list.length, 24);
  assert.equal(list[0].month, "2026-03");
});

test("compare March with February", () => {
  const feb = snap("2026-02", 150000, [
    ["Rent", 40000, "needs", "Rent or kameti"],
    ["Gas", 4500, "needs", "Bills"],
    ["Outings", 10000, "wants", "Entertainment"],
  ]);
  const mar = snap("2026-03", 150000, [
    ["Rent", 40000, "needs", "Rent or kameti"],
    ["Gas", 2500, "needs", "Bills"],
    ["Electricity", 9000, "needs", "Bills"],
    ["Committee", 20000, "savings", "Committee"],
  ]);
  const c = compareSnapshots(feb, mar);
  const needs = c.totals.find((t) => t.label === "Needs");
  assert.deepEqual(needs, { label: "Needs", a: 44500, b: 51500, diff: 7000 });
  const left = c.totals.find((t) => t.label.startsWith("Left"));
  assert.equal(left?.diff, (150000 - 51500) - (150000 - 54500));
  assert.equal(c.categories[0].label, "Committee");
  assert.equal(c.categories.find((x) => x.label === "Entertainment")?.diff, -10000);
  assert.equal(c.categories.find((x) => x.label === "Rent or kameti")?.diff, 0);
});

test("compressed share state round trip and bad tokens", () => {
  const state = { items: PK_SAMPLE_ITEMS, pct: [50, 30, 20], note: "اردو and English" };
  const token = encodeState(state);
  assert.match(token, /^[A-Za-z0-9_-]+$/);
  assert.ok(token.length < JSON.stringify(state).length);
  assert.deepEqual(decodeState(token), state);
  assert.deepEqual(decodeState(`#s=${token}`), state);
  assert.equal(decodeState("#s=!!!"), null);
  assert.equal(decodeState(""), null);
});

const elec = (patch: Record<string, unknown>) => ({
  method: "telescopic",
  slabs: [
    { upTo: "100", rate: "10" },
    { upTo: "200", rate: "20" },
    { upTo: "", rate: "30" },
  ],
  fixed: "0",
  lines: [],
  mode: "units",
  units: "150",
  month: "2026-12",
  example: false,
  ...patch,
});

test("electricity estimate is recomputed from the estimator's saved inputs", () => {
  const r = estimateFromElectricityState(elec({}));
  assert.deepEqual(r, { payable: 2000, units: 150, month: "2026-12", example: false }); // 100 x 10 + 50 x 20
  const reading = estimateFromElectricityState(elec({ mode: "readings", prev: "1000", curr: "1250" }));
  assert.equal(reading?.payable, 4500); // 1,000 + 2,000 + 50 x 30
  assert.equal(estimateFromElectricityState(elec({ mode: "readings", prev: "1250", curr: "1000" })), null);
  assert.equal(estimateFromElectricityState(elec({ units: "" })), null);
  assert.equal(estimateFromElectricityState(null), null);
  assert.equal(estimateFromElectricityState({ slabs: [] }), null);
});

test("old storage keys move once and the new key wins", () => {
  const m = new Map<string, string>([
    ["personal-budget:50-30-20:v2", "old"],
    ["shop-split:unit-rows:v2", "rows-old"],
    ["moneycalc:unit-rows:v1", "rows-new"],
  ]);
  const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  const moved = migrateStorageKeys(store, [
    ["personal-budget:50-30-20:v2", "moneycalc:budget:v1"],
    ["shop-split:unit-rows:v2", "moneycalc:unit-rows:v1"],
    ["shop-split:unit-lists:v1", "moneycalc:unit-lists:v1"],
  ]);
  assert.deepEqual(moved, ["moneycalc:budget:v1"]);
  assert.equal(m.get("moneycalc:budget:v1"), "old");
  assert.equal(m.get("moneycalc:unit-rows:v1"), "rows-new");
  assert.equal(m.has("personal-budget:50-30-20:v2"), false);
  assert.equal(m.has("shop-split:unit-rows:v2"), false);
});

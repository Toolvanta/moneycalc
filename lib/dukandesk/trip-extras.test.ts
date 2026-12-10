import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRichBalances, formatWhatsAppSummary } from "./shop.ts";
import {
  appendGroupJson,
  categoryTotals,
  excludeFromItems,
  matrixTotals,
  TRIP_KEY_MIGRATIONS,
  TRIP_KEYS,
  tripGroupFromBudget,
} from "./trip-extras.ts";
import type { ExpenseRow } from "./trip-types.ts";
import { memoryStore, migrateKeys } from "../common/storage-migrate.ts";

test("who paid for whom: hotel by Ali, dinner by Sara", () => {
  // Ali pays Rs 9,000 hotel for all three; Sara pays Rs 3,000 dinner for Ali and Sara only.
  const r = computeRichBalances(3, [
    { label: "Hotel", payer: 0, amount: 9000, splitType: "equal", among: [0, 1, 2] },
    { label: "Dinner", payer: 1, amount: 3000, splitType: "equal", among: [0, 1] },
  ]);
  assert.deepEqual(r.matrixBase, [
    [3000, 3000, 3000],
    [1500, 1500, 0],
    [0, 0, 0],
  ]);
  assert.deepEqual(r.expenseTotalsBase, [9000, 3000]);
  const t = matrixTotals(r.matrixBase);
  assert.deepEqual(t.paid, r.paidBase);
  assert.deepEqual(t.consumed, r.shareBase);
});

test("matrix includes proportional tax on itemised receipts and skips bad expenses", () => {
  const r = computeRichBalances(2, [
    {
      label: "Biryani",
      payer: 0,
      amount: 0,
      splitType: "itemised",
      items: [
        { label: "Platter", amount: 2000, among: [0, 1] },
        { label: "Coffee", amount: 500, among: [1] },
      ],
      taxTipMode: "percent",
      taxValue: 10,
      tipValue: 0,
    },
    { label: "Broken", payer: 0, amount: -5, splitType: "equal", among: [0, 1] },
  ]);
  assert.deepEqual(r.matrixBase[0], [1100, 1650]);
  assert.deepEqual(r.expenseTotalsBase, [2750, 0]);
});

test("category totals keep a fixed order and treat unknown or missing as Other", () => {
  const out = categoryTotals(["food", undefined, "fuel", "food", "spa"], [1000, 200, 5000, 500, 300]);
  assert.deepEqual(out, [
    { id: "fuel", label: "Fuel and tolls", total: 5000 },
    { id: "food", label: "Food", total: 1500 },
    { id: "other", label: "Other", total: 500 },
  ]);
  assert.deepEqual(categoryTotals([], []), []);
});

test("WhatsApp summary lists the receiver's Raast ID or IBAN", () => {
  const text = formatWhatsAppSummary({
    groupName: "Naran",
    currency: "PKR",
    people: ["Ali", "Sara"],
    totalSpent: 6000,
    transfers: [{ from: 1, to: 0, amount: 3000 }],
    payIds: ["PK36SCBL0000001123456702", undefined],
  });
  assert.match(text, /Sara pays Ali: PKR 3,000 \(send to PK36SCBL0000001123456702\)/);
  const plain = formatWhatsAppSummary({ groupName: "x", currency: "PKR", people: ["A", "B"], totalSpent: 0, transfers: [{ from: 0, to: 1, amount: 5 }] });
  assert.ok(!plain.includes("send to"));
});

const receipt: ExpenseRow = {
  id: 1,
  label: "Dinner",
  payer: 1,
  amount: "0",
  currency: "PKR",
  splitType: "itemised",
  among: [1, 2, 3],
  shares: {},
  percents: {},
  exact: {},
  items: [
    { id: 10, label: "Karahi", amount: "3000", among: [1, 2, 3] },
    { id: 11, label: "Tea", amount: "300", among: [2] },
  ],
  taxTipMode: "percent",
  taxValue: "0",
  tipValue: "0",
};

test("exclude one person from one item, or from all items", () => {
  const one = excludeFromItems(receipt, 3, 10);
  assert.deepEqual(one.items[0].among, [1, 2]);
  assert.deepEqual(one.items[1].among, [2]);
  const all = excludeFromItems(receipt, 2);
  assert.deepEqual(all.items[0].among, [1, 3]);
  // Tea had only person 2: kept so the Rs 300 is not dropped.
  assert.deepEqual(all.items[1].among, [2]);
});

test("a fuel budget becomes an equal-split group", () => {
  const g = tripGroupFromBudget({
    id: "fuel-1",
    name: "Naran trip",
    currency: "PKR",
    travellers: 4,
    lines: [
      { name: "Fuel and tolls", amount: 24000.456, category: "fuel" },
      { name: "Hotel", amount: 30000, category: "hotel" },
      { name: "Nothing", amount: 0, category: "other" },
    ],
  });
  assert.equal(g.people.length, 4);
  assert.equal(g.expenses.length, 2);
  assert.equal(g.expenses[0].amount, "24000.46");
  assert.equal(g.expenses[0].category, "fuel");
  assert.deepEqual(g.expenses[1].among, [1, 2, 3, 4]);
  const ids = new Set([...g.expenses.map((e) => e.id), ...g.expenses.flatMap((e) => e.items.map((i) => i.id))]);
  assert.equal(ids.size, 4);
  assert.ok(g.nextId > Math.max(...ids));
  const one = tripGroupFromBudget({ id: "x", name: "Solo", currency: "PKR", travellers: 1, lines: [] });
  assert.equal(one.people.length, 2, "the splitter needs at least two people");
});

test("appending a group keeps existing groups and survives bad JSON", () => {
  const g = tripGroupFromBudget({ id: "a", name: "A", currency: "PKR", travellers: 2, lines: [] });
  const list = JSON.parse(appendGroupJson(JSON.stringify([{ id: "old" }]), g)) as { id: string }[];
  assert.deepEqual(list.map((x) => x.id), ["a", "old"]);
  assert.equal((JSON.parse(appendGroupJson("{oops", g)) as unknown[]).length, 1);
});

test("old shop-split keys move to moneycalc keys once", () => {
  const s = memoryStore({ "shop-split:bill-groups:v2": "[]", "shop-split:active-group:v2": '"trip"' });
  migrateKeys(s, TRIP_KEY_MIGRATIONS);
  assert.deepEqual(s.dump(), { [TRIP_KEYS.groups]: "[]", [TRIP_KEYS.active]: '"trip"' });
});

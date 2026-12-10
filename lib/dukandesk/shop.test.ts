import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allocateCentsByWeights,
  applyQuantityAndTax,
  balances,
  buildMakeBillsUrl,
  buyXGetYOffer,
  calculateSalesTax,
  cashTotal,
  compareDeals,
  computeRichBalances,
  discountPercentFromPrices,
  effectivePackUnitPrice,
  formatWhatsAppSummary,
  multiLineSalesTax,
  originalFromSale,
  parsePackExpression,
  quickSplitBill,
  reconcileTill,
  round2,
  salesTax,
  secondItemOffer,
  settle,
  stackedDiscount,
  thresholdFlatOffer,
  unitPrice,
} from "./shop.ts";

const near = (a: number, b: number, tol = 0.001) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("stacked discounts multiply, not add, and track zero floor", () => {
  const r = stackedDiscount(1000, [
    { kind: "percent", value: 20 },
    { kind: "percent", value: 10 },
  ]);
  near(r.final, 720);
  near(r.effectivePercent, 28);
  assert.equal(r.floored, false);

  const fixed = stackedDiscount(1000, [
    { kind: "percent", value: 10 },
    { kind: "amount", value: 100 },
  ]);
  near(fixed.final, 800);
  assert.equal(fixed.floored, false);

  const floored = stackedDiscount(50, [{ kind: "amount", value: 80 }]);
  near(floored.final, 0);
  assert.equal(floored.floored, true);
});

test("reverse discount solvers and validation", () => {
  const orig = originalFromSale(800, 20);
  assert.ok(orig);
  near(orig.original, 1000);
  near(orig.saved, 200);
  assert.equal(originalFromSale(500, 100), null);
  assert.equal(originalFromSale(500, 120), null);
  assert.equal(originalFromSale(-10, 20), null);

  const pct = discountPercentFromPrices(1000, 750);
  assert.ok(pct);
  near(pct.saved, 250);
  near(pct.percent, 25);
  assert.equal(discountPercentFromPrices(0, 100), null);
});

test("offer types: BXGY, 2nd item off, threshold flat off, tax after discount, deal compare", () => {
  const bxgy = buyXGetYOffer(300, 2, 1, 1);
  assert.equal(bxgy.totalUnits, 3);
  near(bxgy.finalTotal, 600);
  near(bxgy.effectiveUnitPrice, 200);
  near(bxgy.effectivePercent, 33.3333, 0.01);

  const second = secondItemOffer(1000, 50, 1);
  near(second.finalTotal, 1500);
  near(second.effectiveUnitPrice, 750);
  near(second.effectivePercent, 25);

  const below = thresholdFlatOffer(800, 2, 500, 2500);
  assert.equal(below.qualified, false);
  near(below.finalTotal, 1600);
  near(below.shortfallToQualify, 900);

  const above = thresholdFlatOffer(1000, 3, 500, 2500);
  assert.equal(above.qualified, true);
  near(above.finalTotal, 2500);
  near(above.effectivePercent, 16.6667, 0.01);

  const taxed = applyQuantityAndTax(720, 2, 18);
  near(taxed.subtotal, 1440);
  near(taxed.tax, 259.2);
  near(taxed.totalWithTax, 1699.2);

  const cmp = compareDeals(
    { kind: "bxgy", unitPrice: 100, buyQty: 2, freeQty: 1, sets: 1, taxPercent: 0 },
    { kind: "stacked", unitPrice: 100, quantity: 3, steps: [{ kind: "percent", value: 30 }], taxPercent: 0 },
  );
  assert.equal(cmp.winner, "a");
  near(cmp.totalDiff, 10);
});

test("sales tax add, remove, rounding, CGST/SGST split, further tax & multi-line", () => {
  const add = salesTax(1000, 18, "add");
  near(add.tax, 180);
  near(add.gross, 1180);
  const rem = salesTax(1180, 18, "remove");
  near(rem.net, 1000);
  near(rem.tax, 180);

  assert.equal(calculateSalesTax(1000, -100, "remove"), null);

  const pkUnreg = calculateSalesTax(10000, 18, "add", { rounding: "1", furtherTaxPercent: 4 });
  assert.ok(pkUnreg);
  assert.equal(pkUnreg.tax, 1800);
  assert.equal(pkUnreg.furtherTax, 400);
  assert.equal(pkUnreg.totalPayable, 12200);

  const inGst = calculateSalesTax(1000, 5, "add", { rounding: "0.01" });
  assert.ok(inGst);
  near(inGst.tax, 50);
  near(inGst.cgst, 25);
  near(inGst.sgst, 25);

  const roundedWhole = calculateSalesTax(99, 18, "add", { rounding: "1" });
  assert.ok(roundedWhole);
  assert.equal(roundedWhole.tax, 18); // 17.82 -> 18
  assert.equal(roundedWhole.gross, 117);

  const multi = multiLineSalesTax(
    [
      { label: "Flour", quantity: 2, unitAmount: 500, ratePercent: 5 },
      { label: "Tea", quantity: 1, unitAmount: 1000, ratePercent: 18 },
      { label: "Sugar", quantity: 1, unitAmount: 400, ratePercent: 5 },
    ],
    "add",
    "0.01",
  );
  near(multi.totals.net, 2400);
  near(multi.totals.tax, 250); // 50 + 180 + 20
  near(multi.totals.gross, 2650);
  assert.equal(multi.rateSummary.length, 2);
  assert.equal(multi.rateSummary[0].ratePercent, 5);
  assert.equal(multi.rateSummary[0].lineCount, 2);
  near(multi.rateSummary[0].tax, 70);

  const url = buildMakeBillsUrl([{ description: "Item", quantity: 1, price: 100, tax: 18 }], "PKR");
  assert.ok(url.startsWith("https://make-bills.netlify.app/?currency=PKR&lines="));
});

test("bill split balances and settle-up", () => {
  const bal = balances(3, [
    { payer: 0, amount: 300, among: [0, 1, 2] },
    { payer: 1, amount: 60, among: [0, 1] },
  ]);
  assert.deepEqual(bal, [170, -70, -100]);
  assert.deepEqual(settle(bal), [
    { from: 2, to: 0, amount: 100 },
    { from: 1, to: 0, amount: 70 },
  ]);
});

test("odd cents are not lost when splitting", () => {
  const bal = balances(3, [{ payer: 0, amount: 100, among: [0, 1, 2] }]);
  near(bal.reduce((a, b) => a + b, 0), 0);
  assert.deepEqual(bal, [66.66, -33.33, -33.33]);
  const t = settle(bal);
  near(t.reduce((a, x) => a + x.amount, 0), 66.66);
});

test("rich bill splitting: shares, percent, exact, itemised proportional tax/tip, multi-currency & settled payments", () => {
  assert.deepEqual(allocateCentsByWeights(100, [1, 1, 1]), [34, 33, 33]);

  const res = computeRichBalances(
    3,
    [
      { label: "Hotel", payer: 0, amount: 100, rateToBase: 3, splitType: "shares", shares: [2, 1, 1] }, // 300 base -> 150, 75, 75
      { label: "Snacks", payer: 1, amount: 100, splitType: "percent", percents: [50, 30, 20] }, // 50, 30, 20
      { label: "Cab", payer: 2, amount: 90, splitType: "exact", exactAmounts: [40, 20, 30] },
      {
        label: "Dinner",
        payer: 0,
        amount: 0,
        splitType: "itemised",
        items: [
          { label: "Pizza", amount: 60, among: [0, 1] }, // 30 each
          { label: "Pasta", amount: 40, among: [2] }, // 40 to person 2
        ],
        taxValue: 10,
        tipValue: 10,
        taxTipMode: "percent", // +20% proportional -> +6, +6, +8 => 36, 36, 48 (total 120)
      },
    ],
    [{ from: 2, to: 0, amount: 50 }], // Person 2 already paid 50 to Person 0
  );

  assert.deepEqual(res.errors, []);
  near(res.totalSpentBase, 610);
  near(res.paidBase[0], 420);
  near(res.paidBase[1], 100);
  near(res.paidBase[2], 90);
  near(res.shareBase[0], 276);
  near(res.shareBase[1], 161);
  near(res.shareBase[2], 173);
  near(res.balancesBeforePayments[0], 144);
  near(res.balancesAfterPayments[0], 94);
  near(res.balancesAfterPayments[2], -33);

  const quick = quickSplitBill({ amount: 1000, taxPercent: 16, tipPercent: 10, tipOnPreTax: true, people: 4 });
  near(quick.tax, 160);
  near(quick.tip, 100);
  near(quick.total, 1260);
  near(quick.perPerson, 315);

  const msg = formatWhatsAppSummary({
    groupName: "Hunza Trip",
    currency: "PKR",
    people: ["Ali", "Sara", "Usman"],
    totalSpent: 610,
    transfers: res.transfers,
    settledCount: 1,
  });
  assert.ok(msg.includes("Hunza Trip"));
  assert.ok(msg.includes("Recorded settlements: 1"));
});

test("unit price normalises units, multipacks, bonus %, and local units", () => {
  near(unitPrice(500, 1, "kg"), 0.5);
  near(unitPrice(260, 500, "g"), 0.52);
  near(unitPrice(120, 1, "dozen"), 10);

  // 3 x 500g = 1500g, +20% free = 1800g, price 900 -> 0.5/g = 500/kg
  const pack = effectivePackUnitPrice({
    price: 900,
    packCount: 3,
    sizePerPack: 500,
    unit: "g",
    bonusPercent: 20,
  });
  assert.ok(pack);
  near(pack.totalBaseUnits, 1800);
  near(pack.perBaseUnit * 1000, 500);
  near(pack.perBaseUnit * 100, 50); // per 100g

  // Seer & Maund consistency
  const seerPack = effectivePackUnitPrice({ price: 933.105, packCount: 1, sizePerPack: 1, unit: "seer" });
  assert.ok(seerPack);
  near(seerPack.perBaseUnit * 1000, 1000, 0.01);

  const parsed = parsePackExpression("3 x 500 g + 20% free");
  assert.deepEqual(parsed, { packCount: 3, sizePerPack: 500, unit: "g", bonusPercent: 20 });
});

test("cash total cents-safe math, till reconciliation, and rounding", () => {
  assert.deepEqual(
    cashTotal([
      { denomination: 5000, count: 2 },
      { denomination: 100, count: 3 },
    ]),
    { total: 10300, pieces: 5 },
  );
  // Decimal coins must not drift: 3 * 0.25 + 2 * 0.10 + 1 * 0.05 = 1.00
  const coins = cashTotal([
    { denomination: 0.25, count: 3 },
    { denomination: 0.1, count: 2 },
    { denomination: 0.05, count: 1 },
  ]);
  assert.equal(coins.total, 1);
  assert.equal(coins.pieces, 6);

  assert.deepEqual(reconcileTill(10300, 10000), { difference: 300, absDifference: 300, status: "over" });
  assert.deepEqual(reconcileTill(9850.5, 10000), { difference: -149.5, absDifference: 149.5, status: "short" });
  assert.deepEqual(reconcileTill(5000, 5000), { difference: 0, absDifference: 0, status: "exact" });
  assert.equal(round2(1.005), 1.01);
});

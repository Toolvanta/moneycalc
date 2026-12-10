import { test } from "node:test";
import assert from "node:assert/strict";
import { annualise, calculatePlan, cheapestPlan, monthsToSaveInstead, solveMonthlyIrr, type PlanInput } from "./installment.ts";

const base: PlanInput = {
  label: "Dealer A",
  cashPrice: 150000,
  downPayment: 30000,
  downMode: "amount",
  instalment: 11000,
  months: 12,
  processingFee: 0,
  registration: 0,
  insurance: 0,
  balloon: 0,
  lateFee: 0,
  lateMonths: 0,
};

const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test("worked example: 150,000 cash, 30,000 down, 12 x 11,000", () => {
  const r = calculatePlan(base);
  assert.deepEqual(r.errors, []);
  assert.equal(r.financed, 120000);
  assert.equal(r.totalPaid, 162000);
  assert.equal(r.extraOverCash, 12000);
  assert.equal(r.flatMarkupPct, 10); // 12,000 / 120,000
  assert.equal(r.flatMarkupPerYearPct, 10);
  // NPV of 12 x 11,000 at the solved rate equals 120,000
  let pv = 0;
  for (let k = 1; k <= 12; k++) pv += 11000 / (1 + r.monthlyRate) ** k;
  near(pv, 120000, 1e-4);
  // A 10% flat rate over a year is about 1.5% a month, roughly 19.6% a year effective
  near(r.monthlyRate, 0.014977, 1e-5);
  near(r.effectiveAnnualPct, annualise(r.monthlyRate), 1e-12);
  assert.ok(r.effectiveAnnualPct > 19 && r.effectiveAnnualPct < 20.5);
  assert.equal(r.schedule.length, 13);
  assert.equal(r.schedule[12].paidToDate, 162000);
  assert.equal(r.schedule[12].remaining, 0);
});

test("zero-markup plan gives a 0% rate", () => {
  const r = calculatePlan({ ...base, instalment: 10000 });
  assert.equal(r.extraOverCash, 0);
  assert.equal(r.monthlyRate, 0);
  assert.equal(r.effectiveAnnualPct, 0);
});

test("one-time charges raise the effective rate", () => {
  const plain = calculatePlan(base);
  const withFees = calculatePlan({ ...base, processingFee: 3000, registration: 5000 });
  assert.equal(withFees.totalPaid, 170000);
  assert.ok(withFees.effectiveAnnualPct > plain.effectiveAnnualPct);
  let pv = 0;
  for (let k = 1; k <= 12; k++) pv += 11000 / (1 + withFees.monthlyRate) ** k;
  near(pv, 150000 - 30000 - 8000, 1e-4);
});

test("down payment as percent and a balloon in the last month", () => {
  const r = calculatePlan({ ...base, downPayment: 20, downMode: "percent", instalment: 8000, months: 24, balloon: 20000 });
  assert.equal(r.downAmount, 30000);
  assert.equal(r.totalPaid, 30000 + 8000 * 24 + 20000);
  let pv = 0;
  for (let k = 1; k <= 24; k++) pv += (8000 + (k === 24 ? 20000 : 0)) / (1 + r.monthlyRate) ** k;
  near(pv, 120000, 1e-4);
  assert.equal(r.schedule[24].payment, 28000);
});

test("late-fee scenario adds the user's fee per late month only", () => {
  const r = calculatePlan({ ...base, lateFee: 500, lateMonths: 3 });
  assert.equal(r.totalWithLateFees, 163500);
  assert.equal(r.totalPaid, 162000);
});

test("validation: down over cash, zero tenure, out of range, typo warning", () => {
  assert.ok(calculatePlan({ ...base, downPayment: 200000 }).errors.some((e) => e.includes("more than the cash price")));
  assert.ok(calculatePlan({ ...base, months: 0 }).errors.some((e) => e.includes("number of months")));
  assert.ok(calculatePlan({ ...base, months: 48 }).errors.some((e) => e.includes("between 3 and 36")));
  const typo = calculatePlan({ ...base, instalment: 1100 });
  assert.ok(typo.warnings.some((w) => w.includes("less than the amount financed")));
  // A negative effective rate is still a number when instalments are too low
  assert.ok(typo.effectiveAnnualPct < 0);
});

test("full cash down payment needs no instalment", () => {
  const r = calculatePlan({ ...base, downPayment: 150000, instalment: 0 });
  assert.deepEqual(r.errors, []);
  assert.equal(r.financed, 0);
  assert.equal(r.effectiveAnnualPct, 0);
});

test("IRR solver edge cases", () => {
  assert.ok(Number.isNaN(solveMonthlyIrr(0, [100])));
  assert.ok(Number.isNaN(solveMonthlyIrr(100, [])));
  assert.equal(solveMonthlyIrr(300, [100, 100, 100]), 0);
});

test("cheapest plan and save instead", () => {
  const a = calculatePlan(base);
  const b = calculatePlan({ ...base, instalment: 6000, months: 24 });
  const bad = calculatePlan({ ...base, cashPrice: 0 });
  assert.equal(b.totalPaid, 174000);
  assert.equal(cheapestPlan([b, a, bad]), 1);
  assert.equal(cheapestPlan([bad]), -1);
  // 150,000 target, 30,000 already saved, 11,000 a month at 0%: 120,000 / 11,000 = 10.9 -> 11 months
  assert.equal(monthsToSaveInstead(150000, 30000, 11000, 0), 11);
  assert.equal(monthsToSaveInstead(150000, 150000, 11000, 0), 0);
});

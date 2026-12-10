import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addMonthsLabel,
  BUDGET_PRESETS,
  budgetProgress,
  cardPayoff,
  cashFlowSummary,
  classTotals,
  classifyLineItems,
  compareBalanceTransfer,
  compareBudget,
  daysBetween,
  debtInterestWarnings,
  effectiveApr,
  generateDueRecurring,
  goldValue,
  isFutureDate,
  localDate,
  minimumOnlyBaseline,
  monthlyToApr,
  netWorth,
  parseAmount,
  paymentForMonths,
  payoffPlan,
  payoffPlanDetailed,
  rebalancePercentages,
  simulateCreditCard,
  snapshotDiff,
  split,
  sumBy,
  TOLA_IN_GRAMS,
  toMonthlyIncome,
  totalMonthlyIncome,
  upsertSnapshot,
  zeroBasedSummary,
} from "./budget.ts";

const near = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("50/30/20 split and presets", () => {
  assert.deepEqual(split(5000), { needs: 2500, wants: 1500, savings: 1000 });
  assert.deepEqual(split(1000, [60, 30, 10]), { needs: 600, wants: 300, savings: 100 });
  for (const preset of BUDGET_PRESETS) {
    assert.equal(preset.pct[0] + preset.pct[1] + preset.pct[2], 100, `preset ${preset.id} sums to 100`);
  }
});

test("rebalancePercentages always keeps sum at 100", () => {
  const next = rebalancePercentages([50, 30, 20], 0, 60);
  assert.equal(next[0], 60);
  assert.equal(next[0] + next[1] + next[2], 100);

  const zeroOthers = rebalancePercentages([100, 0, 0], 0, 40);
  assert.equal(zeroOthers[0], 40);
  assert.equal(zeroOthers[0] + zeroOthers[1] + zeroOthers[2], 100);
});

test("income frequency and multiple earners", () => {
  near(toMonthlyIncome(100000, "monthly"), 100000);
  near(toMonthlyIncome(1200000, "yearly"), 100000);
  near(toMonthlyIncome(50000, "biweekly"), (50000 * 26) / 12);
  near(toMonthlyIncome(10000, "weekly"), (10000 * 52) / 12);
  const combined = totalMonthlyIncome([
    { id: "1", label: "Salary", amount: 150000, frequency: "monthly" },
    { id: "2", label: "Freelance", amount: 600000, frequency: "yearly" },
  ]);
  near(combined, 200000);
});

test("line-item classification, partial comparison, and zero-based remainder", () => {
  const classified = classifyLineItems([
    { id: "1", name: "Rent", amount: 45000, bucket: "needs" },
    { id: "2", name: "Groceries", amount: 25000, bucket: "needs" },
    { id: "3", name: "Dining", amount: 12000, bucket: "wants" },
    { id: "4", name: "Committee", amount: 20000, bucket: "savings" },
  ]);
  assert.deepEqual(classified, { needs: 70000, wants: 12000, savings: 20000, total: 102000 });

  // Partial comparison with only needs provided
  const cmp = compareBudget(100000, [50, 30, 20], { needs: 65000 });
  assert.equal(cmp.hasAnyActual, true);
  assert.equal(cmp.actual.needs, 65000);
  assert.equal(cmp.actual.wants, null);
  assert.equal(cmp.impliedSavings, 35000);
  assert.equal(cmp.overspent, false);

  // Overspending > income -> negative implied savings
  const over = compareBudget(100000, [50, 30, 20], { needs: 80000, wants: 30000 });
  assert.equal(over.impliedSavings, -10000);
  assert.equal(over.overspent, true);

  assert.equal(zeroBasedSummary(100000, 100000).status, "balanced");
  assert.equal(zeroBasedSummary(100000, 85000).remainder, 15000);
  assert.equal(zeroBasedSummary(100000, 110000).status, "over");
});

test("sumBy, parseAmount, cashFlowSummary, budgetProgress, recurring", () => {
  const r = sumBy(
    [
      { amount: 10, c: "food" },
      { amount: 5, c: "bus" },
      { amount: 20, c: "food" },
    ],
    (x) => x.c,
  );
  assert.deepEqual(r, [["food", 30], ["bus", 5]]);

  assert.equal(parseAmount("1,500"), 1500);
  assert.equal(parseAmount("Rs 2,450.75"), 2450.75);
  assert.equal(parseAmount("(500.25)"), -500.25);
  assert.ok(Number.isNaN(parseAmount("abc")));

  const cf = cashFlowSummary([
    { id: "1", date: "2026-12-01", category: "Salary", note: "", amount: 150000, type: "income" },
    { id: "2", date: "2026-12-02", category: "Housing", note: "Rent", amount: 45000, type: "expense" },
    { id: "3", date: "2026-12-03", category: "Food", note: "Legacy without type", amount: 15000 },
  ]);
  assert.deepEqual(cf, { income: 150000, expenses: 60000, net: 90000 });

  const prog = budgetProgress(
    [
      { id: "1", date: "2026-12-02", category: "Food", note: "", amount: 22000, type: "expense" },
      { id: "2", date: "2026-12-03", category: "Housing", note: "", amount: 40000, type: "expense" },
      { id: "3", date: "2026-11-15", category: "Food", note: "", amount: 9000, type: "expense" },
    ],
    { Food: 20000, Housing: 50000 },
    "2026-12",
  );
  assert.equal(prog[0].category, "Food");
  assert.equal(prog[0].overBudget, true);
  assert.equal(prog[0].remaining, -2000);
  assert.equal(prog[1].nearLimit, true);

  const rules = [
    { id: "r1", note: "Rent", category: "Housing", amount: 45000, dayOfMonth: 1, type: "expense" as const, paymentMethod: "Bank Transfer", active: true },
    { id: "r2", note: "School fee", category: "Bills", amount: 12000, dayOfMonth: 15, type: "expense" as const, paymentMethod: "Card", active: true },
  ];
  const due = generateDueRecurring(rules, [], "2026-12-03", () => "id-1");
  assert.equal(due.length, 1);
  assert.equal(due[0].date, "2026-12-01");
  assert.equal(generateDueRecurring(rules, due, "2026-12-03").length, 0);

  assert.equal(isFutureDate("2026-12-05", "2026-12-03"), true);
  assert.equal(isFutureDate("2026-12-03", "2026-12-03"), false);
});

test("net worth, gold valuation, class totals, snapshots, and diff", () => {
  const holdings = [
    { id: "1", name: "Cash", kind: "asset" as const, category: "Cash", value: 1000 },
    { id: "2", name: "Gold", kind: "asset" as const, category: "Gold", value: 5000 },
    { id: "3", name: "Loan", kind: "liability" as const, category: "Loan", value: 2500 },
  ];
  assert.deepEqual(netWorth(holdings), { assets: 6000, liabilities: 2500, net: 3500 });

  near(goldValue(2, "tola", 280000, "tola"), 560000);
  near(goldValue(TOLA_IN_GRAMS, "gram", 280000, "tola"), 280000);

  const classes = classTotals(holdings);
  assert.deepEqual(classes.assetsByClass, [["Gold", 5000], ["Cash", 1000]]);

  let hist = upsertSnapshot([], holdings, "2026-11-01");
  hist = upsertSnapshot(hist, [...holdings, { id: "4", name: "Bonus", kind: "asset", category: "Bank", value: 1000 }], "2026-12-01");
  // Same-day replace
  hist = upsertSnapshot(hist, [...holdings, { id: "4", name: "Bonus", kind: "asset", category: "Bank", value: 2000 }], "2026-12-01");
  assert.equal(hist.length, 2);
  assert.equal(hist[1].net, 5500);
  assert.equal(daysBetween("2026-11-01", "2026-12-01"), 30);

  const diff = snapshotDiff(hist[0], hist[1]);
  assert.equal(diff.netDelta, 2000);
});

test("debt payoff: snowball, avalanche, custom, minimum-only, extras, per-debt balances", () => {
  const debts = [
    { name: "A", balance: 1000, rate: 20, minPayment: 50 },
    { name: "B", balance: 300, rate: 5, minPayment: 50 },
  ];
  const snow = payoffPlan(debts, 400, "snowball");
  const aval = payoffPlan(debts, 400, "avalanche");
  assert.ok(snow.ok && aval.ok);
  assert.ok(snow.payoffMonth[1] < snow.payoffMonth[0], "snowball clears small B first");
  assert.ok(aval.payoffMonth[0] < aval.payoffMonth[1], "avalanche clears high-rate A first");
  assert.ok(aval.interest <= snow.interest, "avalanche never pays more interest");

  // Custom order puts B first even though it's listed second if user reorders, so listing B first clears B first
  const custom = payoffPlanDetailed([debts[1], debts[0]], 400, "custom");
  assert.ok(custom.ok);
  assert.ok(custom.payoffMonth[0] < custom.payoffMonth[1]);
  assert.equal(custom.rows[0].balances.length, 2);

  // One-time extra speeds up payoff
  const withExtra = payoffPlanDetailed(debts, 200, "avalanche", [{ id: "e1", month: 1, amount: 500 }]);
  const noExtra = payoffPlanDetailed(debts, 200, "avalanche");
  assert.ok(withExtra.ok && noExtra.ok);
  assert.ok(withExtra.months < noExtra.months);

  // Minimum-only baseline pays more interest than rolling over / higher budget
  const minOnly = minimumOnlyBaseline(debts);
  assert.ok(minOnly.ok);
  assert.ok(minOnly.interest > aval.interest);

  // Warning when min < monthly interest even if budget covers it
  const warns = debtInterestWarnings([{ name: "BigCard", balance: 10000, rate: 36, minPayment: 100 }]);
  assert.equal(warns.length, 1);

  assert.equal(effectiveApr(3, "monthly"), 36);
  assert.equal(addMonthsLabel("2026-12", 1), "Jan 2027");
});

test("hand-checked single debt at 0% and card payoff", () => {
  const r = payoffPlan([{ name: "A", balance: 1000, rate: 0, minPayment: 100 }], 250, "snowball");
  assert.ok(r.ok);
  assert.equal(r.months, 4);
  near(r.paid, 1000);
  near(r.interest, 0);

  const c1 = cardPayoff(1200, 12, 1212);
  assert.ok(c1.ok);
  assert.equal(c1.months, 1);
  near(c1.interest, 12);

  assert.equal(payoffPlan([{ name: "A", balance: 100, rate: 0, minPayment: 50 }], 40, "snowball").ok, false);
  assert.equal(cardPayoff(10000, 24, 100).ok, false);

  near(paymentForMonths(1200, 0, 12), 100);
  const p = paymentForMonths(5000, 18, 24);
  near(p, 249.62);
  const sim = cardPayoff(5000, 18, p);
  assert.ok(sim.ok);
  assert.equal(sim.months, 24);
});

test("credit card minimum-% schedule, monthly-rate, new purchases, annual fee, balance transfer", () => {
  assert.equal(monthlyToApr(3.5), 42);

  const minRes = simulateCreditCard({
    balance: 5000,
    apr: 24,
    mode: "minimum",
    minPct: 3,
    minFloor: 50,
  });
  assert.ok(minRes.ok);
  assert.ok(minRes.months > 40);

  const withPurchases = simulateCreditCard({
    balance: 2000,
    apr: 24,
    mode: "fixed",
    fixedPayment: 300,
    newPurchases: 50,
    annualFee: 100,
  });
  assert.ok(withPurchases.ok);
  assert.ok(withPurchases.months >= 8);

  const bt = compareBalanceTransfer({
    balance: 5000,
    currentApr: 36,
    monthlyPayment: 350,
    transferFeePct: 3,
    promoMonths: 12,
    postPromoApr: 24,
  });
  assert.ok(bt.current.ok && bt.transfer.ok);
  assert.equal(bt.feeAmount, 150);
  assert.ok(bt.netSaved > 0);
});

test("localDate uses local calendar fields", () => {
  assert.equal(localDate(new Date(2026, 0, 5, 1, 30)), "2026-01-05");
  assert.equal(localDate(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
});

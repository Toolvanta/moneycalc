import { test } from "node:test";
import assert from "node:assert/strict";
import {
  combineEducationPlans,
  educationFund,
  educationFundAdvanced,
  fire,
  fireYearsFromSavingsRate,
  impliedRate,
  inflation,
  inflationSeries,
  moneyLastsUntil,
  monthlyForGoal,
  monthsForGoal,
  inflateTarget,
  retirement,
  rupeeDepreciation,
  savingsSchedule,
  simulateRetirementPath,
} from "./goals.ts";

const near = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

/* ---------- Savings Goal ---------- */
test("monthlyForGoal (end & start of month, validation)", () => {
  near(monthlyForGoal(1200, 12, 0, 0), 100);
  assert.equal(monthlyForGoal(1000, 12, 2000, 5), 0);
  const m = monthlyForGoal(100000, 12, 0, 12);
  const i = 1.12 ** (1 / 12) - 1;
  near((m * ((1 + i) ** 12 - 1)) / i, 100000);
  const mStart = monthlyForGoal(100000, 12, 0, 12, "start");
  assert.ok(mStart < m);
  near(mStart * (1 + i), m);
  assert.ok(Number.isNaN(monthlyForGoal(10000, 12, 0, -100)));
});

test("monthsForGoal solver at 0% and >0% return", () => {
  near(monthsForGoal(12000, 1000, 0, 0), 12);
  assert.equal(monthsForGoal(5000, 500, 6000, 8), 0);
  assert.equal(monthsForGoal(5000, 0, 1000, 0), Infinity);

  const m = monthlyForGoal(500000, 36, 50000, 10, "end");
  near(monthsForGoal(500000, m, 50000, 10, "end"), 36, 0.05);

  const mStart = monthlyForGoal(500000, 36, 50000, 10, "start");
  near(monthsForGoal(500000, mStart, 50000, 10, "start"), 36, 0.05);

  assert.ok(Number.isNaN(monthsForGoal(50000, 1000, 0, -100)));
});

test("inflateTarget and savingsSchedule", () => {
  const inf = inflateTarget(100000, 10, 24);
  near(inf.nominalTarget, 121000);
  const m = monthlyForGoal(121000, 24, 10000, 8);
  const sched = savingsSchedule(24, 10000, m, 8);
  assert.equal(sched.length, 24);
  near(sched[23].balance, 121000, 1);
});

/* ---------- Retirement Planner ---------- */
test("retirement with 0% rates is simple arithmetic", () => {
  const r = retirement({
    age: 30,
    retireAge: 60,
    lifeExpectancy: 80,
    monthlyExpenseToday: 1000,
    inflation: 0,
    returnBefore: 0,
    returnAfter: 0,
    savings: 0,
  });
  near(r.corpus, 1000 * 240);
  near(r.monthlySaving, 240000 / 360);
  assert.equal(r.onTrack, false);
});

test("retirement: inflation equal to return keeps the corpus at expenses × months", () => {
  const r = retirement({
    age: 40,
    retireAge: 60,
    lifeExpectancy: 85,
    monthlyExpenseToday: 500,
    inflation: 6,
    returnBefore: 10,
    returnAfter: 6,
    savings: 10000,
  });
  near(r.corpus, r.expenseAtRetirement * 300, 0.5);
  assert.ok(r.monthlySaving > 0);
});

test("retirement: pension offset (inflation-linked & fixed)", () => {
  const base = retirement({
    age: 35,
    retireAge: 60,
    lifeExpectancy: 85,
    monthlyExpenseToday: 100000,
    inflation: 8,
    returnBefore: 12,
    returnAfter: 8,
    savings: 500000,
  });
  const withLinkedPension = retirement({
    age: 35,
    retireAge: 60,
    lifeExpectancy: 85,
    monthlyExpenseToday: 100000,
    inflation: 8,
    returnBefore: 12,
    returnAfter: 8,
    savings: 500000,
    otherIncomeMonthly: 40000,
    otherIncomeType: "inflation-linked",
  });
  const withFixedPension = retirement({
    age: 35,
    retireAge: 60,
    lifeExpectancy: 85,
    monthlyExpenseToday: 100000,
    inflation: 8,
    returnBefore: 12,
    returnAfter: 8,
    savings: 500000,
    otherIncomeMonthly: 40000,
    otherIncomeType: "fixed",
  });
  near(withLinkedPension.corpus, base.corpus * 0.6, 5);
  assert.ok(withFixedPension.corpus < base.corpus);
  assert.ok(withFixedPension.corpus > withLinkedPension.corpus);
});

test("retirement: step-up savings, employer PF, gratuity, and trajectory lands near 0", () => {
  const inputs = {
    age: 30,
    retireAge: 60,
    lifeExpectancy: 85,
    monthlyExpenseToday: 100000,
    inflation: 8,
    returnBefore: 12,
    returnAfter: 9,
    savings: 500000,
    annualStepUpPct: 6,
    employerPFMonthly: 15000,
    lumpSumAtRetirement: 3000000,
    plannedExpenses: [{ label: "Hajj", age: 50, amountToday: 1500000 }],
  };
  const r = retirement(inputs);
  const sim = simulateRetirementPath(inputs, r.monthlySaving);
  assert.equal(sim.runsOutAge, null);
  near(sim.endingBalance, 0, 500);
});

test("retirement: already-funded surplus, zero expense, and invalid inputs", () => {
  const surplus = retirement({
    age: 40,
    retireAge: 60,
    lifeExpectancy: 85,
    monthlyExpenseToday: 50000,
    inflation: 6,
    returnBefore: 10,
    returnAfter: 8,
    savings: 50000000,
  });
  assert.equal(surplus.onTrack, true);
  assert.equal(surplus.monthlySaving, 0);
  assert.equal(surplus.shortfall, 0);
  assert.ok(surplus.surplus > 0);

  const zeroExp = retirement({
    age: 30,
    retireAge: 60,
    lifeExpectancy: 80,
    monthlyExpenseToday: 0,
    inflation: 8,
    returnBefore: 10,
    returnAfter: 8,
    savings: 0,
  });
  assert.equal(zeroExp.corpus, 0);
  assert.equal(zeroExp.monthlySaving, 0);

  assert.ok(
    Number.isNaN(
      retirement({
        age: 30,
        retireAge: 60,
        lifeExpectancy: 80,
        monthlyExpenseToday: 1000,
        inflation: 5,
        returnBefore: 10,
        returnAfter: -100,
        savings: 0,
      }).corpus,
    ),
  );
  assert.ok(
    Number.isNaN(
      retirement({
        age: 100,
        retireAge: 105,
        lifeExpectancy: 110,
        monthlyExpenseToday: 1000,
        inflation: 5,
        returnBefore: 10,
        returnAfter: 8,
        savings: 0,
      }).corpus,
    ),
  );
});

test("moneyLastsUntil reverse solver", () => {
  const exact = moneyLastsUntil({
    currentAge: 60,
    currentCorpus: 1200000,
    monthlyExpenseToday: 10000,
    inflation: 0,
    returnRate: 0,
    maxAge: 100,
  });
  near(exact.yearsLasted, 10, 0.1);
  near(exact.runsOutAge ?? 0, 70, 0.1);
  assert.equal(exact.lastsBeyondMaxAge, false);

  const forever = moneyLastsUntil({
    currentAge: 60,
    currentCorpus: 50000000,
    monthlyExpenseToday: 50000,
    inflation: 5,
    returnRate: 10,
    otherIncomeMonthly: 20000,
    otherIncomeType: "inflation-linked",
    maxAge: 100,
  });
  assert.equal(forever.lastsBeyondMaxAge, true);
  assert.equal(forever.runsOutAge, null);
  assert.ok(forever.balanceAtMaxAge > 0);
});

/* ---------- FIRE ---------- */
test("fire basics, already FI, Coast FIRE, monthly mode & savings rate", () => {
  const r = fire(40000, 4, 0, 100000, 0);
  assert.equal(r.target, 1000000);
  assert.equal(r.years, 10);
  assert.ok(Number.isNaN(fire(40000, 4, 0, 0, 0).years));

  const already = fire(40000, 4, 1200000, 10000, 5);
  assert.equal(already.alreadyFI, true);
  assert.equal(already.years, 0);

  const coast = fire(1200000, 4, 5000000, 600000, 7, {
    currentAge: 30,
    traditionalRetireAge: 60,
    partTimeIncome: 400000,
  });
  // target = 30,000,000; Coast FIRE = 30,000,000 / 1.07^30
  near(coast.coastFireTarget ?? 0, 30000000 / 1.07 ** 30, 1);
  near(coast.baristaTarget, (1200000 - 400000) / 0.04, 1);
  assert.ok(coast.swrSensitivity.length === 5);

  const monthlyFire = fire(1200000, 4, 2000000, 600000, 7, { monthly: true });
  const annualFire = fire(1200000, 4, 2000000, 600000, 7, { monthly: false });
  assert.ok(monthlyFire.years <= annualFire.years);

  const sr50 = fireYearsFromSavingsRate(50, 5, 4);
  assert.ok(sr50 > 14 && sr50 < 20);
});

/* ---------- Inflation & Rupee Depreciation ---------- */
test("inflation, implied rate, 0 years, deflation, scenarios & rupee depreciation", () => {
  const r = inflation(100, 10, 2);
  near(r.futureCost, 121);
  near(r.todaysValue, 82.64);
  near(impliedRate(100, 121, 2), 10);

  const zero = inflation(5000, 12, 0);
  assert.equal(zero.futureCost, 5000);
  assert.equal(zero.todaysValue, 5000);
  assert.equal(zero.lostPercent, 0);

  const defl = inflation(1000, -10, 1);
  near(defl.futureCost, 900);

  const series = inflationSeries(1000, 10, 5, [5, 10, 15]);
  assert.equal(series.length, 6);
  near(series[5].scenarios[10], 1610.51, 0.05);

  const dep = rupeeDepreciation(280000, 280, 7, 10);
  assert.ok(dep !== null);
  near(dep.usdValueToday, 1000);
  assert.ok(dep.futureUsdRate > 280);
  assert.ok(dep.usdValueThen < 1000);
});

/* ---------- Education Fund ---------- */
test("education fund adds rising yearly fees, spread timing, fx & multi-child", () => {
  const r = educationFund(1000, 0, 2, 10, 0, 0);
  near(r.total, 2100);
  near(r.needed, 2100);

  const spread = educationFund(1000, 0, 2, 10, 0, 10);
  const spread2 = educationFund(1000, 2, 2, 10, 0, 10);
  const start2 = educationFund(1000, 2, 2, 10, 0, 10, "start");
  const start = educationFund(1000, 0, 2, 10, 0, 10, "start");
  near(spread.total, 2100);
  near(spread.needed, 1000 + 1100 / 1.1);
  near(start.needed, 2100);
  assert.ok(spread2.monthly < start2.monthly);

  const fractional = educationFund(1000, 0, 2.5, 0, 0, 0);
  near(fractional.total, 2500);

  const abroad = educationFundAdvanced({
    id: "1",
    name: "Amina",
    yearlyCostToday: 20000,
    currency: "USD",
    exchangeRate: 280,
    pkrDepreciationPct: 5,
    yearsUntil: 10,
    duration: 4,
    feeInflation: 4,
    savings: 0,
    annualReturn: 11,
    timing: "spread",
  });
  assert.ok(abroad.effectiveFeeGrowthPct > 9);
  assert.ok(abroad.totalPkr > 20000 * 280 * 4);
  assert.ok(abroad.lumpSumTodayPkr > 0);
  assert.equal(abroad.schedule.length, 14);

  const multi = combineEducationPlans([
    {
      id: "1",
      name: "Child 1",
      yearlyCostToday: 500000,
      currency: "PKR",
      exchangeRate: 1,
      pkrDepreciationPct: 0,
      yearsUntil: 5,
      duration: 4,
      feeInflation: 10,
      savings: 0,
      annualReturn: 10,
      timing: "spread",
    },
    {
      id: "2",
      name: "Child 2",
      yearlyCostToday: 500000,
      currency: "PKR",
      exchangeRate: 1,
      pkrDepreciationPct: 0,
      yearsUntil: 10,
      duration: 4,
      feeInflation: 10,
      savings: 0,
      annualReturn: 10,
      timing: "spread",
    },
  ]);
  near(
    multi.combinedMonthlyPkr,
    multi.items[0].result.monthlyPkr + multi.items[1].result.monthlyPkr,
  );
  assert.equal(multi.combinedSchedule.length, 14);
});

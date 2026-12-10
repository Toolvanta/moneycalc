import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bonusSchedule,
  calendarMonthOf,
  committeeComparison,
  cpiSentence,
  formatBonuses,
  futureCostSentence,
  monthlyForGoalWithBonus,
  monthsForGoalWithBonus,
  parseBonuses,
  priceMemoryRows,
  priorityFill,
} from "./planner.ts";
import { monthlyForGoal } from "./goals.ts";

const near = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);
const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-IN")}`;

test("bonus list parses and drops bad parts", () => {
  assert.deepEqual(parseBonuses("4:50000; 13:1; x; 6:30000"), [
    { month: 4, amount: 50000 },
    { month: 6, amount: 30000 },
  ]);
  assert.equal(formatBonuses([{ month: 4, amount: 50000 }]), "4:50000");
  assert.deepEqual(parseBonuses(""), []);
});

test("plan month 1 after a December start is January", () => {
  assert.equal(calendarMonthOf(1, 11), 1);
  assert.equal(calendarMonthOf(12, 11), 12);
  assert.equal(calendarMonthOf(13, 11), 1);
});

test("Eid bonus at 0% return: Rs 10,000 a month plus Rs 50,000 each April over 24 months", () => {
  // Start in January (startMonth0 = 0): plan month 1 is February, so April falls in months 3 and 15.
  const rows = bonusSchedule(24, 0, 10000, 0, "end", [{ month: 4, amount: 50000 }], 0);
  assert.equal(rows.at(-1)?.balance, 24 * 10000 + 2 * 50000);
  assert.equal(rows[2].bonus, 50000);
  assert.equal(rows[3].bonus, 0);
});

test("monthly needed falls by the bonuses and matches the plain formula without them", () => {
  near(monthlyForGoalWithBonus(340000, 24, 0, 0, "end", [{ month: 4, amount: 50000 }], 0), 10000);
  near(monthlyForGoalWithBonus(1000000, 36, 100000, 8, "end", [], 0), monthlyForGoal(1000000, 36, 100000, 8, "end"), 0.001);
  near(monthlyForGoalWithBonus(1000000, 36, 100000, 8, "start", [], 5), monthlyForGoal(1000000, 36, 100000, 8, "start"), 0.001);
  assert.equal(monthlyForGoalWithBonus(100, 12, 500, 0, "end", [], 0), 0);
  assert.ok(Number.isNaN(monthlyForGoalWithBonus(100, 0, 0, 0, "end", [], 0)));
});

test("months needed with bonuses", () => {
  // Rs 10,000 a month plus Rs 50,000 in month 3 (April, start January) reaches Rs 100,000 in month 5.
  assert.equal(monthsForGoalWithBonus(100000, 10000, 0, 0, "end", [{ month: 4, amount: 50000 }], 0), 5);
  assert.equal(monthsForGoalWithBonus(100000, 10000, 0, 0, "end", [], 0), 10);
  assert.equal(monthsForGoalWithBonus(100000, 0, 0, 0, "end", [], 0, 120), Infinity);
  assert.equal(monthsForGoalWithBonus(100, 10, 200, 0, "end", [], 0), 0);
});

test("committee of 10 at Rs 10,000 against saving the same amount", () => {
  const rows = committeeComparison(10000, 10, 0);
  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((r) => [r.turn, r.payoutMonth, r.payout, r.paidByThen, r.savingsByThen]),
    [
      [1, 1, 100000, 10000, 10000],
      [5, 5, 100000, 50000, 50000],
      [10, 10, 100000, 100000, 100000],
    ],
  );
  const withReturn = committeeComparison(10000, 10, 12);
  assert.ok(withReturn[2].savingsByThen > 100000);
  assert.deepEqual(committeeComparison(10000, 1, 0), []);
  assert.deepEqual(committeeComparison(0, 10, 0), []);
});

test("priority fill at 0%: emergency fund first, then the car", () => {
  const r = priorityFill(
    [
      { name: "Emergency fund", target: 600000, current: 150000 },
      { name: "Car", target: 1500000, current: 250000 },
    ],
    50000,
    0,
  );
  // 450,000 short at 50,000 a month: 9 months. Then 1,250,000 at 50,000: 25 more months.
  assert.deepEqual(r.doneMonth, [9, 34]);
  assert.deepEqual(r.startMonth, [1, 10]);
});

test("priority fill passes leftover money to the next goal in the same month", () => {
  const r = priorityFill(
    [
      { name: "A", target: 25000, current: 0 },
      { name: "B", target: 20000, current: 0 },
    ],
    10000,
    0,
  );
  // Month 3: A needs 5,000, the other 5,000 starts B. B: 5,000 + 10,000 + 10,000 = 20,000 by month 5.
  assert.deepEqual(r.doneMonth, [3, 5]);
  assert.deepEqual(r.startMonth, [1, 3]);
});

test("priority fill: funded goals, zero budget and invalid rate", () => {
  const done = priorityFill([{ name: "A", target: 100, current: 200 }], 0, 0);
  assert.deepEqual(done.doneMonth, [0]);
  const stuck = priorityFill([{ name: "A", target: 100, current: 0 }], 0, 0);
  assert.deepEqual(stuck.doneMonth, [null]);
  const bad = priorityFill([{ name: "A", target: 100, current: 0 }], 10, -100);
  assert.deepEqual(bad.doneMonth, [null]);
});

test("price memory: implied yearly change per item", () => {
  const rows = priceMemoryRows([
    { label: "20 kg atta bag", then: 1000, now: 2000, years: 5 },
    { label: "Petrol, 1 litre", then: 0, now: 250, years: 3 },
    { label: "School fee", then: 5000, now: 5000, years: 2 },
  ]);
  near(rows[0].annualPct, (2 ** (1 / 5) - 1) * 100, 1e-9);
  near(rows[0].totalPct, 100);
  assert.equal(rows[1].error, "Enter the price then.");
  assert.equal(rows[2].annualPct, 0);
});

test("CPI sentences read the right way round", () => {
  assert.equal(cpiSentence(10000, 2015, 2024, 25000, rs), "Rs 10,000 in 2015 bought what about Rs 25,000 buys in 2024.");
  assert.equal(cpiSentence(10000, 2024, 2015, 4000, rs), "Rs 10,000 in 2024 buys what about Rs 4,000 bought in 2015.");
  assert.match(cpiSentence(1, 2020, 2020, 1, rs), /same/);
  assert.equal(
    futureCostSentence(10000, 10, 10, 25937.42, rs),
    "What costs Rs 10,000 today may cost about Rs 25,937 in 10 years at 10% a year.",
  );
  assert.match(futureCostSentence(10000, 1, -2, 9800, rs), /^At -2% a year/);
});

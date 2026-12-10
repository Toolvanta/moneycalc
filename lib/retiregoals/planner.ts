// Savings and inflation helpers added for Money Planner: bonus (Eid) deposits, a committee (BC)
// comparison, priority filling of several goals, a price-memory list and plain result sentences.
// Pure arithmetic on the user's own numbers. No rates are suggested.

import { isValidRate, monthlyRate, type DepositTiming } from "./goals.ts";

/** A one-off deposit made every year in a calendar month (1 = January). */
export type BonusDeposit = { month: number; amount: number };

/** "4:50000;6:30000" -> [{month: 4, amount: 50000}, {month: 6, amount: 30000}]. Bad parts are skipped. */
export function parseBonuses(spec: string): BonusDeposit[] {
  return spec
    .split(/[;\n]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [m, a] = part.split(":").map((x) => Number(x.trim()));
      return { month: m, amount: a };
    })
    .filter((b) => Number.isInteger(b.month) && b.month >= 1 && b.month <= 12 && Number.isFinite(b.amount) && b.amount > 0);
}

export function formatBonuses(list: BonusDeposit[]): string {
  return list.map((b) => `${b.month}:${b.amount}`).join(";");
}

/** Calendar month (1-12) of plan month n, where plan month 1 is the month after `startMonth0` (0 = January). */
export function calendarMonthOf(n: number, startMonth0: number): number {
  return ((startMonth0 + n) % 12) + 1;
}

export type BonusScheduleRow = {
  month: number;
  deposit: number;
  bonus: number;
  interest: number;
  principalTotal: number;
  balance: number;
};

/**
 * Month-by-month balance with a regular deposit plus yearly bonus deposits.
 * Bonuses follow the same timing rule as the regular deposit (start or end of month).
 */
export function bonusSchedule(
  months: number,
  current: number,
  monthlyDeposit: number,
  annualReturn: number,
  timing: DepositTiming,
  bonuses: BonusDeposit[],
  startMonth0: number,
): BonusScheduleRow[] {
  const n = Math.max(0, Math.round(months));
  if (!isValidRate(annualReturn) || !Number.isFinite(current) || !Number.isFinite(monthlyDeposit)) return [];
  const i = monthlyRate(annualReturn);
  const rows: BonusScheduleRow[] = [];
  let balance = current;
  let principalTotal = current;
  for (let m = 1; m <= n; m++) {
    const cal = calendarMonthOf(m, startMonth0);
    const bonus = bonuses.filter((b) => b.month === cal).reduce((s, b) => s + b.amount, 0);
    const add = monthlyDeposit + bonus;
    let interest: number;
    if (timing === "start") {
      balance += add;
      interest = balance * i;
      balance += interest;
    } else {
      interest = balance * i;
      balance += interest + add;
    }
    principalTotal += add;
    rows.push({ month: m, deposit: monthlyDeposit, bonus, interest, principalTotal, balance });
  }
  return rows;
}

/**
 * Monthly deposit needed to reach `target` in `months` when bonus deposits also go in.
 * The balance is linear in the deposit, so: deposit = (target - balance with deposit 0) / (balance of 1 per month from 0).
 */
export function monthlyForGoalWithBonus(
  target: number,
  months: number,
  current: number,
  annualReturn: number,
  timing: DepositTiming,
  bonuses: BonusDeposit[],
  startMonth0: number,
): number {
  if (!Number.isFinite(target) || !Number.isFinite(months) || months < 1 || !isValidRate(annualReturn)) return NaN;
  const base = bonusSchedule(months, current, 0, annualReturn, timing, bonuses, startMonth0).at(-1)?.balance ?? current;
  const remaining = target - base;
  if (remaining <= 0) return 0;
  const unit = bonusSchedule(months, 0, 1, annualReturn, timing, [], startMonth0).at(-1)?.balance ?? 0;
  return unit > 0 ? remaining / unit : NaN;
}

/** Whole months until the balance reaches `target` (bonuses included), or Infinity within `maxMonths`. */
export function monthsForGoalWithBonus(
  target: number,
  monthlyDeposit: number,
  current: number,
  annualReturn: number,
  timing: DepositTiming,
  bonuses: BonusDeposit[],
  startMonth0: number,
  maxMonths = 1200,
): number {
  if (!Number.isFinite(target) || !Number.isFinite(monthlyDeposit) || monthlyDeposit < 0 || !isValidRate(annualReturn)) return NaN;
  if (current >= target) return 0;
  const rows = bonusSchedule(maxMonths, current, monthlyDeposit, annualReturn, timing, bonuses, startMonth0);
  const hit = rows.find((r) => r.balance >= target - 1e-6);
  return hit ? hit.month : Infinity;
}

// ---------------------------------------------------------------------------------------------
// Committee (BC) instead of saving
// ---------------------------------------------------------------------------------------------

export type CommitteeTurn = {
  label: "Early turn" | "Middle turn" | "Last turn";
  turn: number;
  /** Plan month in which the pot is received (turn 1 = month 1). */
  payoutMonth: number;
  payout: number;
  /** What the member has paid in by the payout month. */
  paidByThen: number;
  /** Savings plan balance in the same month at the same monthly amount. */
  savingsByThen: number;
};

/**
 * A committee of `members` people paying `monthly` each: the pot is monthly x members, paid to one
 * member each month in turn. Everyone pays monthly x members in total and receives the same pot, with
 * no interest. Compared with saving the same amount at `annualReturn` (end-of-month deposits).
 */
export function committeeComparison(monthly: number, members: number, annualReturn: number): CommitteeTurn[] {
  if (!Number.isFinite(monthly) || monthly <= 0 || !Number.isInteger(members) || members < 2 || !isValidRate(annualReturn)) return [];
  const i = monthlyRate(annualReturn);
  const savingsAt = (n: number) => (i === 0 ? monthly * n : (monthly * ((1 + i) ** n - 1)) / i);
  const turns: [CommitteeTurn["label"], number][] = [
    ["Early turn", 1],
    ["Middle turn", Math.ceil(members / 2)],
    ["Last turn", members],
  ];
  return turns.map(([label, turn]) => ({
    label,
    turn,
    payoutMonth: turn,
    payout: monthly * members,
    paidByThen: monthly * turn,
    savingsByThen: savingsAt(turn),
  }));
}

// ---------------------------------------------------------------------------------------------
// Several goals filled in priority order from one monthly budget
// ---------------------------------------------------------------------------------------------

export type PriorityGoal = { name: string; target: number; current: number };
export type PriorityResult = {
  /** Plan month each goal is fully funded (0 if already funded), or null if not within maxMonths. */
  doneMonth: (number | null)[];
  /** Month in which money first starts going to each goal (0 when it already has savings or comes first). */
  startMonth: (number | null)[];
  months: number;
};

/**
 * Every month all balances earn the return; then the whole budget goes to the first goal in the list
 * that is not yet funded. Money left over once that goal hits its target flows to the next goal.
 */
export function priorityFill(goals: PriorityGoal[], monthlyBudget: number, annualReturn: number, maxMonths = 600): PriorityResult {
  const n = goals.length;
  const doneMonth: (number | null)[] = goals.map((g) => (g.current >= g.target ? 0 : null));
  const startMonth: (number | null)[] = goals.map(() => null);
  if (!isValidRate(annualReturn) || !Number.isFinite(monthlyBudget) || monthlyBudget < 0) return { doneMonth, startMonth, months: 0 };
  const i = monthlyRate(annualReturn);
  const bal = goals.map((g) => Math.max(0, g.current));
  let m = 0;
  while (m < maxMonths && doneMonth.some((d) => d === null)) {
    m++;
    for (let k = 0; k < n; k++) bal[k] *= 1 + i;
    for (let k = 0; k < n; k++) if (doneMonth[k] === null && bal[k] >= goals[k].target) doneMonth[k] = m;
    let left = monthlyBudget;
    for (let k = 0; k < n && left > 1e-9; k++) {
      if (doneMonth[k] !== null) continue;
      if (startMonth[k] === null) startMonth[k] = m;
      const need = goals[k].target - bal[k];
      const put = Math.min(need, left);
      bal[k] += put;
      left -= put;
      if (bal[k] >= goals[k].target - 1e-6) doneMonth[k] = m;
    }
    if (monthlyBudget === 0 && i <= 0) break;
  }
  return { doneMonth, startMonth, months: m };
}

// ---------------------------------------------------------------------------------------------
// Inflation: price memory and plain sentences
// ---------------------------------------------------------------------------------------------

export type PriceMemoryItem = { label: string; then: number; now: number; years: number };
export type PriceMemoryRow = PriceMemoryItem & { annualPct: number; totalPct: number; error: string };

/** Implied average yearly change between a price then and now: (now / then)^(1 / years) - 1. */
export function priceMemoryRows(items: PriceMemoryItem[]): PriceMemoryRow[] {
  return items.map((it) => {
    const bad =
      !(it.then > 0) ? "Enter the price then." : !(it.now > 0) ? "Enter the price now." : !(it.years > 0) ? "Enter the years between." : "";
    if (bad) return { ...it, annualPct: NaN, totalPct: NaN, error: bad };
    return {
      ...it,
      annualPct: ((it.now / it.then) ** (1 / it.years) - 1) * 100,
      totalPct: (it.now / it.then - 1) * 100,
      error: "",
    };
  });
}

/**
 * Sentence for a CPI conversion. Forward (older year to newer): "Rs 10,000 in 2015 bought what about Rs X buys in 2024."
 * Backward: "Rs 10,000 in 2024 buys what about Rs X bought in 2015." `fmt` formats money with its symbol.
 */
export function cpiSentence(amount: number, fromYear: number, toYear: number, converted: number, fmt: (n: number) => string): string {
  if (fromYear === toYear) return `${fmt(amount)} in ${fromYear} is the same amount in the same year.`;
  if (toYear > fromYear) return `${fmt(amount)} in ${fromYear} bought what about ${fmt(converted)} buys in ${toYear}.`;
  return `${fmt(amount)} in ${fromYear} buys what about ${fmt(converted)} bought in ${toYear}.`;
}

/** Sentence for the future-cost tab: "What costs Rs 10,000 today may cost about Rs X in 10 years at 10% a year." */
export function futureCostSentence(amount: number, years: number, ratePct: number, future: number, fmt: (n: number) => string): string {
  const y = years === 1 ? "1 year" : `${years} years`;
  if (ratePct < 0) return `At ${ratePct}% a year, what costs ${fmt(amount)} today may cost about ${fmt(future)} in ${y}.`;
  return `What costs ${fmt(amount)} today may cost about ${fmt(future)} in ${y} at ${ratePct}% a year.`;
}

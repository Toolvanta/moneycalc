// Personal budget maths. Rates are percentages, e.g. 24 for 24% APR; interest compounds monthly.

/** Splits income into needs / wants / savings (default 50/30/20). */
export function split(income: number, pct: [number, number, number] = [50, 30, 20]) {
  const [n, w, s] = pct.map((p) => (income * p) / 100);
  return { needs: n, wants: w, savings: s };
}

// ---------- 50/30/20 Budget planner ----------

export type IncomeFrequency = "monthly" | "biweekly" | "weekly" | "yearly";

export type Earner = {
  id: string;
  label: string;
  amount: number;
  frequency: IncomeFrequency;
};

export type BudgetPreset = {
  id: string;
  label: string;
  pct: [number, number, number];
  hint: string;
};

export const BUDGET_PRESETS: BudgetPreset[] = [
  { id: "50-30-20", label: "50 / 30 / 20", pct: [50, 30, 20], hint: "Classic balanced rule" },
  { id: "70-20-10", label: "70 / 20 / 10", pct: [70, 20, 10], hint: "Higher essential living costs" },
  { id: "60-20-20", label: "60 / 20 / 20", pct: [60, 20, 20], hint: "Essential-heavy with 20% saving" },
  { id: "80-20", label: "80 / 20", pct: [80, 0, 20], hint: "All spending (80%) + Savings (20%)" },
];

/** Converts an income amount in a given pay frequency to its monthly equivalent. */
export function toMonthlyIncome(amount: number, frequency: IncomeFrequency): number {
  if (!Number.isFinite(amount) || amount < 0) return 0;
  switch (frequency) {
    case "monthly":
      return amount;
    case "biweekly":
      return (amount * 26) / 12;
    case "weekly":
      return (amount * 52) / 12;
    case "yearly":
      return amount / 12;
  }
}

/** Sums monthly-equivalent income across multiple earners. */
export function totalMonthlyIncome(earners: Earner[]): number {
  return earners.reduce((sum, e) => sum + toMonthlyIncome(e.amount, e.frequency), 0);
}

/**
 * Rebalances a 3-element percentage tuple when one slider changes so the sum remains exactly 100.
 * Distributes the remaining (100 - clampedNext) across the other two buckets proportionally.
 */
export function rebalancePercentages(
  current: [number, number, number],
  changedIndex: 0 | 1 | 2,
  nextValue: number,
): [number, number, number] {
  const clamped = Math.max(0, Math.min(100, Math.round(nextValue)));
  const remaining = 100 - clamped;
  const others = ([0, 1, 2] as const).filter((i) => i !== changedIndex);
  const [iA, iB] = others;
  const sumOthers = Math.max(0, current[iA]) + Math.max(0, current[iB]);

  let valA: number;
  let valB: number;
  if (sumOthers <= 0) {
    valA = Math.floor(remaining / 2);
    valB = remaining - valA;
  } else {
    valA = Math.round((Math.max(0, current[iA]) / sumOthers) * remaining);
    valB = remaining - valA;
  }
  const next: [number, number, number] = [...current];
  next[changedIndex] = clamped;
  next[iA] = valA;
  next[iB] = valB;
  return next;
}

export type BudgetBucket = "needs" | "wants" | "savings";

export type BudgetLineItem = {
  id: string;
  name: string;
  amount: number;
  bucket: BudgetBucket;
  expenseCategory?: string;
};

/** Aggregates line items into Needs, Wants, Savings, and total assigned. */
export function classifyLineItems(items: BudgetLineItem[]): {
  needs: number;
  wants: number;
  savings: number;
  total: number;
} {
  let needs = 0;
  let wants = 0;
  let savings = 0;
  for (const item of items) {
    const val = Number.isFinite(item.amount) && item.amount > 0 ? item.amount : 0;
    if (item.bucket === "needs") needs += val;
    else if (item.bucket === "wants") wants += val;
    else savings += val;
  }
  return { needs, wants, savings, total: needs + wants + savings };
}

/** Zero-based budgeting remainder check (income minus total assigned). */
export function zeroBasedSummary(income: number, assigned: number): {
  assigned: number;
  remainder: number;
  status: "balanced" | "unassigned" | "over";
} {
  const remainder = income - assigned;
  if (Math.abs(remainder) < 0.01) return { assigned, remainder: 0, status: "balanced" };
  return { assigned, remainder, status: remainder > 0 ? "unassigned" : "over" };
}

export type BudgetComparison = {
  target: { needs: number; wants: number; savings: number };
  actual: { needs: number | null; wants: number | null; savings: number | null };
  hasAnyActual: boolean;
  totalSpent: number;
  impliedSavings: number;
  overspent: boolean;
};

/** Compares target split against optional/partial actual amounts. */
export function compareBudget(
  income: number,
  pct: [number, number, number],
  actual: { needs?: number; wants?: number; savings?: number },
): BudgetComparison {
  const target = split(income, pct);
  const n = actual.needs !== undefined && Number.isFinite(actual.needs) ? actual.needs : null;
  const w = actual.wants !== undefined && Number.isFinite(actual.wants) ? actual.wants : null;
  const s = actual.savings !== undefined && Number.isFinite(actual.savings) ? actual.savings : null;
  const hasAnyActual = n !== null || w !== null || s !== null;
  const totalSpent = (n ?? 0) + (w ?? 0);
  const impliedSavings = income - totalSpent;
  return {
    target,
    actual: { needs: n, wants: w, savings: s },
    hasAnyActual,
    totalSpent,
    impliedSavings,
    overspent: impliedSavings < -0.005,
  };
}

// ---------- Expense tracker ----------

export type ExpenseType = "expense" | "income";

export type Expense = {
  id: string;
  date: string;
  category: string;
  note: string;
  amount: number;
  type?: ExpenseType;
  paymentMethod?: string;
  recurringRuleId?: string;
};

export type CategoryDef = {
  name: string;
  color: string;
};

export type RecurringRule = {
  id: string;
  note: string;
  category: string;
  amount: number;
  dayOfMonth: number;
  type: ExpenseType;
  paymentMethod: string;
  active: boolean;
};

export type BudgetProgressItem = {
  category: string;
  spent: number;
  budget: number;
  remaining: number;
  pct: number;
  overBudget: boolean;
  nearLimit: boolean;
};

/** Sums amounts by a key, largest first. */
export function sumBy<T extends { amount: number }>(items: T[], key: (t: T) => string): [string, number][] {
  const m = new Map<string, number>();
  for (const i of items) m.set(key(i), (m.get(key(i)) ?? 0) + i.amount);
  return [...m].sort((a, b) => b[1] - a[1]);
}

/** Parses pasted monetary amounts like "1,500", "Rs 2,450.50", "(350.00)", or "-120". */
export function parseAmount(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return NaN;
  const isParenNeg = /^\(.*\)$/.test(trimmed);
  const cleaned = trimmed
    .replace(/^\((.*)\)$/, "$1")
    .replace(/^(PKR|Rs\.?|USD|EUR|GBP|\$|€|£)\s*/i, "")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
  if (!/^[+-]?\d+(\.\d+)?$/.test(cleaned)) return NaN;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return NaN;
  return isParenNeg ? -Math.abs(n) : n;
}

/** Summarizes total income, expenses, and net cash flow. Items without `type` count as expenses. */
export function cashFlowSummary(items: Expense[]): { income: number; expenses: number; net: number } {
  let income = 0;
  let expenses = 0;
  for (const item of items) {
    if (item.type === "income") income += item.amount;
    else expenses += item.amount;
  }
  return { income, expenses, net: income - expenses };
}

/** Computes monthly spending progress against category budgets (YYYY-MM optional; defaults to all items passed). */
export function budgetProgress(
  items: Expense[],
  budgets: Record<string, number>,
  month?: string,
): BudgetProgressItem[] {
  const filtered = items.filter((i) => i.type !== "income" && (!month || month === "all" || i.date.startsWith(month)));
  const spentMap = new Map<string, number>();
  for (const i of filtered) {
    spentMap.set(i.category, (spentMap.get(i.category) ?? 0) + i.amount);
  }
  return Object.entries(budgets)
    .filter(([, b]) => Number.isFinite(b) && b > 0)
    .map(([category, budget]) => {
      const spent = spentMap.get(category) ?? 0;
      const pct = (spent / budget) * 100;
      return {
        category,
        spent,
        budget,
        remaining: budget - spent,
        pct,
        overBudget: spent > budget + 0.005,
        nearLimit: pct >= 80 && spent <= budget + 0.005,
      };
    })
    .sort((a, b) => b.pct - a.pct);
}

/** Generates due recurring entries for `todayYmd`'s month (if dayOfMonth has arrived) without duplicating. */
export function generateDueRecurring(
  rules: RecurringRule[],
  existing: Expense[],
  todayYmd: string,
  makeId: () => string = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
): Expense[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayYmd)) return [];
  const ym = todayYmd.slice(0, 7);
  const [y, m, d] = todayYmd.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const created: Expense[] = [];

  for (const rule of rules) {
    if (!rule.active || !Number.isFinite(rule.amount) || rule.amount <= 0) continue;
    const dueDay = Math.min(Math.max(1, Math.round(rule.dayOfMonth)), daysInMonth);
    if (d < dueDay) continue;
    const alreadyExists = existing.some(
      (e) => e.recurringRuleId === rule.id && e.date.startsWith(ym),
    );
    if (alreadyExists) continue;
    const dueYmd = `${ym}-${String(dueDay).padStart(2, "0")}`;
    created.push({
      id: makeId(),
      date: dueYmd,
      category: rule.category,
      note: rule.note,
      amount: rule.amount,
      type: rule.type,
      paymentMethod: rule.paymentMethod,
      recurringRuleId: rule.id,
    });
  }
  return created;
}

/** Checks if `dateYmd` is strictly in the future relative to `todayYmd`. */
export function isFutureDate(dateYmd: string, todayYmd: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateYmd) && /^\d{4}-\d{2}-\d{2}$/.test(todayYmd) && dateYmd > todayYmd;
}

// ---------- Net worth ----------

export const ASSET_CLASSES = ["Cash", "Bank", "Gold", "Property", "Shares / Funds", "Receivables", "Other"] as const;
export const LIABILITY_CLASSES = [
  "Credit Card",
  "Car / Personal Loan",
  "Mortgage",
  "Family / Informal Debt",
  "Bills Due",
  "Other Liability",
] as const;

export const TOLA_IN_GRAMS = 11.6638;

export type Holding = {
  id: string;
  name: string;
  kind: "asset" | "liability";
  category?: string;
  value: number;
};

export type Snapshot = {
  date: string;
  assets: number;
  liabilities: number;
  net: number;
  byClass?: Record<string, number>;
};

export function netWorth(items: Holding[]) {
  const assets = items.filter((i) => i.kind === "asset").reduce((s, i) => s + i.value, 0);
  const liabilities = items.filter((i) => i.kind === "liability").reduce((s, i) => s + i.value, 0);
  return { assets, liabilities, net: assets - liabilities };
}

/** Calculates gold value from weight (tola or gram) and rate (per tola or per gram). */
export function goldValue(
  weight: number,
  weightUnit: "tola" | "gram",
  rate: number,
  rateUnit: "tola" | "gram",
): number {
  if (!Number.isFinite(weight) || !Number.isFinite(rate) || weight < 0 || rate < 0) return 0;
  const weightInGrams = weightUnit === "tola" ? weight * TOLA_IN_GRAMS : weight;
  const ratePerGram = rateUnit === "tola" ? rate / TOLA_IN_GRAMS : rate;
  return weightInGrams * ratePerGram;
}

/** Totals assets and liabilities grouped by class, plus a combined signed class map for snapshot comparison. */
export function classTotals(items: Holding[]): {
  assetsByClass: [string, number][];
  liabilitiesByClass: [string, number][];
  byClass: Record<string, number>;
} {
  const assetsMap = new Map<string, number>();
  const liabMap = new Map<string, number>();
  const byClass: Record<string, number> = {};

  for (const item of items) {
    const cls = item.category || (item.kind === "asset" ? "Other" : "Other Liability");
    if (item.kind === "asset") {
      assetsMap.set(cls, (assetsMap.get(cls) ?? 0) + item.value);
      byClass[`Asset: ${cls}`] = (byClass[`Asset: ${cls}`] ?? 0) + item.value;
    } else {
      liabMap.set(cls, (liabMap.get(cls) ?? 0) + item.value);
      byClass[`Liability: ${cls}`] = (byClass[`Liability: ${cls}`] ?? 0) + item.value;
    }
  }
  return {
    assetsByClass: [...assetsMap].sort((a, b) => b[1] - a[1]),
    liabilitiesByClass: [...liabMap].sort((a, b) => b[1] - a[1]),
    byClass,
  };
}

/** Creates or replaces the snapshot for `date` (one snapshot per calendar day), sorted chronologically. */
export function upsertSnapshot(history: Snapshot[], items: Holding[], date: string): Snapshot[] {
  const totals = netWorth(items);
  const { byClass } = classTotals(items);
  const snap: Snapshot = { date, ...totals, byClass };
  return [...history.filter((h) => h.date !== date), snap].sort((a, b) => a.date.localeCompare(b.date));
}

/** Calendar days between two YYYY-MM-DD strings (b - a). */
export function daysBetween(ymdA: string, ymdB: string): number {
  const [ya, ma, da] = ymdA.split("-").map(Number);
  const [yb, mb, db] = ymdB.split("-").map(Number);
  if (!ya || !ma || !da || !yb || !mb || !db) return 0;
  const msA = Date.UTC(ya, ma - 1, da);
  const msB = Date.UTC(yb, mb - 1, db);
  return Math.round((msB - msA) / 86_400_000);
}

/** Compares two net worth snapshots (b minus a) overall and per class. */
export function snapshotDiff(a: Snapshot, b: Snapshot): {
  assetsDelta: number;
  liabilitiesDelta: number;
  netDelta: number;
  classDeltas: { key: string; a: number; b: number; delta: number }[];
} {
  const keys = new Set([
    ...Object.keys(a.byClass ?? {}),
    ...Object.keys(b.byClass ?? {}),
  ]);
  const classDeltas = [...keys]
    .sort()
    .map((key) => {
      const va = a.byClass?.[key] ?? 0;
      const vb = b.byClass?.[key] ?? 0;
      return { key, a: va, b: vb, delta: vb - va };
    });
  return {
    assetsDelta: b.assets - a.assets,
    liabilitiesDelta: b.liabilities - a.liabilities,
    netDelta: b.net - a.net,
    classDeltas,
  };
}

// ---------- Debt payoff (snowball / avalanche / custom) ----------

export type Debt = {
  name: string;
  balance: number;
  rate: number;
  minPayment: number;
  rateMode?: "apr" | "monthly";
  kind?: "revolving" | "instalment";
  fixedMonths?: number;
};

export type Strategy = "snowball" | "avalanche" | "custom";

export type ExtraPayment = {
  id: string;
  month: number;
  amount: number;
  note?: string;
};

export type PayoffRow = {
  month: number;
  payment: number;
  interest: number;
  balance: number;
};

export type DetailedPayoffRow = PayoffRow & {
  balances: number[];
};

export type PayoffResult =
  | { ok: true; months: number; interest: number; paid: number; payoffMonth: number[]; rows: PayoffRow[] }
  | { ok: false; error: string };

export type DetailedPayoffResult =
  | { ok: true; months: number; interest: number; paid: number; payoffMonth: number[]; rows: DetailedPayoffRow[] }
  | { ok: false; error: string };

const MAX_MONTHS = 1200;

/** Converts either APR or monthly rate % into effective annual APR %. */
export function effectiveApr(rate: number, rateMode: "apr" | "monthly" = "apr"): number {
  return rateMode === "monthly" ? rate * 12 : rate;
}

/** Identifies debts whose minimum payment does not cover first month's interest. */
export function debtInterestWarnings(debts: Debt[]): { index: number; name: string; monthlyInterest: number }[] {
  const warnings: { index: number; name: string; monthlyInterest: number }[] = [];
  debts.forEach((d, index) => {
    const apr = d.kind === "instalment" ? 0 : effectiveApr(d.rate, d.rateMode);
    const monthlyInterest = (d.balance * apr) / 1200;
    if (d.balance > 0 && monthlyInterest > 0.005 && d.minPayment < monthlyInterest) {
      warnings.push({ index, name: d.name, monthlyInterest });
    }
  });
  return warnings;
}

/**
 * Pays every debt's minimum each month, then puts the rest of `budget` (plus any one-time extras) on the target debt.
 * Paid-off minimums roll over. Includes per-debt balances in every monthly row.
 */
export function payoffPlanDetailed(
  debts: Debt[],
  budget: number,
  strategy: Strategy,
  extras: ExtraPayment[] = [],
): DetailedPayoffResult {
  if (!debts.length) return { ok: false, error: "Add at least one debt." };
  const normalized = debts.map((d) => {
    const apr = d.kind === "instalment" ? 0 : effectiveApr(d.rate, d.rateMode);
    const min =
      d.kind === "instalment" && d.fixedMonths && d.fixedMonths > 0 && d.minPayment <= 0
        ? d.balance / d.fixedMonths
        : d.minPayment;
    return { ...d, apr, min };
  });

  const mins = normalized.reduce((s, d) => s + d.min, 0);
  if (budget < mins - 0.005) {
    return { ok: false, error: "Monthly budget is less than the total of minimum payments." };
  }

  const bal = normalized.map((d) => d.balance);
  const order = normalized
    .map((_, i) => i)
    .sort((a, b) => {
      if (strategy === "custom") return a - b;
      if (strategy === "snowball") return normalized[a].balance - normalized[b].balance;
      return normalized[b].apr - normalized[a].apr || normalized[a].balance - normalized[b].balance;
    });

  const extrasByMonth = new Map<number, number>();
  for (const ex of extras) {
    const m = Math.round(ex.month);
    if (m >= 1 && Number.isFinite(ex.amount) && ex.amount > 0) {
      extrasByMonth.set(m, (extrasByMonth.get(m) ?? 0) + ex.amount);
    }
  }

  const payoffMonth = normalized.map(() => 0);
  const rows: DetailedPayoffRow[] = [];
  let totalInterest = 0;
  let totalPaid = 0;

  for (let m = 1; bal.some((b) => b > 0.005); m++) {
    if (m > MAX_MONTHS) return { ok: false, error: "These payments never clear the debt; raise the monthly budget." };
    let interest = 0;
    bal.forEach((b, i) => {
      const add = b > 0 ? (b * normalized[i].apr) / 1200 : 0;
      bal[i] += add;
      interest += add;
    });

    const monthBudget = budget + (extrasByMonth.get(m) ?? 0);
    let left = monthBudget;

    bal.forEach((b, i) => {
      const pay = Math.min(b, normalized[i].min, left);
      bal[i] -= pay;
      left -= pay;
    });

    for (const i of order) {
      if (left <= 0) break;
      const pay = Math.min(bal[i], left);
      bal[i] -= pay;
      left -= pay;
    }

    bal.forEach((b, i) => {
      if (b <= 0.005 && !payoffMonth[i] && normalized[i].balance > 0) {
        bal[i] = 0;
        payoffMonth[i] = m;
      }
    });

    const payment = monthBudget - left;
    totalInterest += interest;
    totalPaid += payment;
    rows.push({
      month: m,
      payment,
      interest,
      balance: bal.reduce((s, b) => s + b, 0),
      balances: [...bal],
    });
  }

  return { ok: true, months: rows.length, interest: totalInterest, paid: totalPaid, payoffMonth, rows };
}

/** Backwards-compatible payoff plan wrapper. */
export function payoffPlan(debts: Debt[], budget: number, strategy: Strategy): PayoffResult {
  const res = payoffPlanDetailed(debts, budget, strategy);
  if (!res.ok) return res;
  return {
    ok: true,
    months: res.months,
    interest: res.interest,
    paid: res.paid,
    payoffMonth: res.payoffMonth,
    rows: res.rows.map(({ month, payment, interest, balance }) => ({ month, payment, interest, balance })),
  };
}

/**
 * Simulates paying ONLY each debt's minimum payment (no extra budget and no rollover of freed minimums).
 * Useful as a baseline to show interest saved by snowball/avalanche.
 */
export function minimumOnlyBaseline(debts: Debt[]): DetailedPayoffResult {
  if (!debts.length) return { ok: false, error: "Add at least one debt." };
  const normalized = debts.map((d) => {
    const apr = d.kind === "instalment" ? 0 : effectiveApr(d.rate, d.rateMode);
    const min =
      d.kind === "instalment" && d.fixedMonths && d.fixedMonths > 0 && d.minPayment <= 0
        ? d.balance / d.fixedMonths
        : d.minPayment;
    return { ...d, apr, min };
  });

  if (normalized.some((d) => d.balance > 0 && d.min <= 0)) {
    return { ok: false, error: "Every debt needs a minimum payment above 0 for the minimum-only baseline." };
  }

  const bal = normalized.map((d) => d.balance);
  const payoffMonth = normalized.map(() => 0);
  const rows: DetailedPayoffRow[] = [];
  let totalInterest = 0;
  let totalPaid = 0;

  for (let m = 1; bal.some((b) => b > 0.005); m++) {
    if (m > MAX_MONTHS) {
      return { ok: false, error: "Minimum payments alone never clear all debts within 100 years." };
    }
    let interest = 0;
    let payment = 0;
    bal.forEach((b, i) => {
      if (b <= 0) return;
      const add = (b * normalized[i].apr) / 1200;
      const due = b + add;
      const pay = Math.min(due, normalized[i].min);
      bal[i] = due - pay;
      interest += add;
      payment += pay;
      if (bal[i] <= 0.005) {
        bal[i] = 0;
        if (!payoffMonth[i]) payoffMonth[i] = m;
      }
    });
    totalInterest += interest;
    totalPaid += payment;
    rows.push({
      month: m,
      payment,
      interest,
      balance: bal.reduce((s, b) => s + b, 0),
      balances: [...bal],
    });
  }
  return { ok: true, months: rows.length, interest: totalInterest, paid: totalPaid, payoffMonth, rows };
}

/** Formats "YYYY-MM" + offset months as e.g. "Oct 2028". */
export function addMonthsLabel(startYm: string, offsetMonths: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(startYm);
  if (!m) return `Month ${offsetMonths}`;
  const d = new Date(Number(m[1]), Number(m[2]) - 1 + offsetMonths, 1);
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

// ---------- Credit card payoff ----------

/** Converts monthly credit card rate % (e.g. 3%) to annual APR % (36%). */
export function monthlyToApr(monthlyRatePct: number): number {
  return monthlyRatePct * 12;
}

/** Fixed monthly payment that clears `balance` in `months`. */
export function paymentForMonths(balance: number, apr: number, months: number): number {
  const r = apr / 1200;
  if (r === 0) return balance / months;
  return (balance * r) / (1 - (1 + r) ** -months);
}

/** Pays a single card with a fixed payment. Fails when the payment does not cover the interest. */
export function cardPayoff(balance: number, apr: number, payment: number): PayoffResult {
  return payoffPlan([{ name: "Card", balance, rate: apr, minPayment: 0 }], payment, "avalanche");
}

export type CardSimOptions = {
  balance: number;
  apr: number;
  mode: "fixed" | "minimum";
  fixedPayment?: number;
  minPct?: number;
  minFloor?: number;
  minIncludesInterest?: boolean;
  newPurchases?: number;
  annualFee?: number;
};

export type CardSimRow = {
  month: number;
  payment: number;
  interest: number;
  purchases: number;
  fee: number;
  balance: number;
};

export type CardSimResult =
  | { ok: true; months: number; interest: number; paid: number; fees: number; rows: CardSimRow[] }
  | { ok: false; error: string };

/**
 * Simulates paying off a credit card under either a fixed payment or a minimum-payment rule
 * (max of x% of balance [optionally + interest] and floor), with optional new monthly purchases and annual fee.
 */
export function simulateCreditCard(opts: CardSimOptions): CardSimResult {
  const {
    balance,
    apr,
    mode,
    fixedPayment = 0,
    minPct = 3,
    minFloor = 25,
    minIncludesInterest = false,
    newPurchases = 0,
    annualFee = 0,
  } = opts;

  if (!Number.isFinite(balance) || balance <= 0) return { ok: false, error: "Balance must be greater than 0." };
  if (!Number.isFinite(apr) || apr < 0) return { ok: false, error: "Interest rate must be 0 or more." };
  if (mode === "fixed" && (!Number.isFinite(fixedPayment) || fixedPayment <= 0)) {
    return { ok: false, error: "Monthly payment must be greater than 0." };
  }

  let bal = balance;
  let totalInterest = 0;
  let totalPaid = 0;
  let totalFees = 0;
  const rows: CardSimRow[] = [];

  for (let m = 1; bal > 0.005; m++) {
    if (m > MAX_MONTHS) {
      return {
        ok: false,
        error:
          mode === "minimum"
            ? "Minimum payments do not clear this card within 100 years (interest + new purchases/fees exceed minimum)."
            : "This payment never clears the card within 100 years. Increase your monthly payment.",
      };
    }

    const fee = annualFee > 0 && m % 12 === 0 ? annualFee : 0;
    const purchases = newPurchases > 0 ? newPurchases : 0;
    const interest = (bal * apr) / 1200;
    const due = bal + interest + purchases + fee;

    let desiredPay: number;
    if (mode === "fixed") {
      desiredPay = fixedPayment;
    } else {
      const pctPart = (bal * minPct) / 100 + (minIncludesInterest ? interest : 0);
      desiredPay = Math.max(pctPart, minFloor);
    }

    if (m === 1 && desiredPay <= interest + purchases && due > bal) {
      return {
        ok: false,
        error: `Payment (${desiredPay.toFixed(2)}) does not exceed month 1 interest and new charges (${(interest + purchases).toFixed(2)}), so the balance grows.`,
      };
    }

    const payment = Math.min(due, desiredPay);
    bal = due - payment;
    if (bal <= 0.005) bal = 0;

    totalInterest += interest;
    totalPaid += payment;
    totalFees += fee;
    rows.push({ month: m, payment, interest, purchases, fee, balance: bal });
  }

  return { ok: true, months: rows.length, interest: totalInterest, paid: totalPaid, fees: totalFees, rows };
}

export type BalanceTransferInput = {
  balance: number;
  currentApr: number;
  monthlyPayment: number;
  transferFeePct: number;
  promoMonths: number;
  postPromoApr: number;
  newPurchases?: number;
  annualFee?: number;
};

export type BalanceTransferComparison = {
  current: CardSimResult;
  transfer: CardSimResult;
  feeAmount: number;
  netSaved: number;
  monthsSaved: number;
};

/** Compares staying on the current card vs moving the balance to a 0% promo / balance transfer offer. */
export function compareBalanceTransfer(input: BalanceTransferInput): BalanceTransferComparison {
  const current = simulateCreditCard({
    balance: input.balance,
    apr: input.currentApr,
    mode: "fixed",
    fixedPayment: input.monthlyPayment,
    newPurchases: input.newPurchases,
    annualFee: input.annualFee,
  });

  const feeAmount = (input.balance * Math.max(0, input.transferFeePct)) / 100;
  let bal = input.balance + feeAmount;
  let totalInterest = 0;
  let totalPaid = 0;
  const totalFees = feeAmount;
  const rows: CardSimRow[] = [];
  let transfer: CardSimResult = { ok: false, error: "Payment too low to clear transferred balance." };

  if (Number.isFinite(input.monthlyPayment) && input.monthlyPayment > 0 && bal > 0) {
    let failed = false;
    for (let m = 1; bal > 0.005; m++) {
      if (m > MAX_MONTHS) {
        failed = true;
        transfer = { ok: false, error: "Payment never clears transferred balance within 100 years." };
        break;
      }
      const apr = m <= input.promoMonths ? 0 : Math.max(0, input.postPromoApr);
      const purchases = input.newPurchases && input.newPurchases > 0 ? input.newPurchases : 0;
      const interest = (bal * apr) / 1200;
      const due = bal + interest + purchases;
      const payment = Math.min(due, input.monthlyPayment);
      bal = due - payment;
      if (bal <= 0.005) bal = 0;
      totalInterest += interest;
      totalPaid += payment;
      rows.push({ month: m, payment, interest, purchases, fee: m === 1 ? feeAmount : 0, balance: bal });
    }
    if (!failed) {
      transfer = { ok: true, months: rows.length, interest: totalInterest, paid: totalPaid, fees: totalFees, rows };
    }
  }

  const netSaved = current.ok && transfer.ok ? current.paid - transfer.paid : 0;
  const monthsSaved = current.ok && transfer.ok ? current.months - transfer.months : 0;
  return { current, transfer, feeAmount, netSaved, monthsSaved };
}

/** Local calendar date as YYYY-MM-DD (not UTC, which is the previous day for part of the day in UTC+ zones). */
export function localDate(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

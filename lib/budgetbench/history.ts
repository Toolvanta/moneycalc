// Month-to-month budget history: one snapshot per calendar month, newest first, at most 24.

import type { BudgetBucket, BudgetLineItem } from "./budget.ts";

export const HISTORY_MAX = 24;

export type MonthSnapshot = {
  /** "YYYY-MM" */
  month: string;
  income: number;
  pct: [number, number, number];
  items: { name: string; amount: number; bucket: BudgetBucket; category: string }[];
};

export const isMonthKey = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);

export function makeSnapshot(month: string, income: number, pct: [number, number, number], items: BudgetLineItem[]): MonthSnapshot {
  return {
    month,
    income: Number.isFinite(income) ? income : 0,
    pct: [...pct],
    items: items.map((i) => ({ name: i.name, amount: Number.isFinite(i.amount) ? i.amount : 0, bucket: i.bucket, category: i.expenseCategory ?? "Other" })),
  };
}

/** Adds or replaces the snapshot for its month, keeps newest first and drops the oldest past `max`. */
export function upsertSnapshot(list: MonthSnapshot[], snap: MonthSnapshot, max = HISTORY_MAX): MonthSnapshot[] {
  if (!isMonthKey(snap.month)) return list;
  return [snap, ...list.filter((s) => s.month !== snap.month)].sort((a, b) => b.month.localeCompare(a.month)).slice(0, max);
}

export function bucketTotals(s: MonthSnapshot): Record<BudgetBucket, number> {
  const t: Record<BudgetBucket, number> = { needs: 0, wants: 0, savings: 0 };
  for (const i of s.items) t[i.bucket] += i.amount;
  return t;
}

export type CompareRow = { label: string; a: number; b: number; diff: number };

/** Side-by-side comparison: b minus a for totals and for each category. Categories sorted by size of change. */
export function compareSnapshots(a: MonthSnapshot, b: MonthSnapshot): { totals: CompareRow[]; categories: CompareRow[] } {
  const ta = bucketTotals(a);
  const tb = bucketTotals(b);
  const spentA = ta.needs + ta.wants;
  const spentB = tb.needs + tb.wants;
  const row = (label: string, x: number, y: number): CompareRow => ({ label, a: x, b: y, diff: y - x });
  const totals = [
    row("Income", a.income, b.income),
    row("Needs", ta.needs, tb.needs),
    row("Wants", ta.wants, tb.wants),
    row("Savings and debt", ta.savings, tb.savings),
    row("Left after needs and wants", a.income - spentA, b.income - spentB),
  ];
  const byCat = (s: MonthSnapshot) => {
    const m = new Map<string, number>();
    for (const i of s.items) m.set(i.category, (m.get(i.category) ?? 0) + i.amount);
    return m;
  };
  const ca = byCat(a);
  const cb = byCat(b);
  const names = [...new Set([...ca.keys(), ...cb.keys()])];
  const categories = names
    .map((n) => row(n, ca.get(n) ?? 0, cb.get(n) ?? 0))
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff) || x.label.localeCompare(y.label));
  return { totals, categories };
}

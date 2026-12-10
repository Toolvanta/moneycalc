// Pakistani household defaults for the monthly budget planner. Amounts in the sample are an
// illustration for a Rs 150,000 take-home household, not survey figures.

import type { BudgetBucket, BudgetLineItem } from "./budget.ts";

/** Tracker categories, Pakistani household lines first. */
export const PK_CATEGORIES = [
  "Rent or kameti",
  "School fees",
  "Maid and driver",
  "Bills",
  "Mobile packages",
  "Help to parents",
  "Committee",
  "Food",
  "Transport",
  "Health",
  "Shopping",
  "Entertainment",
  "Sadqa and charity",
  "Zakat reserve",
  "Other",
] as const;

/** Old English tracker categories still found in saved plans. */
export const LEGACY_CATEGORIES = ["Housing"] as const;

export const PK_SAMPLE_ITEMS: BudgetLineItem[] = [
  { id: "i1", name: "Rent", amount: 40000, bucket: "needs", expenseCategory: "Rent or kameti" },
  { id: "i2", name: "Groceries and milk", amount: 25000, bucket: "needs", expenseCategory: "Food" },
  { id: "i3", name: "School fees (two children)", amount: 14000, bucket: "needs", expenseCategory: "School fees" },
  { id: "i4", name: "Electricity", amount: 9000, bucket: "needs", expenseCategory: "Bills" },
  { id: "i5", name: "Gas and water", amount: 3000, bucket: "needs", expenseCategory: "Bills" },
  { id: "i6", name: "Maid", amount: 8000, bucket: "needs", expenseCategory: "Maid and driver" },
  { id: "i7", name: "Mobile packages and internet", amount: 4000, bucket: "needs", expenseCategory: "Mobile packages" },
  { id: "i8", name: "Help to parents", amount: 10000, bucket: "needs", expenseCategory: "Help to parents" },
  { id: "i9", name: "Eating out and outings", amount: 10000, bucket: "wants", expenseCategory: "Entertainment" },
  { id: "i10", name: "Committee instalment", amount: 20000, bucket: "savings", expenseCategory: "Committee" },
];

export type Grouping = "lakh" | "intl";

/** 1234567.5 -> "12,34,567.5" (lakh) or "1,234,567.5" (intl). Non-finite -> "-". */
export function formatGrouped(n: number, grouping: Grouping, digits = 2): string {
  if (!Number.isFinite(n)) return "-";
  return n.toLocaleString(grouping === "lakh" ? "en-IN" : "en-US", { maximumFractionDigits: digits });
}

export type SuggestedLine = { key: "charity" | "zakat"; item: Omit<BudgetLineItem, "id">; note: string };

/** Lines the planner offers when they are missing. Amounts start at 0: the family decides the figure. */
export const SUGGESTED_LINES: SuggestedLine[] = [
  {
    key: "charity",
    item: { name: "Sadqa and charity", amount: 0, bucket: "needs", expenseCategory: "Sadqa and charity" },
    note: "A monthly line for sadqa, so giving is planned rather than left to what remains.",
  },
  {
    key: "zakat",
    item: { name: "Zakat reserve (yearly Zakat / 12)", amount: 0, bucket: "savings", expenseCategory: "Zakat reserve" },
    note: "Set aside one twelfth of the Zakat you expect to pay this year.",
  },
];

/** Which suggested lines are not yet in the plan (matched by category). */
export function missingSuggestions(items: BudgetLineItem[]): SuggestedLine[] {
  const cats = new Set(items.map((i) => i.expenseCategory));
  return SUGGESTED_LINES.filter((s) => !cats.has(s.item.expenseCategory));
}

/** Monthly reserve for a yearly Zakat figure, to the rupee. */
export function monthlyZakatReserve(yearlyZakat: number): number {
  if (!Number.isFinite(yearlyZakat) || yearlyZakat <= 0) return 0;
  return Math.ceil(yearlyZakat / 12);
}

export type BucketTotals = Record<BudgetBucket, number>;

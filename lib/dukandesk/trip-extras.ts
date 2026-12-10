// Extras for the Trip bill splitter: storage keys and migration, expense categories,
// the "who paid for whom" matrix helpers, one-tap exclusion from itemised receipts,
// and building a splitter group from a fuel trip budget.
import type { ExpenseRow, GroupData } from "./trip-types.ts";

export const TRIP_KEYS = {
  groups: "moneycalc:bill-groups:v1",
  active: "moneycalc:active-group:v1",
  history: "moneycalc:bill-history:v1",
} as const;

/** Old key -> new key, read once by migrateKey (lib/common/storage-migrate.ts). */
export const TRIP_KEY_MIGRATIONS: [string, string][] = [
  ["shop-split:bill-groups:v2", TRIP_KEYS.groups],
  ["shop-split:active-group:v2", TRIP_KEYS.active],
  ["shop-split:bill-history:v2", TRIP_KEYS.history],
];

export const EXPENSE_CATEGORIES = [
  { id: "fuel", label: "Fuel and tolls" },
  { id: "hotel", label: "Hotel" },
  { id: "food", label: "Food" },
  { id: "tickets", label: "Tickets and transport" },
  { id: "other", label: "Other" },
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["id"];

export function categoryOf(value: string | undefined): ExpenseCategory {
  return EXPENSE_CATEGORIES.some((c) => c.id === value) ? (value as ExpenseCategory) : "other";
}

/** Total per category in base currency, in the fixed category order, skipping empty ones. */
export function categoryTotals(
  categories: (string | undefined)[],
  totals: number[],
): { id: ExpenseCategory; label: string; total: number }[] {
  const sums = new Map<ExpenseCategory, number>();
  categories.forEach((c, i) => {
    const id = categoryOf(c);
    sums.set(id, Math.round(((sums.get(id) ?? 0) + (totals[i] ?? 0)) * 100) / 100);
  });
  return EXPENSE_CATEGORIES.filter((c) => (sums.get(c.id) ?? 0) !== 0).map((c) => ({
    id: c.id,
    label: c.label,
    total: sums.get(c.id) ?? 0,
  }));
}

/** The matrix view is worth showing on long trips. */
export const MATRIX_SUGGEST_AT = 20;

/** Row and column totals of a [payer][consumer] matrix. Row total = paid, column total = consumed. */
export function matrixTotals(matrix: number[][]): { paid: number[]; consumed: number[] } {
  const n = matrix.length;
  const round = (v: number) => Math.round(v * 100) / 100;
  return {
    paid: matrix.map((row) => round(row.reduce((a, b) => a + b, 0))),
    consumed: Array.from({ length: n }, (_, c) => round(matrix.reduce((s, row) => s + (row[c] ?? 0), 0))),
  };
}

/**
 * Removes one person from an itemised receipt: from a single item when itemId is given, or from every item.
 * Items left with nobody keep their last person so the receipt never loses an amount by accident.
 */
export function excludeFromItems(expense: ExpenseRow, personId: number, itemId?: number): ExpenseRow {
  return {
    ...expense,
    items: expense.items.map((it) => {
      if (itemId !== undefined && it.id !== itemId) return it;
      const among = it.among.filter((p) => p !== personId);
      return among.length ? { ...it, among } : it;
    }),
  };
}

export type BudgetLineForSplit = { name: string; amount: number; category: ExpenseCategory };

/**
 * Turns planned trip costs into a splitter group: one person per traveller, every line split equally,
 * paid by the first person (the group can change payers afterwards).
 */
export function tripGroupFromBudget(opts: {
  id: string;
  name: string;
  currency: string;
  travellers: number;
  lines: BudgetLineForSplit[];
}): GroupData {
  const count = Math.max(2, Math.min(50, Math.round(opts.travellers)));
  const people = Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `Traveller ${i + 1}` }));
  const ids = people.map((p) => p.id);
  let nextId = 100;
  const expenses: ExpenseRow[] = opts.lines
    .filter((l) => Number.isFinite(l.amount) && l.amount > 0)
    .map((l) => {
      const id = nextId++;
      const amount = String(Math.round(l.amount * 100) / 100);
      return {
        id,
        label: l.name,
        payer: 1,
        amount,
        currency: opts.currency,
        splitType: "equal",
        among: ids,
        shares: Object.fromEntries(ids.map((p) => [p, "1"])),
        percents: Object.fromEntries(ids.map((p) => [p, (100 / count).toFixed(2)])),
        exact: Object.fromEntries(ids.map((p) => [p, "0"])),
        items: [{ id: nextId++, label: l.name, amount, among: ids }],
        taxTipMode: "percent",
        taxValue: "0",
        tipValue: "0",
        category: l.category,
      };
    });
  return { id: opts.id, name: opts.name, baseCurrency: opts.currency, rates: {}, people, expenses, payments: [], nextId };
}

/** Adds a group to the saved list (JSON text or null) and returns the new JSON text. */
export function appendGroupJson(existing: string | null, group: GroupData): string {
  let list: GroupData[] = [];
  if (existing) {
    try {
      const parsed: unknown = JSON.parse(existing);
      if (Array.isArray(parsed)) list = parsed as GroupData[];
    } catch {
      list = [];
    }
  }
  return JSON.stringify([group, ...list.filter((g) => g.id !== group.id)]);
}

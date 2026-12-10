import type { SplitMethod } from "../../lib/dukandesk/shop";

export type Person = { id: number; name: string };
export type ItemLine = { id: number; label: string; amount: string; among: number[] };
export type ExpenseRow = {
  id: number;
  label: string;
  payer: number;
  amount: string;
  currency: string;
  splitType: SplitMethod;
  among: number[];
  shares: Record<number, string>;
  percents: Record<number, string>;
  exact: Record<number, string>;
  items: ItemLine[];
  taxTipMode: "percent" | "amount";
  taxValue: string;
  tipValue: string;
};

export type PaymentRow = {
  id: number;
  from: number;
  to: number;
  amount: string;
  note: string;
};

export type GroupData = {
  id: string;
  name: string;
  baseCurrency: string;
  rates: Record<string, string>;
  people: Person[];
  expenses: ExpenseRow[];
  payments: PaymentRow[];
  nextId: number;
};

export type GroupSnapshot = {
  name: string;
  currency: string;
  totalSpent: number;
  group: GroupData;
};

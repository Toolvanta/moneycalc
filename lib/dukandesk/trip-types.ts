// Saved data shapes for the Trip bill splitter. Shared by the splitter and by
// "Send to bill splitter" in the Fuel trip cost calculator.
import type { SplitMethod } from "./shop.ts";

export type Person = {
  id: number;
  name: string;
  /** Raast ID or IBAN, kept in this browser only and printed in the WhatsApp summary. */
  payId?: string;
};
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
  /** fuel, hotel, food, tickets or other. Missing on groups saved before categories existed. */
  category?: string;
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

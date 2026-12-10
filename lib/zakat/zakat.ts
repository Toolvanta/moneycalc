// Zakat arithmetic. Rate: one fortieth (2.5%) of net zakatable wealth held for a lunar year above nisab
// (see lib/data/rates.ts for the source and verification status of each figure).
// This file only does arithmetic on what the user enters. Rulings (jewellery in use, which debts
// are deductible) are the user's choice after asking a scholar.

import { TOLA_G } from "../unitdesk/local.ts";
import { round2 } from "../common/numbers.ts";

export type WeightUnit = "tola" | "g";
export type Karat = 24 | 22 | 21 | 18;
export const KARATS: Karat[] = [24, 22, 21, 18];

export type GoldItem = { label: string; weight: number; unit: WeightUnit; karat: Karat };
export type ForeignCash = { code: string; amount: number; rate: number };

export type ZakatInput = {
  gold: GoldItem[];
  silverWeight: number;
  silverUnit: WeightUnit;
  cashHome: number;
  cashBank: number;
  foreign: ForeignCash[];
  receivables: number;
  businessStock: number;
  investments: number;
  liabilities: number;
  /** Rate for 24K gold per tola in PKR. NaN or 0 when not entered. */
  goldRatePerTola: number;
  /** Rate for silver per tola in PKR. */
  silverRatePerTola: number;
  basis: "silver" | "gold";
  nisabGoldTola: number;
  nisabSilverTola: number;
  zakatRate: number;
};

export type ZakatLine = { id: string; label: string; amount: number };

export type ZakatResult = {
  lines: ZakatLine[];
  totalAssets: number;
  liabilities: number;
  net: number;
  nisab: number;
  nisabMet: boolean;
  zakatDue: number;
  goldGrams: number;
  /** True when gold is the only asset entered: the gold nisab by weight is then the usual test (see note in the page). */
  onlyGold: boolean;
  errors: string[];
  warnings: string[];
};

export const toGrams = (weight: number, unit: WeightUnit) => (unit === "tola" ? weight * TOLA_G : weight);
export const toTola = (weight: number, unit: WeightUnit) => (unit === "g" ? weight / TOLA_G : weight);

/** Pure gold content in tola: weight x karat / 24. */
export function pureGoldTola(item: GoldItem): number {
  return toTola(item.weight, item.unit) * (item.karat / 24);
}

/** Value of one gold item from a 24K rate per tola: tola x (karat / 24) x rate. */
export function goldItemValue(item: GoldItem, rate24PerTola: number): number {
  return pureGoldTola(item) * rate24PerTola;
}

const has = (n: number) => Number.isFinite(n) && n > 0;
const num = (n: number) => (Number.isFinite(n) ? n : 0);

export function calculateZakat(input: ZakatInput): ZakatResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const negatives: [string, number][] = [
    ["Silver weight", input.silverWeight],
    ["Cash at home", input.cashHome],
    ["Bank balances", input.cashBank],
    ["Money lent", input.receivables],
    ["Business stock", input.businessStock],
    ["Investments", input.investments],
    ["Liabilities", input.liabilities],
    ["Gold rate", input.goldRatePerTola],
    ["Silver rate", input.silverRatePerTola],
  ];
  for (const [label, v] of negatives) if (Number.isFinite(v) && v < 0) errors.push(`${label} cannot be negative.`);
  input.gold.forEach((g, i) => {
    if (Number.isFinite(g.weight) && g.weight < 0) errors.push(`Gold item ${i + 1}: weight cannot be negative.`);
    if (!KARATS.includes(g.karat)) errors.push(`Gold item ${i + 1}: choose a karat.`);
  });

  const goldGrams = input.gold.reduce((s, g) => s + (has(g.weight) ? toGrams(g.weight, g.unit) : 0), 0);
  const anyGold = goldGrams > 0;
  const silverTola = has(input.silverWeight) ? toTola(input.silverWeight, input.silverUnit) : 0;

  if (anyGold && !has(input.goldRatePerTola)) errors.push("Enter today's gold rate to value your gold.");
  if (silverTola > 0 && !has(input.silverRatePerTola)) errors.push("Enter today's silver rate to value your silver.");
  if (input.basis === "silver" && !has(input.silverRatePerTola))
    errors.push("Enter today's silver rate to check the nisab on the silver basis.");
  if (input.basis === "gold" && !has(input.goldRatePerTola))
    errors.push("Enter today's gold rate to check the nisab on the gold basis.");

  const foreignValue = input.foreign.reduce((s, f, i) => {
    if (!has(f.amount)) return s;
    if (!has(f.rate)) {
      errors.push(`Foreign currency ${f.code || i + 1}: enter the rate in rupees.`);
      return s;
    }
    return s + f.amount * f.rate;
  }, 0);

  const goldValue = has(input.goldRatePerTola)
    ? input.gold.reduce((s, g) => s + (has(g.weight) ? goldItemValue(g, input.goldRatePerTola) : 0), 0)
    : 0;
  const silverValue = has(input.silverRatePerTola) ? silverTola * input.silverRatePerTola : 0;

  const lines: ZakatLine[] = [
    { id: "gold", label: "Gold", amount: goldValue },
    { id: "silver", label: "Silver", amount: silverValue },
    { id: "cashHome", label: "Cash at home", amount: Math.max(0, num(input.cashHome)) },
    { id: "cashBank", label: "Bank balances", amount: Math.max(0, num(input.cashBank)) },
    { id: "foreign", label: "Foreign currency", amount: foreignValue },
    { id: "receivables", label: "Money lent (likely to be returned)", amount: Math.max(0, num(input.receivables)) },
    { id: "stock", label: "Business stock at sale value", amount: Math.max(0, num(input.businessStock)) },
    { id: "investments", label: "Shares and funds at market value", amount: Math.max(0, num(input.investments)) },
  ].map((l) => ({ ...l, amount: round2(l.amount) }));

  const totalAssets = round2(lines.reduce((s, l) => s + l.amount, 0));
  const liabilities = round2(Math.max(0, num(input.liabilities)));
  const net = round2(Math.max(0, totalAssets - liabilities));
  if (liabilities > totalAssets && totalAssets > 0) warnings.push("Debts due now are larger than your assets, so no Zakat is due.");

  const nisab =
    input.basis === "silver"
      ? has(input.silverRatePerTola)
        ? round2(input.nisabSilverTola * input.silverRatePerTola)
        : NaN
      : has(input.goldRatePerTola)
        ? round2(input.nisabGoldTola * input.goldRatePerTola)
        : NaN;

  const onlyGold =
    anyGold && lines.every((l) => l.id === "gold" || l.amount === 0);

  if (input.businessStock > 1e11) warnings.push("Business stock looks very large. Check the number of zeros.");

  const nisabMet = errors.length === 0 && Number.isFinite(nisab) && net >= nisab && net > 0;
  const zakatDue = nisabMet ? round2(net * input.zakatRate) : 0;

  return { lines, totalAssets, liabilities, net, nisab, nisabMet, zakatDue, goldGrams, onlyGold, errors, warnings };
}

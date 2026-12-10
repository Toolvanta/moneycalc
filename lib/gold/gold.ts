// Gold and silver valuation from a rate the user types. No prices are bundled.
// Purity: karat / 24 of pure gold (24K = 24/24, 22K = 22/24, 21K = 21/24, 18K = 18/24).
// Rate basis: per tola (11.6638038 g) or per 10 grams, always for pure metal (24K gold, fine silver).

import { TOLA_G } from "../unitdesk/local.ts";

export type Metal = "gold" | "silver";
export type RatePer = "tola" | "10g";
export type Karat = 24 | 22 | 21 | 18;
export const KARATS: Karat[] = [24, 22, 21, 18];

/** Fraction of pure gold: karat / 24. Silver is valued as fine silver (1). */
export function purity(metal: Metal, karat: number): number {
  if (metal === "silver") return 1;
  if (!Number.isFinite(karat) || karat <= 0 || karat > 24) return NaN;
  return karat / 24;
}

/** Metal value: grams / (11.6638038 or 10) x rate x purity. */
export function metalValue(grams: number, rate: number, per: RatePer, metal: Metal, karat: number): number {
  return (grams / (per === "tola" ? TOLA_G : 10)) * rate * purity(metal, karat);
}

export type Making = { mode: "perTola" | "percent"; amount: number };

/** Making charges: a fixed amount per tola of weight, or a percent of the metal value. */
export function makingCharge(grams: number, value: number, making: Making): number {
  const a = Number.isFinite(making.amount) && making.amount > 0 ? making.amount : 0;
  return making.mode === "perTola" ? (grams / TOLA_G) * a : (value * a) / 100;
}

/**
 * Buy value = metal value + making charges.
 * Sell value = metal value x (1 - resale deduction %). Making charges are not paid back on resale.
 */
export function buySell(grams: number, rate: number, per: RatePer, metal: Metal, karat: number, making: Making, deductionPct: number) {
  const value = metalValue(grams, rate, per, metal, karat);
  const charge = makingCharge(grams, value, making);
  const ded = Number.isFinite(deductionPct) ? Math.min(100, Math.max(0, deductionPct)) : 0;
  return { value, making: charge, buy: value + charge, sell: value * (1 - ded / 100), deduction: (value * ded) / 100 };
}

/** The shape saved under moneycalc:gold-items:v1 and read by the Zakat calculator. */
export type StoredGoldItem = { name: string; grams: number; karat: number; metal: Metal };

export type ItemRow = { name: string; weight: number; unit: "tola" | "g"; karat: Karat; metal: Metal };

export const rowGrams = (r: ItemRow) => (Number.isFinite(r.weight) && r.weight > 0 ? (r.unit === "tola" ? r.weight * TOLA_G : r.weight) : 0);

export function toStored(rows: ItemRow[]): StoredGoldItem[] {
  return rows
    .filter((r) => rowGrams(r) > 0)
    .map((r) => ({ name: r.name.trim() || "Item", grams: Math.round(rowGrams(r) * 10000) / 10000, karat: r.metal === "gold" ? r.karat : 24, metal: r.metal }));
}

/** Reads the stored list back, tolerating bad entries. Weights come back in tola. */
export function fromStored(raw: unknown): ItemRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null)
    .map((x) => {
      const grams = typeof x.grams === "number" && Number.isFinite(x.grams) ? x.grams : 0;
      const metal: Metal = x.metal === "silver" ? "silver" : "gold";
      const k = Number(x.karat);
      return {
        name: String(x.name ?? "Item"),
        weight: Math.round((grams / TOLA_G) * 10000) / 10000,
        unit: "tola" as const,
        karat: (KARATS as number[]).includes(k) ? (k as Karat) : 22,
        metal,
      };
    })
    .filter((r) => r.weight > 0);
}

export type Rates = Partial<Record<Metal, { rate: number; per: RatePer }>>;

/** Totals per metal: weight in grams, pure content in grams and value where a rate exists. */
export function listTotals(rows: ItemRow[], rates: Rates) {
  const out = {
    gold: { grams: 0, pureGrams: 0, value: 0, priced: true },
    silver: { grams: 0, pureGrams: 0, value: 0, priced: true },
  };
  for (const r of rows) {
    const g = rowGrams(r);
    if (g <= 0) continue;
    const t = out[r.metal];
    t.grams += g;
    t.pureGrams += g * purity(r.metal, r.karat);
    const rate = rates[r.metal];
    if (rate && Number.isFinite(rate.rate) && rate.rate > 0) t.value += metalValue(g, rate.rate, rate.per, r.metal, r.karat);
    else t.priced = false;
  }
  return out;
}

/** "12 March" style label for a remembered rate date (ISO yyyy-mm-dd). */
export function shortDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "";
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
}

// Grocery unit-price comparer extras: monthly need savings and the recent products list.
// Prices are whatever the user types; nothing is bundled.

import { UNITS } from "./shop.ts";

export type PricedPack = { id: number; name: string; store: string; perBaseUnit: number; group: string };

export type MonthlyRow = {
  id: number;
  name: string;
  store: string;
  /** Cost of the monthly need if bought at this pack's unit price. */
  monthlyCost: number;
  /** Extra per month compared with the cheapest pack (0 for the cheapest). */
  extraPerMonth: number;
  /** Extra as a percent of the cheapest monthly cost. */
  extraPercent: number;
};

export type MonthlyNeedResult =
  | { ok: true; needBase: number; best: MonthlyRow; rows: MonthlyRow[]; maxSaving: number }
  | { ok: false; error: string };

/**
 * Monthly need (e.g. 20 kg atta) x each pack's price per base unit.
 * Example: Rs 2,600 for 20 kg (Rs 0.13/g) against Rs 140 for 1 kg (Rs 0.14/g), need 20 kg a month:
 * 2,600 against 2,800, so the bag saves Rs 200 a month (7.69% of the cheaper cost).
 */
export function monthlyNeedComparison(packs: PricedPack[], needQty: number, needUnit: string): MonthlyNeedResult {
  const def = UNITS[needUnit];
  if (!def) return { ok: false, error: "Choose a unit for the monthly need." };
  if (!Number.isFinite(needQty) || needQty <= 0) return { ok: false, error: "Enter a monthly need above 0." };
  const usable = packs.filter((p) => Number.isFinite(p.perBaseUnit) && p.perBaseUnit >= 0);
  if (usable.length === 0) return { ok: false, error: "Add at least one complete pack." };
  if (usable.some((p) => p.group !== def.group))
    return { ok: false, error: "The monthly need must use the same kind of unit as the packs (weight with weight, volume with volume)." };
  const needBase = needQty * def.factor;
  const costs = usable.map((p) => ({ p, cost: p.perBaseUnit * needBase }));
  const bestCost = Math.min(...costs.map((c) => c.cost));
  const rows: MonthlyRow[] = costs
    .map(({ p, cost }) => ({
      id: p.id,
      name: p.name,
      store: p.store,
      monthlyCost: cost,
      extraPerMonth: cost - bestCost,
      extraPercent: bestCost > 0 ? ((cost - bestCost) / bestCost) * 100 : cost > 0 ? Infinity : 0,
    }))
    .sort((a, b) => a.monthlyCost - b.monthlyCost);
  return { ok: true, needBase, best: rows[0], rows, maxSaving: rows[rows.length - 1].extraPerMonth };
}

export type RecentProduct = {
  name: string;
  store: string;
  price: string;
  packCount: string;
  sizePerPack: string;
  unit: string;
  bonusPercent: string;
  /** ISO date last used. */
  usedOn: string;
};

export const RECENT_MAX = 12;

const keyOf = (p: { name: string; store: string; sizePerPack: string; unit: string }) =>
  `${p.name.trim().toLowerCase()}|${p.store.trim().toLowerCase()}|${p.sizePerPack.trim()}|${p.unit}`;

/** Puts a product at the top of the recent list, replacing the same name, store and size; keeps at most `max`. */
export function pushRecent(list: RecentProduct[], product: RecentProduct, max = RECENT_MAX): RecentProduct[] {
  if (!product.name.trim()) return list;
  const k = keyOf(product);
  return [product, ...list.filter((p) => keyOf(p) !== k)].slice(0, max);
}

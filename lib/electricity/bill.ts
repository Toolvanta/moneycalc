// Electricity bill arithmetic. Method: energy charge = sum of (units in each slab x slab rate) for a
// telescopic schedule, or all units x the rate of the slab the total falls in for a single-slab schedule,
// as set out per consumer type in the NEPRA tariff determination and each DISCO's schedule of tariff.
// No rates live here: the tariff is passed in (from the user's bill or a verified entry in lib/data/rates.ts).

import type { ConsumerTariff, SurchargeLine, TariffSlab } from "../data/rates.ts";
import { round2 } from "../common/numbers.ts";

export type SlabUse = { index: number; from: number; to: number | null; units: number; rate: number; amount: number };
export type BillLine = { id: string; label: string; amount: number; detail: string };

export type BillResult = {
  units: number;
  slabIndex: number;
  slabUse: SlabUse[];
  energy: number;
  lines: BillLine[];
  total: number;
  /** Total rounded to the whole rupee, as printed bills show it. */
  payable: number;
  costPerUnit: number;
  errors: string[];
  warnings: string[];
};

export const METER_MAX = 999_999;
export const HIGH_UNITS = 5_000;

/** Checks a slab table: ascending limits, only the last slab open, rates 0 or more. */
export function validateTariff(t: Pick<ConsumerTariff, "slabs" | "fixedCharge">): string[] {
  const errors: string[] = [];
  if (!t.slabs.length) return ["Add at least one slab with a rate."];
  let prev = 0;
  t.slabs.forEach((s, i) => {
    const last = i === t.slabs.length - 1;
    if (!Number.isFinite(s.rate) || s.rate < 0) errors.push(`Slab ${i + 1}: enter a rate of 0 or more.`);
    if (s.upTo === null) {
      if (!last) errors.push(`Slab ${i + 1}: only the last slab can have no upper limit.`);
    } else if (!Number.isFinite(s.upTo) || s.upTo <= prev) {
      errors.push(`Slab ${i + 1}: the upper limit must be more than ${prev} units.`);
    } else {
      prev = s.upTo;
    }
  });
  if (t.fixedCharge !== undefined && (!Number.isFinite(t.fixedCharge) || t.fixedCharge < 0))
    errors.push("Fixed charge must be 0 or more.");
  return errors;
}

/** Index of the slab that a monthly total falls in. Units above the last closed limit use the last slab. */
export function slabIndexFor(slabs: TariffSlab[], units: number): number {
  for (let i = 0; i < slabs.length; i++) {
    const top = slabs[i].upTo;
    if (top === null || units <= top) return i;
  }
  return slabs.length - 1;
}

/** Energy charge with a per-slab breakdown. */
export function energyCharge(tariff: Pick<ConsumerTariff, "slabs" | "method">, units: number): { amount: number; slabIndex: number; slabUse: SlabUse[] } {
  const { slabs } = tariff;
  const slabIndex = slabIndexFor(slabs, units);
  const slabUse: SlabUse[] = [];
  if (tariff.method === "single-slab") {
    const s = slabs[slabIndex];
    const from = slabIndex === 0 ? 0 : (slabs[slabIndex - 1].upTo ?? 0);
    slabUse.push({ index: slabIndex, from, to: s.upTo, units, rate: s.rate, amount: round2(units * s.rate) });
  } else {
    let from = 0;
    for (let i = 0; i < slabs.length; i++) {
      const s = slabs[i];
      const top = s.upTo === null || i === slabs.length - 1 ? Infinity : s.upTo;
      const inSlab = Math.max(0, Math.min(units, top) - from);
      if (inSlab > 0) slabUse.push({ index: i, from, to: s.upTo, units: round2(inSlab), rate: s.rate, amount: round2(inSlab * s.rate) });
      if (units <= top) break;
      from = top;
    }
  }
  return { amount: round2(slabUse.reduce((t, s) => t + s.amount, 0)), slabIndex, slabUse };
}

/**
 * Full bill. Order of lines: energy, fixed charge, per-unit lines (fuel price and quarterly adjustments),
 * percent-of-energy lines (electricity duty), fixed lines (TV fee), then percent-of-subtotal lines (sales tax),
 * where the subtotal is energy + fixed charge + per-unit lines. Check the order against your own bill.
 */
export function computeBill(tariff: ConsumerTariff, surcharges: SurchargeLine[], units: number): BillResult {
  const errors = validateTariff(tariff);
  const warnings: string[] = [];
  if (!Number.isFinite(units)) errors.push("Enter the units used this month.");
  else if (units < 0) errors.push("Units cannot be negative.");
  surcharges.forEach((s) => {
    if (s.defaultOn && (!Number.isFinite(s.value) || s.value < 0)) errors.push(`${s.label}: enter an amount of 0 or more.`);
  });
  if (errors.length)
    return { units, slabIndex: 0, slabUse: [], energy: 0, lines: [], total: NaN, payable: NaN, costPerUnit: NaN, errors, warnings };

  if (units > HIGH_UNITS) warnings.push("More than 5,000 units is unusual for a home. A commercial or industrial tariff may apply to this meter.");

  const e = energyCharge(tariff, units);
  const lines: BillLine[] = [{ id: "energy", label: "Energy charge", amount: e.amount, detail: `${units} units` }];
  const fixed = tariff.fixedCharge ?? 0;
  if (fixed > 0) lines.push({ id: "fixed", label: "Fixed charge", amount: round2(fixed), detail: "per month" });

  const on = surcharges.filter((s) => s.defaultOn);
  let taxBase = e.amount + fixed;
  for (const s of on.filter((x) => x.kind === "per-unit")) {
    const amount = round2(units * s.value);
    taxBase += amount;
    lines.push({ id: s.id, label: s.label, amount, detail: `${units} x Rs ${s.value}` });
  }
  for (const s of on.filter((x) => x.kind === "percent-energy"))
    lines.push({ id: s.id, label: s.label, amount: round2((e.amount * s.value) / 100), detail: `${s.value}% of energy` });
  for (const s of on.filter((x) => x.kind === "fixed")) lines.push({ id: s.id, label: s.label, amount: round2(s.value), detail: "fixed" });
  for (const s of on.filter((x) => x.kind === "percent-subtotal"))
    lines.push({ id: s.id, label: s.label, amount: round2((taxBase * s.value) / 100), detail: `${s.value}% of Rs ${round2(taxBase)}` });

  const total = round2(lines.reduce((t, l) => t + l.amount, 0));
  return {
    units,
    slabIndex: e.slabIndex,
    slabUse: e.slabUse,
    energy: e.amount,
    lines,
    total,
    payable: Math.round(total),
    costPerUnit: units > 0 ? round2(total / units) : NaN,
    errors,
    warnings,
  };
}

export type NextSlab = { unitsMore: number; nextIndex: number; nextTotal: number; extra: number };

/**
 * What crossing into the next slab would cost: "5 more units moves you to the next slab: about Rs X more".
 * Meters bill whole units, so the next slab starts at the current slab's limit + 1.
 */
export function nextSlabInfo(tariff: ConsumerTariff, surcharges: SurchargeLine[], units: number): NextSlab | null {
  const current = computeBill(tariff, surcharges, units);
  if (current.errors.length) return null;
  const top = tariff.slabs[current.slabIndex].upTo;
  if (top === null || current.slabIndex === tariff.slabs.length - 1) return null;
  const target = Math.floor(top) + 1;
  const unitsMore = round2(target - units);
  const next = computeBill(tariff, surcharges, target);
  return { unitsMore, nextIndex: next.slabIndex, nextTotal: next.total, extra: round2(next.total - current.total) };
}

export type ReadingResult = { units: number; rolledOver: boolean; error: string };

/**
 * Units from two meter readings. A current reading below the previous one is treated as a rollover
 * past 999,999 only when the user confirms it; otherwise an error asks them to check.
 */
export function unitsFromReadings(previous: number, current: number, confirmRollover = false, meterMax = METER_MAX): ReadingResult {
  if (!Number.isFinite(previous) || !Number.isFinite(current)) return { units: NaN, rolledOver: false, error: "Enter both meter readings." };
  if (previous < 0 || current < 0 || previous > meterMax || current > meterMax)
    return { units: NaN, rolledOver: false, error: `Readings must be between 0 and ${meterMax.toLocaleString("en-US")}.` };
  if (current >= previous) return { units: round2(current - previous), rolledOver: false, error: "" };
  if (!confirmRollover)
    return { units: NaN, rolledOver: false, error: "Current reading is lower than last month. Did the meter roll over?" };
  return { units: round2(meterMax + 1 - previous + current), rolledOver: true, error: "" };
}

export type ProtectedCheck = { complete: boolean; eligible: boolean; highest: number; monthsOver: number };

/**
 * Protected-consumer test as a rule of "every month of the last six at or under a limit".
 * The limit is passed in (from the current NEPRA rule), never assumed here.
 */
export function protectedCheck(history: number[], limit: number): ProtectedCheck {
  const valid = history.filter((u) => Number.isFinite(u) && u >= 0);
  const complete = valid.length === 6 && history.length === 6 && Number.isFinite(limit) && limit > 0;
  const highest = valid.length ? Math.max(...valid) : 0;
  const monthsOver = Number.isFinite(limit) ? valid.filter((u) => u > limit).length : 0;
  return { complete, eligible: complete && monthsOver === 0, highest, monthsOver };
}

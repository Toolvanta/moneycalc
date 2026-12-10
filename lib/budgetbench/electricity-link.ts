// Reads the Electricity bill estimator's saved inputs (localStorage "moneycalc:electricity:v1") and
// recomputes the estimate with the same engine, so the budget's Bills line can use it.

import { parseAmount } from "../common/numbers.ts";
import type { ConsumerTariff, SurchargeKind, SurchargeLine, TariffMethod } from "../data/rates.ts";
import { computeBill, unitsFromReadings } from "../electricity/bill.ts";

export const ELECTRICITY_KEY = "moneycalc:electricity:v1";

type SavedElectricity = {
  method?: TariffMethod;
  slabs?: { upTo: string; rate: string }[];
  fixed?: string;
  lines?: { id: string; label: string; kind: SurchargeKind; value: string; on: boolean }[];
  mode?: "units" | "readings";
  units?: string;
  prev?: string;
  curr?: string;
  rollover?: boolean;
  month?: string;
  example?: boolean;
  consumer?: string;
};

export type ElectricityEstimate = { payable: number; units: number; month: string; example: boolean };

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function estimateFromElectricityState(raw: unknown): ElectricityEstimate | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as SavedElectricity;
  if (!Array.isArray(s.slabs) || s.slabs.length === 0) return null;
  const slabs = s.slabs;
  const tariff: ConsumerTariff = {
    id: str(s.consumer) || "saved",
    label: str(s.consumer) || "saved",
    method: s.method === "single-slab" ? "single-slab" : "telescopic",
    fixedCharge: str(s.fixed).trim() === "" ? 0 : parseAmount(str(s.fixed)),
    slabs: slabs.map((r, i) => ({
      upTo: i === slabs.length - 1 && str(r.upTo).trim() === "" ? null : parseAmount(str(r.upTo)),
      rate: parseAmount(str(r.rate)),
    })),
  };
  const lines: SurchargeLine[] = (Array.isArray(s.lines) ? s.lines : []).map((l) => ({
    id: str(l.id),
    label: str(l.label),
    kind: l.kind,
    value: parseAmount(str(l.value)),
    defaultOn: Boolean(l.on),
  }));
  let units: number;
  if (s.mode === "readings") {
    const r = unitsFromReadings(parseAmount(str(s.prev)), parseAmount(str(s.curr)), Boolean(s.rollover));
    if (r.error) return null;
    units = r.units;
  } else {
    units = parseAmount(str(s.units));
  }
  const bill = computeBill(tariff, lines, units);
  if (bill.errors.length || !Number.isFinite(bill.payable)) return null;
  return { payable: bill.payable, units, month: str(s.month), example: Boolean(s.example) };
}

// Instalment plan arithmetic for a bike (or any item) bought on monthly instalments.
//
// Method (all figures come from the dealer's quote; nothing is bundled):
//   total paid      = down payment + instalment x months + balloon (last-month extra) + one-time charges
//   extra over cash = total paid - cash price
//   flat markup     = extra over cash / financed amount, where financed amount = cash price - down payment
//   effective rate  = IRR of the buyer's monthly cash flows, annualised as (1 + monthly)^12 - 1.
//
// Cash flows used for the IRR, from the buyer's side:
//   month 0: the buyer receives credit worth (cash price - down payment - one-time charges).
//            One-time charges (processing, registration, insurance) are treated as paid at month 0,
//            so they reduce the credit actually received and raise the effective rate.
//   months 1..n: the buyer pays the instalment; the balloon is added in month n.
// The monthly rate r solves: credit received = sum of payment_k / (1 + r)^k.

import { monthsForGoal } from "../retiregoals/goals.ts";

export type DownMode = "amount" | "percent";

export type PlanInput = {
  label: string;
  cashPrice: number;
  downPayment: number;
  downMode: DownMode;
  instalment: number;
  months: number;
  processingFee: number;
  registration: number;
  insurance: number;
  /** Extra amount paid with the last instalment. */
  balloon: number;
  /** Late-fee scenario: the user's own fee per late instalment and how many are late. */
  lateFee: number;
  lateMonths: number;
};

export type ScheduleRow = { month: number; payment: number; paidToDate: number; remaining: number };

export type PlanResult = {
  downAmount: number;
  financed: number;
  oneTime: number;
  totalPaid: number;
  totalWithLateFees: number;
  extraOverCash: number;
  /** Extra over cash as a percent of the financed amount, over the whole tenure. */
  flatMarkupPct: number;
  /** Flat markup spread per year of tenure. */
  flatMarkupPerYearPct: number;
  monthlyRate: number;
  /** Effective yearly rate in percent; NaN when it cannot be worked out. */
  effectiveAnnualPct: number;
  schedule: ScheduleRow[];
  errors: string[];
  warnings: string[];
};

export const MIN_MONTHS = 3;
export const MAX_MONTHS = 36;

const n0 = (n: number) => (Number.isFinite(n) ? n : 0);

/** Present value of payments at monthly rate r minus the credit received. Decreasing in r for positive payments. */
function npv(r: number, credit: number, payments: number[]): number {
  let pv = 0;
  for (let k = 0; k < payments.length; k++) pv += payments[k] / (1 + r) ** (k + 1);
  return pv - credit;
}

/**
 * Monthly internal rate of return for "receive credit now, pay `payments` at months 1..n".
 * Bisection on (-0.99, 10): reliable because the function is monotonic for non-negative payments.
 */
export function solveMonthlyIrr(credit: number, payments: number[]): number {
  if (!(credit > 0) || payments.length === 0 || payments.some((p) => !Number.isFinite(p) || p < 0)) return NaN;
  const total = payments.reduce((s, p) => s + p, 0);
  if (!(total > 0)) return NaN;
  if (Math.abs(total - credit) < 1e-9) return 0;
  let lo = -0.99;
  let hi = 10;
  if (npv(lo, credit, payments) < 0 || npv(hi, credit, payments) > 0) return NaN;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(mid, credit, payments) > 0) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-12) break;
  }
  return (lo + hi) / 2;
}

export const annualise = (monthly: number) => ((1 + monthly) ** 12 - 1) * 100;

export function calculatePlan(p: PlanInput): PlanResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const cash = n0(p.cashPrice);
  const downAmount = p.downMode === "percent" ? (cash * n0(p.downPayment)) / 100 : n0(p.downPayment);
  const months = Math.round(n0(p.months));
  const inst = n0(p.instalment);
  const balloon = n0(p.balloon);
  const oneTime = n0(p.processingFee) + n0(p.registration) + n0(p.insurance);

  const values = [cash, downAmount, inst, balloon, oneTime, n0(p.lateFee), n0(p.lateMonths)];
  if (values.some((v) => v < 0)) errors.push("Amounts cannot be negative.");
  if (!(cash > 0)) errors.push("Enter the cash price.");
  if (months <= 0) errors.push("Enter the number of months.");
  else if (months < MIN_MONTHS || months > MAX_MONTHS) errors.push(`Months must be between ${MIN_MONTHS} and ${MAX_MONTHS}.`);
  if (p.downMode === "percent" && n0(p.downPayment) > 100) errors.push("Down payment cannot be more than 100%.");
  if (cash > 0 && downAmount > cash) errors.push("Down payment is more than the cash price.");
  if (!(inst > 0) && !(balloon > 0) && downAmount < cash) errors.push("Enter the monthly instalment.");

  const financed = Math.max(0, cash - downAmount);
  const instalmentsTotal = inst * Math.max(0, months) + balloon;
  const totalPaid = downAmount + instalmentsTotal + oneTime;
  const lateMonths = Math.min(Math.max(0, Math.round(n0(p.lateMonths))), Math.max(0, months));
  const totalWithLateFees = totalPaid + n0(p.lateFee) * lateMonths;
  const extraOverCash = totalPaid - cash;

  if (errors.length === 0 && financed > 0 && instalmentsTotal < financed)
    warnings.push("The instalments add up to less than the amount financed. Check the numbers for a typo.");

  const flatMarkupPct = financed > 0 ? (extraOverCash / financed) * 100 : 0;
  const flatMarkupPerYearPct = financed > 0 && months > 0 ? flatMarkupPct / (months / 12) : 0;

  let monthlyRate = NaN;
  if (errors.length === 0 && months > 0) {
    const credit = cash - downAmount - oneTime;
    const payments = Array.from({ length: months }, (_, k) => inst + (k === months - 1 ? balloon : 0));
    if (financed === 0) monthlyRate = 0;
    else if (credit <= 0) warnings.push("One-time charges are as large as the amount financed, so no yearly rate can be worked out.");
    else monthlyRate = solveMonthlyIrr(credit, payments);
  }
  const effectiveAnnualPct = Number.isFinite(monthlyRate) ? annualise(monthlyRate) : NaN;

  const schedule: ScheduleRow[] = [];
  if (errors.length === 0) {
    let paid = downAmount + oneTime;
    schedule.push({ month: 0, payment: paid, paidToDate: paid, remaining: totalPaid - paid });
    for (let m = 1; m <= months; m++) {
      const pay = inst + (m === months ? balloon : 0);
      paid += pay;
      schedule.push({ month: m, payment: pay, paidToDate: paid, remaining: Math.max(0, totalPaid - paid) });
    }
  }

  return {
    downAmount,
    financed,
    oneTime,
    totalPaid,
    totalWithLateFees,
    extraOverCash,
    flatMarkupPct,
    flatMarkupPerYearPct,
    monthlyRate,
    effectiveAnnualPct,
    schedule,
    errors,
    warnings,
  };
}

/** Index of the plan with the lowest total paid among valid plans, or -1. */
export function cheapestPlan(results: PlanResult[]): number {
  let best = -1;
  results.forEach((r, i) => {
    if (r.errors.length) return;
    if (best === -1 || r.totalPaid < results[best].totalPaid) best = i;
  });
  return best;
}

/**
 * "Save instead": months to save the cash price by putting the instalment aside each month,
 * starting from the down payment already in hand, at the user's own yearly return (0 for a plain jar).
 */
export function monthsToSaveInstead(cashPrice: number, alreadySaved: number, monthly: number, annualReturnPct = 0): number {
  const m = monthsForGoal(cashPrice, monthly, Math.max(0, alreadySaved), annualReturnPct, "end");
  return Number.isFinite(m) ? Math.max(0, Math.ceil(m - 1e-9)) : m;
}

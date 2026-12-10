// Partnership profit and loss arithmetic.
// Profit follows the agreed ratio; loss always follows the capital ratio, which is the rule commonly
// taught for Islamic partnership (musharakah). In mudarabah the capital provider bears the loss and the
// working partner (mudarib) loses only the effort. Both rule sets are "needs-verification" with a
// scholar and against State Bank of Pakistan Islamic banking guidance before launch.

import { round2 } from "../common/numbers.ts";

export type Partner = {
  name: string;
  capital: number;
  /** Months the capital was in the business during the period. */
  months: number;
  working: boolean;
  /** Cash taken out each month during the period. */
  monthlyDrawing: number;
  /** Management salary per month, paid to working partners before the split (musharakah only). */
  monthlySalary: number;
  /** Interest-free loan to the business. Kept outside capital; earns no profit and bears no loss. */
  loan: number;
  /** Agreed profit percent when the ratio is "custom". */
  customPercent: number;
};

export type Ratio = "capital" | "custom" | "capital-plus-work";
export type Structure = "musharakah" | "mudarabah";

export type PartnersInput = {
  partners: Partner[];
  /** Profit for the period (negative for a loss), before management salaries. */
  result: number;
  periodMonths: number;
  structure: Structure;
  ratio: Ratio;
  /** Percent of profit set aside for working partners in "capital-plus-work", or for the mudarib in mudarabah. */
  workPercent: number;
  /** Weight each partner's capital by the months it was invested. */
  weightByMonths: boolean;
};

export type PartnerLine = {
  name: string;
  weight: number;
  capitalPercent: number;
  profitPercent: number;
  salary: number;
  profitShare: number;
  lossShare: number;
  drawings: number;
  /** Salary + profit share - drawings. Negative means the partner drew more than earned. */
  netPayable: number;
  /** Opening capital - loss share - any drawings beyond earnings. */
  closingCapital: number;
  loan: number;
};

export type PartnersResult = {
  lines: PartnerLine[];
  totalCapital: number;
  salaries: number;
  distributable: number;
  totalLoss: number;
  errors: string[];
  warnings: string[];
  notes: string[];
};

const f = (n: number) => (Number.isFinite(n) ? n : 0);

/** Splits an amount by weights so the rounded parts add up exactly (largest remainder on paisa). */
export function splitByWeights(amount: number, weights: number[]): number[] {
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return weights.map(() => 0);
  const paisa = Math.round(amount * 100);
  const raw = weights.map((w) => (paisa * w) / total);
  const floors = raw.map(Math.floor);
  let left = paisa - floors.reduce((s, x) => s + x, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors.map((p) => p / 100);
}

export function calculatePartners(input: PartnersInput): PartnersResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];
  const ps = input.partners;
  const period = f(input.periodMonths);

  if (ps.length < 2) errors.push("Add at least 2 partners.");
  if (ps.length > 10) errors.push("This calculator handles up to 10 partners.");
  if (!(period >= 1 && period <= 120)) errors.push("Enter a period of 1 to 120 months.");
  if (!Number.isFinite(input.result)) errors.push("Enter the profit or loss for the period.");
  ps.forEach((p, i) => {
    const who = p.name || `Partner ${i + 1}`;
    if (f(p.capital) < 0) errors.push(`${who}: capital cannot be negative.`);
    if (f(p.monthlyDrawing) < 0 || f(p.monthlySalary) < 0 || f(p.loan) < 0) errors.push(`${who}: drawings, salary and loans cannot be negative.`);
    if (!(f(p.months) >= 0 && f(p.months) <= period)) errors.push(`${who}: months invested must be between 0 and ${period}.`);
    if (f(p.capital) === 0 && !p.working) warnings.push(`${who} has no capital and does not work, so receives no share.`);
    if (f(p.months) > 0 && f(p.months) < period) notes.push(`${who} joined or left part way: invested for ${p.months} of ${period} months.`);
  });

  const mudarabah = input.structure === "mudarabah";
  if (mudarabah) {
    if (!ps.some((p) => f(p.capital) > 0)) errors.push("Mudarabah needs at least one partner who provides capital.");
    if (!ps.some((p) => p.working && f(p.capital) === 0)) errors.push("Mudarabah needs a working partner (mudarib) with no capital.");
    if (ps.some((p) => p.working && f(p.capital) > 0)) warnings.push("A working partner who also puts in capital is closer to musharakah. Check the agreement with a scholar.");
  }
  if (input.ratio === "custom" && !mudarabah) {
    const t = ps.reduce((s, p) => s + f(p.customPercent), 0);
    if (Math.abs(t - 100) > 1e-6) errors.push(`Custom profit percents add up to ${round2(t)}%, not 100%.`);
  }
  if ((input.ratio === "capital-plus-work" || mudarabah) && !(input.workPercent >= 0 && input.workPercent <= 100))
    errors.push("The working partner's share must be between 0% and 100%.");
  if (input.ratio === "capital-plus-work" && !mudarabah && !ps.some((p) => p.working))
    errors.push("Tick at least one working partner, or choose another profit ratio.");

  const weights = ps.map((p) => Math.max(0, f(p.capital)) * (input.weightByMonths ? Math.max(0, f(p.months)) : 1));
  const totalWeight = weights.reduce((s, w) => s + w, 0);
  const totalCapital = ps.reduce((s, p) => s + Math.max(0, f(p.capital)), 0);
  if (totalWeight <= 0) errors.push("Enter capital for at least one partner.");

  const empty: PartnersResult = { lines: [], totalCapital, salaries: 0, distributable: 0, totalLoss: 0, errors, warnings, notes };
  if (errors.length) return empty;

  const result = input.result;
  const salaries = !mudarabah && result > 0 ? ps.map((p) => (p.working ? round2(f(p.monthlySalary) * period) : 0)) : ps.map(() => 0);
  if (!mudarabah && result <= 0 && ps.some((p) => p.working && f(p.monthlySalary) > 0))
    notes.push("No management salary is paid for a loss period in this calculation. Follow your written agreement if it says otherwise.");
  if (mudarabah && ps.some((p) => f(p.monthlySalary) > 0))
    notes.push("In mudarabah the working partner is paid through the agreed profit share, so salaries are left out.");
  const salaryTotal = salaries.reduce((s, x) => s + x, 0);
  const afterSalaries = round2(result - salaryTotal);
  if (result > 0 && afterSalaries < 0) warnings.push("Management salaries are larger than the profit. The shortfall is treated as a loss shared by capital.");

  const profit = Math.max(0, afterSalaries);
  const loss = Math.max(0, -afterSalaries);
  if (loss > totalCapital) warnings.push("The loss is larger than the total capital. How the excess is covered depends on your agreement.");

  // Profit split
  let profitShares: number[];
  let profitWeights: number[];
  if (mudarabah) {
    const workers: number[] = ps.map((p) => (p.working && f(p.capital) === 0 ? 1 : 0));
    const workerPool = round2((profit * input.workPercent) / 100);
    const w = splitByWeights(workerPool, workers);
    const c = splitByWeights(round2(profit - workerPool), weights);
    profitShares = w.map((x, i) => round2(x + c[i]));
    profitWeights = ps.map((_, i) => (workers[i] / Math.max(1, workers.reduce((s, x) => s + x, 0))) * input.workPercent + (weights[i] / totalWeight) * (100 - input.workPercent));
  } else if (input.ratio === "custom") {
    profitWeights = ps.map((p) => f(p.customPercent));
    profitShares = splitByWeights(profit, profitWeights);
  } else if (input.ratio === "capital-plus-work") {
    const workers: number[] = ps.map((p) => (p.working ? 1 : 0));
    const nWorkers = workers.reduce((s, x) => s + x, 0);
    const pool = round2((profit * input.workPercent) / 100);
    const w = splitByWeights(pool, workers);
    const c = splitByWeights(round2(profit - pool), weights);
    profitShares = w.map((x, i) => round2(x + c[i]));
    profitWeights = ps.map((_, i) => (workers[i] / nWorkers) * input.workPercent + (weights[i] / totalWeight) * (100 - input.workPercent));
  } else {
    profitWeights = weights.map((w) => (w / totalWeight) * 100);
    profitShares = splitByWeights(profit, weights);
  }

  // Loss always by capital (weighted by months when chosen). A mudarib has no capital, so bears none.
  const lossShares = splitByWeights(loss, weights);

  const lines: PartnerLine[] = ps.map((p, i) => {
    const drawings = round2(f(p.monthlyDrawing) * (input.weightByMonths ? f(p.months) : period));
    const earned = round2(salaries[i] + profitShares[i]);
    const netPayable = round2(earned - drawings);
    const closingCapital = round2(Math.max(0, f(p.capital)) - lossShares[i] - Math.max(0, drawings - earned));
    return {
      name: p.name || `Partner ${i + 1}`,
      weight: weights[i],
      capitalPercent: round2((weights[i] / totalWeight) * 100),
      profitPercent: round2(profitWeights[i]),
      salary: salaries[i],
      profitShare: profitShares[i],
      lossShare: lossShares[i],
      drawings,
      netPayable,
      closingCapital,
      loan: round2(Math.max(0, f(p.loan))),
    };
  });

  if (lines.some((l) => l.loan > 0))
    notes.push("Partner loans are kept outside capital. They earn no profit, bear no loss and are repaid to the lender as agreed.");

  return { lines, totalCapital, salaries: salaryTotal, distributable: profit, totalLoss: loss, errors, warnings, notes };
}

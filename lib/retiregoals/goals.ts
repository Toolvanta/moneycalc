// Goal planning maths. Rates are yearly percentages; monthly rates are the matching
// effective rates, so 12 monthly steps give exactly the yearly rate.

export function isValidRate(annualPct: number): boolean {
  return Number.isFinite(annualPct) && annualPct > -100;
}

export function monthlyRate(annualPct: number): number {
  if (!isValidRate(annualPct)) return NaN;
  return (1 + annualPct / 100) ** (1 / 12) - 1;
}

export type DepositTiming = "end" | "start";

/** Monthly saving needed to reach `target` in `months`, counting current savings. */
export function monthlyForGoal(
  target: number,
  months: number,
  current: number,
  annualReturn: number,
  timing: DepositTiming = "end",
): number {
  if (!Number.isFinite(target) || !Number.isFinite(months) || !Number.isFinite(current) || !isValidRate(annualReturn)) {
    return NaN;
  }
  const i = monthlyRate(annualReturn);
  const grown = current * (1 + i) ** months;
  const remaining = target - grown;
  if (remaining <= 0) return 0;
  if (months <= 0) return NaN; // no time left to save
  const timingFactor = timing === "start" ? 1 + i : 1;
  const annuityFactor = i === 0 ? months * timingFactor : (((1 + i) ** months - 1) / i) * timingFactor;
  return remaining / annuityFactor;
}

/**
 * Reverse savings goal solver: exact number of months needed to reach `target`
 * starting from `current` and adding `monthlyDeposit` each month at `annualReturn`%/yr.
 */
export function monthsForGoal(
  target: number,
  monthlyDeposit: number,
  current: number,
  annualReturn: number,
  timing: DepositTiming = "end",
): number {
  if (
    !Number.isFinite(target) ||
    !Number.isFinite(monthlyDeposit) ||
    !Number.isFinite(current) ||
    !isValidRate(annualReturn) ||
    monthlyDeposit < 0 ||
    current < 0 ||
    target < 0
  ) {
    return NaN;
  }
  if (current >= target) return 0;
  const i = monthlyRate(annualReturn);
  if (Math.abs(i) < 1e-12) {
    return monthlyDeposit === 0 ? Infinity : (target - current) / monthlyDeposit;
  }
  const dEff = timing === "start" ? monthlyDeposit * (1 + i) : monthlyDeposit;
  const denom = current * i + dEff;
  const numer = target * i + dEff;
  if (denom <= 0 || numer <= 0 || numer / denom <= 0) return Infinity;
  const n = Math.log(numer / denom) / Math.log(1 + i);
  return Number.isFinite(n) && n >= 0 ? n : Infinity;
}

export function inflateTarget(
  amountToday: number,
  annualInflationPct: number,
  months: number,
): { nominalTarget: number; inflationFactor: number } {
  if (!Number.isFinite(amountToday) || !isValidRate(annualInflationPct) || !Number.isFinite(months) || months < 0) {
    return { nominalTarget: NaN, inflationFactor: NaN };
  }
  const inflationFactor = (1 + annualInflationPct / 100) ** (months / 12);
  return { nominalTarget: amountToday * inflationFactor, inflationFactor };
}

export type SavingsScheduleRow = {
  month: number;
  deposit: number;
  interest: number;
  principalTotal: number;
  growthTotal: number;
  balance: number;
};

export function savingsSchedule(
  months: number,
  current: number,
  monthlyDeposit: number,
  annualReturn: number,
  timing: DepositTiming = "end",
): SavingsScheduleRow[] {
  const n = Math.max(0, Math.round(months));
  if (!isValidRate(annualReturn) || !Number.isFinite(current) || !Number.isFinite(monthlyDeposit)) return [];
  const i = monthlyRate(annualReturn);
  const rows: SavingsScheduleRow[] = [];
  let balance = current;
  let principalTotal = current;

  for (let m = 1; m <= n; m++) {
    let interest: number;
    if (timing === "start") {
      balance += monthlyDeposit;
      interest = balance * i;
      balance += interest;
    } else {
      interest = balance * i;
      balance += interest + monthlyDeposit;
    }
    principalTotal += monthlyDeposit;
    rows.push({
      month: m,
      deposit: monthlyDeposit,
      interest,
      principalTotal,
      growthTotal: balance - principalTotal,
      balance,
    });
  }
  return rows;
}

/* -------------------- Retirement Planner -------------------- */

export type PlannedExpense = {
  label: string;
  age: number;
  amountToday: number;
};

export type OtherIncomeType = "inflation-linked" | "fixed";

export type RetirementInputs = {
  age: number;
  retireAge: number;
  lifeExpectancy: number;
  monthlyExpenseToday: number;
  inflation: number;
  returnBefore: number;
  returnAfter: number;
  savings: number;
  otherIncomeMonthly?: number;
  otherIncomeType?: OtherIncomeType;
  annualStepUpPct?: number;
  employerPFMonthly?: number;
  lumpSumAtRetirement?: number;
  plannedExpenses?: PlannedExpense[];
};

export type RetirementYearPoint = {
  age: number;
  phase: "Accumulation" | "Retirement";
  annualContribution: number;
  annualWithdrawal: number;
  annualOtherIncome: number;
  plannedOutflow: number;
  endBalance: number;
};

export type RetirementResult = {
  expenseAtRetirement: number;
  grossCorpus: number;
  corpus: number;
  savingsAtRetirement: number;
  employerPFAtRetirement: number;
  lumpSumAtRetirement: number;
  plannedExpensesAtRetirement: number;
  shortfall: number;
  surplus: number;
  onTrack: boolean;
  monthlySaving: number;
  runsOutAge: number | null;
  schedule: RetirementYearPoint[];
};

function growingAnnuityDuePV(firstPayment: number, g: number, r: number, periods: number): number {
  if (periods <= 0 || firstPayment <= 0) return 0;
  const ratio = (1 + g) / (1 + r);
  if (Math.abs(ratio - 1) < 1e-12) return firstPayment * periods;
  return (firstPayment * (1 - ratio ** periods)) / (1 - ratio);
}

function steppedContributionFVFactor(months: number, iBefore: number, stepUpPct: number): number {
  const step = 1 + stepUpPct / 100;
  let fv = 0;
  for (let m = 0; m < months; m++) {
    const yearIdx = Math.floor(m / 12);
    const contrib = step ** yearIdx;
    fv += contrib * (1 + iBefore) ** (months - 1 - m);
  }
  return fv;
}

export function isValidRetirementInputs(p: RetirementInputs): boolean {
  const stepUp = p.annualStepUpPct ?? 0;
  const otherInc = p.otherIncomeMonthly ?? 0;
  const empPF = p.employerPFMonthly ?? 0;
  const lump = p.lumpSumAtRetirement ?? 0;
  return (
    Number.isFinite(p.age) &&
    Number.isFinite(p.retireAge) &&
    Number.isFinite(p.lifeExpectancy) &&
    Number.isFinite(p.monthlyExpenseToday) &&
    Number.isFinite(p.savings) &&
    isValidRate(p.inflation) &&
    isValidRate(p.returnBefore) &&
    isValidRate(p.returnAfter) &&
    isValidRate(stepUp) &&
    Number.isFinite(otherInc) &&
    Number.isFinite(empPF) &&
    Number.isFinite(lump) &&
    p.age >= 0 &&
    p.age < 100 &&
    p.retireAge > p.age &&
    p.retireAge < 100 &&
    p.lifeExpectancy > p.retireAge &&
    p.lifeExpectancy <= 110 &&
    p.monthlyExpenseToday >= 0 &&
    p.savings >= 0 &&
    otherInc >= 0 &&
    empPF >= 0 &&
    lump >= 0
  );
}

/**
 * Money needed at retirement so monthly withdrawals (rising with inflation, net of other income)
 * last until lifeExpectancy, plus monthly saving needed until retirement.
 */
export function retirement(p: RetirementInputs): RetirementResult {
  if (!isValidRetirementInputs(p)) {
    return {
      expenseAtRetirement: NaN,
      grossCorpus: NaN,
      corpus: NaN,
      savingsAtRetirement: NaN,
      employerPFAtRetirement: NaN,
      lumpSumAtRetirement: NaN,
      plannedExpensesAtRetirement: NaN,
      shortfall: NaN,
      surplus: NaN,
      onTrack: false,
      monthlySaving: NaN,
      runsOutAge: null,
      schedule: [],
    };
  }

  const yearsToGo = p.retireAge - p.age;
  const monthsToGo = Math.round(yearsToGo * 12);
  const monthsRetired = Math.round((p.lifeExpectancy - p.retireAge) * 12);

  const g = monthlyRate(p.inflation);
  const rAfter = monthlyRate(p.returnAfter);
  const rBefore = monthlyRate(p.returnBefore);
  const infAnnual = p.inflation / 100;

  const expenseAtRetirement = p.monthlyExpenseToday * (1 + infAnnual) ** yearsToGo;
  const grossCorpus = growingAnnuityDuePV(expenseAtRetirement, g, rAfter, monthsRetired);

  const otherIncomeMonthly = p.otherIncomeMonthly ?? 0;
  const otherIncomeType: OtherIncomeType = p.otherIncomeType ?? "inflation-linked";

  let corpus = grossCorpus;
  if (otherIncomeMonthly > 0) {
    if (otherIncomeType === "inflation-linked") {
      const otherAtRetirement = otherIncomeMonthly * (1 + infAnnual) ** yearsToGo;
      const netExpenseAtRet = Math.max(0, expenseAtRetirement - otherAtRetirement);
      corpus = growingAnnuityDuePV(netExpenseAtRet, g, rAfter, monthsRetired);
    } else {
      let pv = 0;
      for (let m = 0; m < monthsRetired; m++) {
        const expM = expenseAtRetirement * (1 + g) ** m;
        const netM = Math.max(0, expM - otherIncomeMonthly);
        pv += netM / (1 + rAfter) ** m;
      }
      corpus = pv;
    }
  }

  // PV at retirement of planned large lump-sum expenses (Hajj, weddings, etc.)
  const planned = (p.plannedExpenses ?? []).filter(
    (e) => Number.isFinite(e.age) && Number.isFinite(e.amountToday) && e.amountToday > 0 && e.age >= p.age && e.age <= p.lifeExpectancy,
  );
  let plannedExpensesAtRetirement = 0;
  for (const exp of planned) {
    const yrsFromNow = exp.age - p.age;
    const nominalAmt = exp.amountToday * (1 + infAnnual) ** yrsFromNow;
    const mFromNow = Math.round(yrsFromNow * 12);
    if (mFromNow <= monthsToGo) {
      plannedExpensesAtRetirement += nominalAmt * (1 + rBefore) ** (monthsToGo - mFromNow);
    } else {
      plannedExpensesAtRetirement += nominalAmt / (1 + rAfter) ** (mFromNow - monthsToGo);
    }
  }

  const totalTargetAtRetirement = corpus + plannedExpensesAtRetirement;
  const savingsAtRetirement = p.savings * (1 + p.returnBefore / 100) ** yearsToGo;
  const stepUpPct = p.annualStepUpPct ?? 0;
  const employerPFMonthly = p.employerPFMonthly ?? 0;
  const lumpSumAtRetirement = p.lumpSumAtRetirement ?? 0;

  const fvFactor = steppedContributionFVFactor(monthsToGo, rBefore, stepUpPct);
  const employerPFAtRetirement = employerPFMonthly * fvFactor;
  const totalExistingAtRetirement = savingsAtRetirement + employerPFAtRetirement + lumpSumAtRetirement;

  const remainingToFund = Math.max(0, totalTargetAtRetirement - totalExistingAtRetirement);
  const monthlySaving = remainingToFund <= 0 ? 0 : fvFactor > 0 ? remainingToFund / fvFactor : NaN;
  const onTrack = totalExistingAtRetirement >= totalTargetAtRetirement;
  const shortfall = Math.max(0, totalTargetAtRetirement - totalExistingAtRetirement);
  const surplus = Math.max(0, totalExistingAtRetirement - totalTargetAtRetirement);

  const sim = simulateRetirementPath(p, Number.isFinite(monthlySaving) ? monthlySaving : 0);

  return {
    expenseAtRetirement,
    grossCorpus,
    corpus,
    savingsAtRetirement,
    employerPFAtRetirement,
    lumpSumAtRetirement,
    plannedExpensesAtRetirement,
    shortfall,
    surplus,
    onTrack,
    monthlySaving,
    runsOutAge: sim.runsOutAge,
    schedule: sim.schedule,
  };
}

/**
 * Simulates the retirement portfolio month by month using a given starting monthly saving
 * (which steps up with `annualStepUpPct`), returning yearly balances and when money runs out.
 */
export function simulateRetirementPath(
  p: RetirementInputs,
  startingMonthlySaving: number,
): { runsOutAge: number | null; schedule: RetirementYearPoint[]; endingBalance: number } {
  if (!isValidRetirementInputs(p) || !Number.isFinite(startingMonthlySaving) || startingMonthlySaving < 0) {
    return { runsOutAge: null, schedule: [], endingBalance: NaN };
  }

  const monthsToGo = Math.round((p.retireAge - p.age) * 12);
  const monthsRetired = Math.round((p.lifeExpectancy - p.retireAge) * 12);
  const totalMonths = monthsToGo + monthsRetired;

  const rBefore = monthlyRate(p.returnBefore);
  const rAfter = monthlyRate(p.returnAfter);
  const g = monthlyRate(p.inflation);
  const stepFactor = 1 + (p.annualStepUpPct ?? 0) / 100;
  const employerPF = p.employerPFMonthly ?? 0;
  const lumpSum = p.lumpSumAtRetirement ?? 0;
  const otherIncBase = p.otherIncomeMonthly ?? 0;
  const otherIncType: OtherIncomeType = p.otherIncomeType ?? "inflation-linked";
  const infAnnual = p.inflation / 100;

  const plannedByMonth = new Map<number, number>();
  for (const exp of p.plannedExpenses ?? []) {
    if (!Number.isFinite(exp.age) || !Number.isFinite(exp.amountToday) || exp.amountToday <= 0) continue;
    if (exp.age < p.age || exp.age > p.lifeExpectancy) continue;
    const mIdx = Math.min(totalMonths - 1, Math.max(0, Math.round((exp.age - p.age) * 12)));
    const nominal = exp.amountToday * (1 + infAnnual) ** (exp.age - p.age);
    plannedByMonth.set(mIdx, (plannedByMonth.get(mIdx) ?? 0) + nominal);
  }

  let balance = p.savings;
  let runsOutAge: number | null = null;
  const schedule: RetirementYearPoint[] = [
    {
      age: p.age,
      phase: "Accumulation",
      annualContribution: 0,
      annualWithdrawal: 0,
      annualOtherIncome: 0,
      plannedOutflow: 0,
      endBalance: balance,
    },
  ];

  let yrContrib = 0;
  let yrWithdraw = 0;
  let yrOther = 0;
  let yrPlanned = 0;

  for (let m = 0; m < totalMonths; m++) {
    const plannedOut = plannedByMonth.get(m) ?? 0;
    if (plannedOut > 0) {
      balance -= plannedOut;
      yrPlanned += plannedOut;
    }

    if (m === monthsToGo && lumpSum > 0) {
      balance += lumpSum;
    }

    if (m < monthsToGo) {
      const yrIdx = Math.floor(m / 12);
      const contrib = (startingMonthlySaving + employerPF) * stepFactor ** yrIdx;
      balance = balance * (1 + rBefore) + contrib;
      yrContrib += contrib;
    } else {
      const retM = m - monthsToGo;
      const expM = p.monthlyExpenseToday * (1 + g) ** m;
      const incM = otherIncType === "inflation-linked" ? otherIncBase * (1 + g) ** m : otherIncBase;
      const netW = Math.max(0, expM - incM);
      yrOther += Math.min(expM, incM);
      // Withdrawal at start of month (growing annuity due)
      balance = (balance - netW) * (1 + rAfter);
      yrWithdraw += netW;
      if (runsOutAge === null && balance < -1e-2 && retM >= 0) {
        runsOutAge = Number((p.age + (m + 1) / 12).toFixed(1));
      }
    }

    if ((m + 1) % 12 === 0 || m === totalMonths - 1) {
      const currentAge = Number((p.age + (m + 1) / 12).toFixed(1));
      schedule.push({
        age: currentAge,
        phase: m < monthsToGo ? "Accumulation" : "Retirement",
        annualContribution: yrContrib,
        annualWithdrawal: yrWithdraw,
        annualOtherIncome: yrOther,
        plannedOutflow: yrPlanned,
        endBalance: Math.max(0, balance),
      });
      yrContrib = 0;
      yrWithdraw = 0;
      yrOther = 0;
      yrPlanned = 0;
    }
  }

  return { runsOutAge, schedule, endingBalance: balance };
}

export type MoneyLastsInputs = {
  currentAge: number;
  currentCorpus: number;
  monthlyExpenseToday: number;
  inflation: number;
  returnRate: number;
  otherIncomeMonthly?: number;
  otherIncomeType?: OtherIncomeType;
  plannedExpenses?: PlannedExpense[];
  maxAge?: number;
};

export type MoneyLastsResult = {
  monthsLasted: number;
  yearsLasted: number;
  runsOutAge: number | null;
  lastsBeyondMaxAge: boolean;
  balanceAtMaxAge: number;
  schedule: Array<{ age: number; annualWithdrawal: number; endBalance: number }>;
};

/**
 * Reverse retirement mode for someone already retired:
 * computes how long `currentCorpus` lasts given monthly expenses, inflation, return, and pension income.
 */
export function moneyLastsUntil(p: MoneyLastsInputs): MoneyLastsResult {
  const maxAge = p.maxAge ?? 100;
  const otherInc = p.otherIncomeMonthly ?? 0;
  const otherType: OtherIncomeType = p.otherIncomeType ?? "inflation-linked";
  if (
    !Number.isFinite(p.currentAge) ||
    !Number.isFinite(p.currentCorpus) ||
    !Number.isFinite(p.monthlyExpenseToday) ||
    !isValidRate(p.inflation) ||
    !isValidRate(p.returnRate) ||
    p.currentAge < 0 ||
    p.currentAge >= maxAge ||
    p.currentCorpus < 0 ||
    p.monthlyExpenseToday < 0 ||
    otherInc < 0
  ) {
    return {
      monthsLasted: NaN,
      yearsLasted: NaN,
      runsOutAge: null,
      lastsBeyondMaxAge: false,
      balanceAtMaxAge: NaN,
      schedule: [],
    };
  }

  const maxMonths = Math.round((maxAge - p.currentAge) * 12);
  const g = monthlyRate(p.inflation);
  const r = monthlyRate(p.returnRate);
  const infAnnual = p.inflation / 100;

  const plannedByMonth = new Map<number, number>();
  for (const exp of p.plannedExpenses ?? []) {
    if (!Number.isFinite(exp.age) || !Number.isFinite(exp.amountToday) || exp.amountToday <= 0) continue;
    if (exp.age < p.currentAge || exp.age > maxAge) continue;
    const mIdx = Math.max(0, Math.round((exp.age - p.currentAge) * 12));
    const nominal = exp.amountToday * (1 + infAnnual) ** (exp.age - p.currentAge);
    plannedByMonth.set(mIdx, (plannedByMonth.get(mIdx) ?? 0) + nominal);
  }

  let balance = p.currentCorpus;
  let monthsLasted = 0;
  let depleted = false;
  let yrWithdraw = 0;
  const schedule: Array<{ age: number; annualWithdrawal: number; endBalance: number }> = [
    { age: p.currentAge, annualWithdrawal: 0, endBalance: balance },
  ];

  for (let m = 0; m < maxMonths; m++) {
    const plannedOut = plannedByMonth.get(m) ?? 0;
    const expM = p.monthlyExpenseToday * (1 + g) ** m;
    const incM = otherType === "inflation-linked" ? otherInc * (1 + g) ** m : otherInc;
    const netW = Math.max(0, expM - incM) + plannedOut;

    if (balance < netW) {
      depleted = true;
      yrWithdraw += Math.max(0, balance);
      balance = 0;
      if ((m + 1) % 12 !== 0) {
        schedule.push({
          age: Number((p.currentAge + (m + 1) / 12).toFixed(1)),
          annualWithdrawal: yrWithdraw,
          endBalance: 0,
        });
      }
      break;
    }

    balance = (balance - netW) * (1 + r);
    yrWithdraw += netW;
    monthsLasted = m + 1;

    if ((m + 1) % 12 === 0 || m === maxMonths - 1) {
      schedule.push({
        age: Number((p.currentAge + (m + 1) / 12).toFixed(1)),
        annualWithdrawal: yrWithdraw,
        endBalance: Math.max(0, balance),
      });
      yrWithdraw = 0;
    }
  }

  return {
    monthsLasted,
    yearsLasted: Number((monthsLasted / 12).toFixed(1)),
    runsOutAge: depleted ? Number((p.currentAge + monthsLasted / 12).toFixed(1)) : null,
    lastsBeyondMaxAge: !depleted,
    balanceAtMaxAge: depleted ? 0 : balance,
    schedule,
  };
}

/* -------------------- FIRE Calculator -------------------- */

export type FireOptions = {
  monthly?: boolean;
  currentAge?: number;
  traditionalRetireAge?: number;
  leanExpenses?: number;
  fatExpenses?: number;
  partTimeIncome?: number;
};

export type FireSchedulePoint = {
  year: number;
  age: number | null;
  balance: number;
  target: number;
  coastTarget: number | null;
};

export type FireResult = {
  target: number;
  years: number;
  valueThen: number;
  alreadyFI: boolean;
  fiAge: number | null;
  coastFireTarget: number | null;
  isCoastFire: boolean;
  coastFireYears: number | null;
  leanTarget: number;
  fatTarget: number;
  baristaTarget: number;
  requiredAnnualSavingFor40Yrs: number;
  swrSensitivity: Array<{ swr: number; target: number; years: number; fiAge: number | null }>;
  schedule: FireSchedulePoint[];
};

function yearsToReachTarget(
  target: number,
  savings: number,
  annualSaving: number,
  annualReturn: number,
  monthly = false,
): { years: number; valueThen: number; balances: number[] } {
  if (savings >= target) return { years: 0, valueThen: savings, balances: [savings] };
  let value = savings;
  const balances: number[] = [savings];
  if (monthly) {
    const i = monthlyRate(annualReturn);
    const monthlySaving = annualSaving / 12;
    let months = 0;
    while (value < target && months < 1200) {
      value = value * (1 + i) + monthlySaving;
      months++;
      if (months % 12 === 0 || value >= target) {
        if (months % 12 === 0) balances.push(value);
      }
    }
    if (value >= target && months % 12 !== 0) balances.push(value);
    return {
      years: value >= target ? Number((months / 12).toFixed(1)) : NaN,
      valueThen: value,
      balances,
    };
  }

  let years = 0;
  while (value < target && years < 100) {
    value = value * (1 + annualReturn / 100) + annualSaving;
    years++;
    balances.push(value);
  }
  return { years: value >= target ? years : NaN, valueThen: value, balances };
}

/** FIRE number and how many years until savings reach it, plus Coast/Lean/Fat/Barista FIRE & SWR sensitivity. */
export function fire(
  annualExpenses: number,
  withdrawalRate: number,
  savings: number,
  annualSaving: number,
  annualReturn: number,
  options: FireOptions = {},
): FireResult {
  const swrDec = withdrawalRate / 100;
  const target = annualExpenses / swrDec;
  const monthly = options.monthly ?? false;
  const sim = yearsToReachTarget(target, savings, annualSaving, annualReturn, monthly);
  const alreadyFI = savings >= target;
  const currentAge = options.currentAge;
  const tradRetireAge = options.traditionalRetireAge ?? 60;
  const fiAge = currentAge !== undefined && Number.isFinite(sim.years) ? Number((currentAge + sim.years).toFixed(1)) : null;

  const r = annualReturn / 100;
  let coastFireTarget: number | null = null;
  let isCoastFire = false;
  let coastFireYears: number | null = null;
  if (currentAge !== undefined && tradRetireAge > currentAge && isValidRate(annualReturn)) {
    const yrsToTrad = tradRetireAge - currentAge;
    coastFireTarget = target / (1 + r) ** yrsToTrad;
    isCoastFire = savings >= coastFireTarget;
    if (isCoastFire) {
      coastFireYears = 0;
    } else {
      // Simulate until balance(t) >= target / (1 + r)^(tradRetireAge - (currentAge + t))
      let v = savings;
      let y = 0;
      while (y < yrsToTrad) {
        const neededThen = target / (1 + r) ** (yrsToTrad - y);
        if (v >= neededThen) break;
        v = v * (1 + r) + annualSaving;
        y++;
      }
      const neededAtEnd = target / (1 + r) ** Math.max(0, yrsToTrad - y);
      coastFireYears = v >= neededAtEnd ? y : null;
    }
  }

  const leanExpenses = options.leanExpenses ?? annualExpenses * 0.75;
  const fatExpenses = options.fatExpenses ?? annualExpenses * 1.5;
  const partTime = Math.max(0, options.partTimeIncome ?? 0);
  const leanTarget = Math.max(0, leanExpenses) / swrDec;
  const fatTarget = Math.max(0, fatExpenses) / swrDec;
  const baristaTarget = Math.max(0, annualExpenses - partTime) / swrDec;

  const requiredAnnualSavingFor40Yrs = monthlyForGoal(target, 40 * 12, savings, annualReturn) * 12;

  const swrSensitivity = [3, 3.5, 4, 4.5, 5].map((swr) => {
    const t = annualExpenses / (swr / 100);
    const res = yearsToReachTarget(t, savings, annualSaving, annualReturn, monthly);
    return {
      swr,
      target: t,
      years: res.years,
      fiAge: currentAge !== undefined && Number.isFinite(res.years) ? Number((currentAge + res.years).toFixed(1)) : null,
    };
  });

  const maxYearsToChart = Math.min(
    50,
    Math.max(10, Number.isFinite(sim.years) ? Math.ceil(sim.years) + 2 : 30),
  );
  const schedule: FireSchedulePoint[] = [];
  let bal = savings;
  for (let y = 0; y <= maxYearsToChart; y++) {
    const coastAtY =
      currentAge !== undefined && tradRetireAge > currentAge && currentAge + y <= tradRetireAge
        ? target / (1 + r) ** (tradRetireAge - (currentAge + y))
        : null;
    schedule.push({
      year: y,
      age: currentAge !== undefined ? currentAge + y : null,
      balance: bal,
      target,
      coastTarget: coastAtY,
    });
    if (monthly) {
      const i = monthlyRate(annualReturn);
      const mSav = annualSaving / 12;
      for (let m = 0; m < 12; m++) bal = bal * (1 + i) + mSav;
    } else {
      bal = bal * (1 + r) + annualSaving;
    }
  }

  return {
    target,
    years: sim.years,
    valueThen: sim.valueThen,
    alreadyFI,
    fiAge,
    coastFireTarget,
    isCoastFire,
    coastFireYears,
    leanTarget,
    fatTarget,
    baristaTarget,
    requiredAnnualSavingFor40Yrs,
    swrSensitivity,
    schedule,
  };
}

/** Years to FI purely from savings rate % (assuming starting from 0 or optional savings-to-income ratio). */
export function fireYearsFromSavingsRate(
  savingsRatePct: number,
  annualReturn: number,
  withdrawalRate = 4,
): number {
  if (savingsRatePct <= 0 || savingsRatePct >= 100 || withdrawalRate <= 0 || !isValidRate(annualReturn)) return NaN;
  const income = 100;
  const saving = savingsRatePct;
  const expenses = income - saving;
  return fire(expenses, withdrawalRate, 0, saving, annualReturn).years;
}

/* -------------------- Inflation & Depreciation -------------------- */

/** What `amount` costs after `years` of inflation, and what it is worth in today's money. */
export function inflation(amount: number, rate: number, years: number) {
  const factor = (1 + rate / 100) ** years;
  return { futureCost: amount * factor, todaysValue: amount / factor, lostPercent: (1 - 1 / factor) * 100 };
}

/** Yearly inflation implied by a price going from `from` to `to` over `years`. */
export function impliedRate(from: number, to: number, years: number): number {
  return ((to / from) ** (1 / years) - 1) * 100;
}

export type InflationYearRow = {
  year: number;
  futureCost: number;
  todaysValue: number;
  scenarios: Record<number, number>;
};

export function inflationSeries(
  amount: number,
  rate: number,
  years: number,
  scenarioRates: number[] = [5, 10, 15],
): InflationYearRow[] {
  if (!Number.isFinite(amount) || amount < 0 || !isValidRate(rate) || !Number.isFinite(years) || years < 0) {
    return [];
  }
  const n = Math.min(100, Math.round(years));
  const rows: InflationYearRow[] = [];
  for (let y = 0; y <= n; y++) {
    const r = inflation(amount, rate, y);
    const scenarios: Record<number, number> = {};
    for (const sr of scenarioRates) {
      scenarios[sr] = amount * (1 + sr / 100) ** y;
    }
    rows.push({
      year: y,
      futureCost: r.futureCost,
      todaysValue: r.todaysValue,
      scenarios,
    });
  }
  return rows;
}

export function rupeeDepreciation(
  pkrAmount: number,
  usdRateToday: number,
  annualDepreciationPct: number,
  years: number,
) {
  if (
    !Number.isFinite(pkrAmount) ||
    pkrAmount < 0 ||
    !Number.isFinite(usdRateToday) ||
    usdRateToday <= 0 ||
    !isValidRate(annualDepreciationPct) ||
    !Number.isFinite(years) ||
    years < 0
  ) {
    return null;
  }
  const factor = (1 + annualDepreciationPct / 100) ** years;
  const futureUsdRate = usdRateToday * factor;
  const usdValueToday = pkrAmount / usdRateToday;
  const usdValueThen = pkrAmount / futureUsdRate;
  const pkrNeededForSameUsd = usdValueToday * futureUsdRate;
  return { futureUsdRate, usdValueToday, usdValueThen, pkrNeededForSameUsd };
}

/* -------------------- Education Fund Planner -------------------- */

/**
 * Education: total cost of a course starting in `yearsUntil` years and lasting `duration` years,
 * with fees rising by `feeInflation` each year.
 * Supports fractional duration (partial final year) and yearsUntil = 0 (already studying).
 * timing "spread" (default): each year's fee is paid when it falls due, so the money needed at course start is
 *   the present value of the fees at `annualReturn` (the fund keeps earning while it pays out).
 * timing "start": the whole cost is treated as needed on the first day (cautious; saves a little more).
 */
export function educationFund(
  yearlyCostToday: number,
  yearsUntil: number,
  duration: number,
  feeInflation: number,
  savings: number,
  annualReturn: number,
  timing: "spread" | "start" = "spread",
) {
  if (
    !Number.isFinite(yearlyCostToday) ||
    yearlyCostToday <= 0 ||
    !Number.isFinite(yearsUntil) ||
    yearsUntil < 0 ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    !isValidRate(feeInflation) ||
    !Number.isFinite(savings) ||
    savings < 0 ||
    !isValidRate(annualReturn)
  ) {
    return { total: NaN, needed: NaN, monthly: NaN, lumpSumToday: NaN };
  }

  let total = 0;
  let needed = 0;
  const fullYears = Math.floor(duration);
  const partialYear = duration - fullYears;

  for (let k = 0; k < fullYears; k++) {
    const fee = yearlyCostToday * (1 + feeInflation / 100) ** (yearsUntil + k);
    total += fee;
    needed += timing === "start" ? fee : fee / (1 + annualReturn / 100) ** k;
  }
  if (partialYear > 1e-6) {
    const fee = yearlyCostToday * (1 + feeInflation / 100) ** (yearsUntil + fullYears) * partialYear;
    total += fee;
    needed += timing === "start" ? fee : fee / (1 + annualReturn / 100) ** fullYears;
  }

  const monthsToStart = Math.round(yearsUntil * 12);
  const monthly =
    monthsToStart === 0
      ? Math.max(0, needed - savings) / Math.max(1, Math.round(duration * 12))
      : monthlyForGoal(needed, monthsToStart, savings, annualReturn);
  const lumpSumToday = Math.max(0, needed / (1 + annualReturn / 100) ** yearsUntil - savings);

  return { total, needed, monthly, lumpSumToday };
}

export type EducationChildPlan = {
  id: string;
  name: string;
  yearlyCostToday: number;
  currency: string;
  exchangeRate: number; // PKR per 1 currency unit (1 when PKR)
  pkrDepreciationPct: number; // 0 when PKR
  yearsUntil: number;
  duration: number;
  feeInflation: number;
  savings: number; // in PKR
  annualReturn: number; // in PKR
  timing: "spread" | "start";
};

export type EducationYearScheduleRow = {
  yearIndex: number;
  label: string;
  contribution: number;
  feePaidPkr: number;
  endBalancePkr: number;
};

export type EducationPlanResult = {
  totalPkr: number;
  neededAtStartPkr: number;
  monthlyPkr: number;
  lumpSumTodayPkr: number;
  firstYearFeePkr: number;
  effectiveFeeGrowthPct: number;
  inflationExceedsReturn: boolean;
  alreadyStudying: boolean;
  schedule: EducationYearScheduleRow[];
};

export function educationFundAdvanced(plan: EducationChildPlan): EducationPlanResult {
  const {
    yearlyCostToday,
    exchangeRate,
    pkrDepreciationPct,
    yearsUntil,
    duration,
    feeInflation,
    savings,
    annualReturn,
    timing,
  } = plan;

  if (
    !Number.isFinite(yearlyCostToday) ||
    yearlyCostToday <= 0 ||
    !Number.isFinite(exchangeRate) ||
    exchangeRate <= 0 ||
    !isValidRate(pkrDepreciationPct) ||
    !Number.isFinite(yearsUntil) ||
    yearsUntil < 0 ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    !isValidRate(feeInflation) ||
    !Number.isFinite(savings) ||
    savings < 0 ||
    !isValidRate(annualReturn)
  ) {
    return {
      totalPkr: NaN,
      neededAtStartPkr: NaN,
      monthlyPkr: NaN,
      lumpSumTodayPkr: NaN,
      firstYearFeePkr: NaN,
      effectiveFeeGrowthPct: NaN,
      inflationExceedsReturn: false,
      alreadyStudying: false,
      schedule: [],
    };
  }

  // Combined annual growth of fee in PKR = (1 + feeInf) * (1 + dep) - 1
  const effectiveGrowthFactor = (1 + feeInflation / 100) * (1 + pkrDepreciationPct / 100);
  const effectiveFeeGrowthPct = (effectiveGrowthFactor - 1) * 100;
  const yearlyCostTodayPkr = yearlyCostToday * exchangeRate;

  const base = educationFund(
    yearlyCostTodayPkr,
    yearsUntil,
    duration,
    effectiveFeeGrowthPct,
    savings,
    annualReturn,
    timing,
  );

  const firstYearFeePkr = yearlyCostTodayPkr * effectiveGrowthFactor ** yearsUntil;
  const alreadyStudying = yearsUntil === 0;
  const inflationExceedsReturn = effectiveFeeGrowthPct > annualReturn;

  // Build year-by-year accumulation then drawdown schedule
  const schedule: EducationYearScheduleRow[] = [];
  const startYearInt = Math.round(yearsUntil);
  const totalSpanYears = startYearInt + Math.ceil(duration);
  const rMonth = monthlyRate(annualReturn);
  let bal = savings;
  const fullYears = Math.floor(duration);
  const partial = duration - fullYears;

  // Remaining fees map by course year offset k
  const feeAtYear = (t: number): number => {
    const k = t - startYearInt;
    if (k < 0) return 0;
    if (k < fullYears) return yearlyCostTodayPkr * effectiveGrowthFactor ** t;
    if (k === fullYears && partial > 1e-6) return yearlyCostTodayPkr * effectiveGrowthFactor ** t * partial;
    return 0;
  };

  if (alreadyStudying) {
    // Pay-as-you-go: pay each year's fee as due
    for (let t = 0; t < Math.ceil(duration); t++) {
      const fee = feeAtYear(t);
      const netFromBal = Math.min(bal, fee);
      const outOfPocket = fee - netFromBal;
      bal = (bal - netFromBal) * (1 + annualReturn / 100);
      schedule.push({
        yearIndex: t,
        label: `Year ${t + 1} (Study)`,
        contribution: outOfPocket,
        feePaidPkr: fee,
        endBalancePkr: Math.max(0, bal),
      });
    }
  } else {
    for (let t = 0; t < totalSpanYears; t++) {
      let contribYear = 0;
      const feeDue = feeAtYear(t);
      if (t < startYearInt) {
        for (let m = 0; m < 12; m++) {
          bal = bal * (1 + rMonth) + base.monthly;
          contribYear += base.monthly;
        }
      } else {
        bal = Math.max(0, bal - feeDue) * (1 + annualReturn / 100);
      }
      schedule.push({
        yearIndex: t + 1,
        label: t < startYearInt ? `Year ${t + 1} (Save)` : `Year ${t + 1} (Study)`,
        contribution: contribYear,
        feePaidPkr: feeDue,
        endBalancePkr: Math.max(0, bal),
      });
    }
  }

  return {
    totalPkr: base.total,
    neededAtStartPkr: base.needed,
    monthlyPkr: base.monthly,
    lumpSumTodayPkr: base.lumpSumToday,
    firstYearFeePkr,
    effectiveFeeGrowthPct,
    inflationExceedsReturn,
    alreadyStudying,
    schedule,
  };
}

export function combineEducationPlans(plans: EducationChildPlan[]) {
  const results = plans.map((p) => ({ plan: p, result: educationFundAdvanced(p) }));
  const validResults = results.filter((r) => Number.isFinite(r.result.monthlyPkr));
  const combinedMonthlyPkr = validResults.reduce((acc, r) => acc + r.result.monthlyPkr, 0);
  const combinedTotalPkr = validResults.reduce((acc, r) => acc + r.result.totalPkr, 0);
  const combinedNeededPkr = validResults.reduce((acc, r) => acc + r.result.neededAtStartPkr, 0);
  const combinedLumpSumTodayPkr = validResults.reduce((acc, r) => acc + r.result.lumpSumTodayPkr, 0);

  const maxYears = validResults.reduce((mx, r) => Math.max(mx, r.result.schedule.length), 0);
  const combinedSchedule: Array<{ year: number; totalBalancePkr: number; totalFeePaidPkr: number }> = [];
  for (let i = 0; i < maxYears; i++) {
    let totalBal = 0;
    let totalFee = 0;
    for (const r of validResults) {
      const row = r.result.schedule[i];
      if (row) {
        totalBal += row.endBalancePkr;
        totalFee += row.feePaidPkr;
      }
    }
    combinedSchedule.push({ year: i + 1, totalBalancePkr: totalBal, totalFeePaidPkr: totalFee });
  }

  return {
    items: results,
    combinedMonthlyPkr,
    combinedTotalPkr,
    combinedNeededPkr,
    combinedLumpSumTodayPkr,
    combinedSchedule,
  };
}

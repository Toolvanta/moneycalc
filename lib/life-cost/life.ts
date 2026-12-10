// Pure life-cost calculation & planning logic. Rates are percentages (5 = 5%).

/** Monthly instalment for a fixed-rate loan (monthly compounding). */
export function emi(principal: number, annualRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 12 / 100;
  if (r === 0) return principal / months;
  const f = (1 + r) ** months;
  return (principal * r * f) / (f - 1);
}

/** Loan balance left after `paid` monthly instalments. */
export function balanceAfter(principal: number, annualRate: number, months: number, paid: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const n = Math.min(Math.max(0, paid), months);
  const r = annualRate / 12 / 100;
  if (r === 0) return principal * (1 - n / months);
  const p = emi(principal, annualRate, months);
  const f = (1 + r) ** n;
  return Math.max(0, principal * f - (p * (f - 1)) / r);
}

/* ============================================================================
 * 1. RENT VS BUY
 * ========================================================================== */

export type RentBuyInputs = {
  homePrice: number;
  downPct: number;
  loanRate: number;
  loanYears: number;
  /** Years you expect to stay; the home is sold at the end. */
  years: number;
  /** Buying fees / stamp duty / transfer taxes as % of price (paid once). */
  buyCostPct: number;
  /** Selling fees as % of the sale price. */
  sellCostPct: number;
  /** Property tax + maintenance + insurance, % of home value per year. */
  ownCostPct: number;
  appreciation: number;
  rent: number;
  rentIncrease: number;
  /** Return you could earn on the money not spent up front or saved monthly. */
  investReturn: number;
  /** Refundable rent security deposit expressed in months of initial rent (0% return). */
  rentDepositMonths?: number;
  /** Optional mortgage interest tax relief percentage (0–100). */
  taxReliefPct?: number;
};

export type RentBuyRow = {
  year: number;
  rentCost: number;
  buyCost: number;
  homeValue: number;
  loanBalance: number;
  renterNetWorth: number;
  buyerNetWorth: number;
  renterPortfolio: number;
  buyerPortfolio: number;
  taxSaved: number;
};

/**
 * Year-by-year comparison of renting vs buying (as if you sold at the end of that year).
 *
 * Fair-comparison two-path net worth model:
 * Both households start with equal capital `max(buyerUpfront, rentDeposit)`.
 * - Buyer puts `down + buyFees` into the home; Renter puts `rentDeposit` into a 0%-return
 *   deposit and invests the remaining upfront capital at `investReturn`.
 * - Each month, whichever path has the lower cash outflow invests the difference at `investReturn`.
 * - At year end, `renterNetWorth = renterPortfolio + rentDeposit`, while
 *   `buyerNetWorth = netSaleProceeds + buyerPortfolio`.
 */
export function rentVsBuy(i: RentBuyInputs): RentBuyRow[] {
  const down = (i.homePrice * i.downPct) / 100;
  const loan = Math.max(0, i.homePrice - down);
  const loanMonths = Math.round(i.loanYears * 12);
  const payment = emi(loan, i.loanRate, loanMonths);
  const upfront = down + (i.homePrice * i.buyCostPct) / 100;
  const rentDeposit = Math.max(0, i.rent * (i.rentDepositMonths ?? 0));
  const taxReliefRate = Math.min(100, Math.max(0, i.taxReliefPct ?? 0)) / 100;
  const monthlyLoanRate = i.loanRate / 1200;
  const monthlyGrowth = (1 + i.investReturn / 100) ** (1 / 12);

  const rows: RentBuyRow[] = [];
  let rentPaid = 0;
  let ownPaid = 0;
  let instalments = 0;
  let taxSaved = 0;
  let rent = i.rent;
  let runningLoan = loan;

  let renterPot = Math.max(0, upfront - rentDeposit);
  let renterDeposits = renterPot;
  let buyerPot = Math.max(0, rentDeposit - upfront);
  let buyerDeposits = buyerPot;

  const years = Math.round(i.years);
  for (let year = 1; year <= years; year++) {
    const valueStart = i.homePrice * (1 + i.appreciation / 100) ** (year - 1);
    const monthlyOwnUpkeep = (valueStart * i.ownCostPct) / 1200;

    for (let m = 1; m <= 12; m++) {
      const month = (year - 1) * 12 + m;
      let monthlyMortgageOutflow = 0;
      let monthlyTaxRelief = 0;

      if (month <= loanMonths && runningLoan > 0) {
        const interestThisMonth = runningLoan * monthlyLoanRate;
        const principalThisMonth = Math.max(0, payment - interestThisMonth);
        runningLoan = Math.max(0, runningLoan - principalThisMonth);
        monthlyTaxRelief = interestThisMonth * taxReliefRate;
        monthlyMortgageOutflow = payment - monthlyTaxRelief;
        instalments += monthlyMortgageOutflow;
        taxSaved += monthlyTaxRelief;
      }

      const owning = monthlyMortgageOutflow + monthlyOwnUpkeep;
      ownPaid += monthlyOwnUpkeep;
      rentPaid += rent;
      renterPot *= monthlyGrowth;
      buyerPot *= monthlyGrowth;

      const diff = owning - rent;
      if (diff > 0) {
        renterPot += diff;
        renterDeposits += diff;
      } else {
        buyerPot -= diff;
        buyerDeposits -= diff;
      }
    }

    rent *= 1 + i.rentIncrease / 100;
    const homeValue = i.homePrice * (1 + i.appreciation / 100) ** year;
    const loanBalance = balanceAfter(loan, i.loanRate, loanMonths, year * 12);
    const saleCash = homeValue * (1 - i.sellCostPct / 100) - loanBalance;
    const renterGains = renterPot - renterDeposits;
    const buyerGains = buyerPot - buyerDeposits;

    rows.push({
      year,
      rentCost: rentPaid - renterGains,
      buyCost: upfront + instalments + ownPaid - saleCash - buyerGains,
      homeValue,
      loanBalance,
      renterNetWorth: renterPot + rentDeposit,
      buyerNetWorth: saleCash + buyerPot,
      renterPortfolio: renterPot,
      buyerPortfolio: buyerPot,
      taxSaved,
    });
  }
  return rows;
}

export type SensitivityCell = {
  appreciation: number;
  investReturn: number;
  winner: "buy" | "rent" | "tie";
  /** Positive means buying leaves higher net worth; negative means renting wins. */
  netWorthDiff: number;
  breakEvenYear: number | null;
};

/** Computes a sensitivity grid around appreciation and investment return (default ±2%). */
export function rentVsBuySensitivity(
  base: RentBuyInputs,
  offsets: readonly number[] = [-2, 0, 2],
): SensitivityCell[][] {
  return offsets.map((appDelta) =>
    offsets.map((invDelta) => {
      const appreciation = Math.max(-99, base.appreciation + appDelta);
      const investReturn = Math.max(0, base.investReturn + invDelta);
      const rows = rentVsBuy({ ...base, appreciation, investReturn });
      const last = rows.at(-1);
      const diff = last ? last.buyerNetWorth - last.renterNetWorth : 0;
      const breakEven = rows.find((r) => r.buyerNetWorth >= r.renterNetWorth)?.year ?? null;
      return {
        appreciation,
        investReturn,
        winner: Math.abs(diff) < 1 ? "tie" : diff > 0 ? "buy" : "rent",
        netWorthDiff: diff,
        breakEvenYear: breakEven,
      };
    }),
  );
}

/* ============================================================================
 * 2. CAR OWNERSHIP COST
 * ========================================================================== */

export type FuelUnit = "km_l" | "l_100km" | "mpg_us" | "mpg_uk" | "kwh_100km" | "km_kwh";
export type PowertrainMode = "petrol" | "hybrid" | "ev";

const KM_PER_MILE = 1.609344;
const LITRES_PER_US_GAL = 3.785411784;
const LITRES_PER_UK_GAL = 4.54609;

/** Converts a distance + efficiency + unit into litres (for fuel) or kWh (for EV). */
export function energyUnitsNeeded(distanceKm: number, efficiency: number, unit: FuelUnit): number {
  if (distanceKm <= 0 || efficiency <= 0) return 0;
  switch (unit) {
    case "km_l":
    case "km_kwh":
      return distanceKm / efficiency;
    case "l_100km":
    case "kwh_100km":
      return (distanceKm / 100) * efficiency;
    case "mpg_us":
      return ((distanceKm / KM_PER_MILE) / efficiency) * LITRES_PER_US_GAL;
    case "mpg_uk":
      return ((distanceKm / KM_PER_MILE) / efficiency) * LITRES_PER_UK_GAL;
  }
}

/** Estimates compound resale value from annual depreciation % (e.g. 12 = 12%/yr). */
export function estimateResaleValue(price: number, annualDepPct: number, years: number): number {
  if (price <= 0 || years <= 0) return Math.max(0, price);
  const keepFactor = Math.max(0, 1 - annualDepPct / 100);
  return Math.round(price * keepFactor ** years);
}

export type CarInputs = {
  price: number;
  downPayment: number;
  loanRate: number;
  loanYears: number;
  years: number;
  resaleValue: number;
  kmPerYear: number;
  /** Distance per litre (or per unit of energy). */
  efficiency: number;
  fuelPrice: number;
  /** Insurance, maintenance, tax, parking… per year. */
  yearlyCosts: number;
};

/** Total cost of owning a car for `years`, then selling it (any loan left is paid off from the sale). */
export function carCost(c: CarInputs) {
  const loan = Math.max(0, c.price - c.downPayment);
  const loanMonths = Math.round(c.loanYears * 12);
  const months = Math.round(c.years * 12);
  const payment = emi(loan, c.loanRate, loanMonths);
  const paidMonths = Math.min(months, loanMonths);
  const loanPaid = payment * paidMonths + balanceAfter(loan, c.loanRate, loanMonths, paidMonths);
  const interest = loanPaid - loan;
  const fuel = c.efficiency > 0 ? ((c.kmPerYear * c.years) / c.efficiency) * c.fuelPrice : 0;
  const running = c.yearlyCosts * c.years;
  const depreciation = c.price - c.resaleValue;
  const total = depreciation + interest + fuel + running;
  const km = c.kmPerYear * c.years;
  return {
    payment,
    interest,
    fuel,
    running,
    depreciation,
    total,
    perYear: c.years > 0 ? total / c.years : NaN,
    perMonth: months > 0 ? total / months : NaN,
    perKm: km > 0 ? total / km : NaN,
  };
}

export type CarDetailedInputs = {
  price: number;
  downPayment: number;
  loanRate: number;
  loanYears: number;
  years: number;
  resaleValue: number;
  kmPerYear: number;
  powertrain: PowertrainMode;
  fuelUnit: FuelUnit;
  efficiency: number;
  energyPrice: number;
  insurancePct: number;
  registrationTaxYearly: number;
  servicingYearly: number;
  tyreSetCost: number;
  tyreIntervalKm: number;
  parkingTollsYearly: number;
  driverSalaryMonthly: number;
};

export type CarDetailedResult = {
  payment: number;
  interest: number;
  depreciation: number;
  energy: number;
  insurance: number;
  registration: number;
  servicing: number;
  tyres: number;
  parkingTolls: number;
  driver: number;
  runningTotal: number;
  total: number;
  perYear: number;
  perMonth: number;
  perKm: number;
  energyPer100Km: number;
  breakdown: CostItem[];
};

/** Full itemised car ownership cost supporting fuel units, EV kWh mode, tyres & driver salary. */
export function carCostDetailed(c: CarDetailedInputs): CarDetailedResult {
  const loan = Math.max(0, c.price - c.downPayment);
  const loanMonths = Math.round(c.loanYears * 12);
  const months = Math.max(1, Math.round(c.years * 12));
  const payment = emi(loan, c.loanRate, loanMonths);
  const paidMonths = Math.min(months, loanMonths);
  const loanPaid = payment * paidMonths + balanceAfter(loan, c.loanRate, loanMonths, paidMonths);
  const interest = loanPaid - loan;
  const depreciation = c.price - c.resaleValue;

  const totalKm = c.kmPerYear * c.years;
  const energyUnits = energyUnitsNeeded(totalKm, c.efficiency, c.fuelUnit);
  const energy = energyUnits * c.energyPrice;
  const energyPer100Km = energyUnitsNeeded(100, c.efficiency, c.fuelUnit);

  const insurance = ((c.price * c.insurancePct) / 100) * c.years;
  const registration = c.registrationTaxYearly * c.years;
  const servicing = c.servicingYearly * c.years;
  const tyres = c.tyreIntervalKm > 0 ? (totalKm / c.tyreIntervalKm) * c.tyreSetCost : 0;
  const parkingTolls = c.parkingTollsYearly * c.years;
  const driver = c.driverSalaryMonthly * 12 * c.years;

  const runningTotal = insurance + registration + servicing + tyres + parkingTolls + driver;
  const total = depreciation + interest + energy + runningTotal;
  const energyLabel = c.powertrain === "ev" ? "Electricity" : "Fuel";

  const breakdown: CostItem[] = [
    { name: "Depreciation", amount: depreciation },
    { name: "Loan interest", amount: interest },
    { name: energyLabel, amount: energy },
    { name: "Insurance", amount: insurance },
    { name: "Servicing & maintenance", amount: servicing },
    { name: "Tyres", amount: tyres },
    { name: "Token tax / registration", amount: registration },
    { name: "Parking & tolls", amount: parkingTolls },
    ...(driver > 0 ? [{ name: "Driver salary", amount: driver }] : []),
  ];

  return {
    payment,
    interest,
    depreciation,
    energy,
    insurance,
    registration,
    servicing,
    tyres,
    parkingTolls,
    driver,
    runningTotal,
    total,
    perYear: c.years > 0 ? total / c.years : NaN,
    perMonth: total / (c.years * 12),
    perKm: totalKm > 0 ? total / totalKm : NaN,
    energyPer100Km,
    breakdown,
  };
}

export type CarComparisonEntry = {
  id: string;
  label: string;
  inputs: CarDetailedInputs;
  result: CarDetailedResult;
  isLowestPerKm: boolean;
  isLowestTotal: boolean;
};

/** Side-by-side comparison of 1–3 cars. */
export function compareCars(
  cars: Array<{ id: string; label: string; inputs: CarDetailedInputs }>,
): CarComparisonEntry[] {
  const computed = cars.map((car) => ({
    ...car,
    result: carCostDetailed(car.inputs),
  }));
  const validKm = computed.map((c) => c.result.perKm).filter(Number.isFinite);
  const minPerKm = validKm.length ? Math.min(...validKm) : Infinity;
  const minTotal = computed.length ? Math.min(...computed.map((c) => c.result.total)) : Infinity;
  return computed.map((c) => ({
    ...c,
    isLowestPerKm: Number.isFinite(c.result.perKm) && Math.abs(c.result.perKm - minPerKm) < 1e-6,
    isLowestTotal: Math.abs(c.result.total - minTotal) < 1e-6,
  }));
}

/** Compares owning cost vs ride-hailing (Careem/Uber/inDrive) at `farePerKm`. */
export function rideHailComparison(owned: CarDetailedResult, kmPerYear: number, years: number, farePerKm: number) {
  const totalKm = kmPerYear * years;
  const rideHailTotal = totalKm * farePerKm;
  const rideHailMonthly = years > 0 ? rideHailTotal / (years * 12) : 0;
  const savingsByOwning = rideHailTotal - owned.total;
  return {
    rideHailTotal,
    rideHailMonthly,
    rideHailPerKm: farePerKm,
    savingsByOwning,
    cheaperOption: savingsByOwning >= 0 ? ("own" as const) : ("ride-hail" as const),
  };
}

/* ============================================================================
 * 3. TRIP COST
 * ========================================================================== */

export type CostItem = { name: string; amount: number };

export const sum = (items: CostItem[]) => items.reduce((s, x) => s + x.amount, 0);

export type TripInputs = {
  travellers: number;
  days: number;
  nights: number;
  distance: number;
  efficiency: number;
  fuelPrice: number;
  tolls: number;
  ticketsPerPerson: number;
  roomRate: number;
  rooms: number;
  foodPerPersonDay: number;
  activities: number;
  other: number;
};

export function tripCost(t: TripInputs) {
  const items: CostItem[] = [
    { name: "Fuel", amount: t.efficiency > 0 ? (t.distance / t.efficiency) * t.fuelPrice : 0 },
    { name: "Tolls & parking", amount: t.tolls },
    { name: "Tickets", amount: t.ticketsPerPerson * t.travellers },
    { name: "Accommodation", amount: t.roomRate * t.rooms * t.nights },
    { name: "Food", amount: t.foodPerPersonDay * t.travellers * t.days },
    { name: "Activities", amount: t.activities },
    { name: "Other", amount: t.other },
  ];
  const total = sum(items);
  return { items, total, perPerson: total / t.travellers, perDay: total / t.days };
}

export type TripLeg = {
  id: string;
  label: string;
  kind: "drive" | "transit";
  distanceKm: number;
  efficiency: number;
  fuelPrice: number;
  tolls: number;
  ticketsPerPerson: number;
  inForeignCurrency?: boolean;
};

export type TripCustomItem = {
  id: string;
  name: string;
  planned: number;
  actual: number;
  split: "shared" | "perPerson";
  inForeignCurrency?: boolean;
};

export type DetailedTripInputs = {
  travellers: number;
  days: number;
  nights: number;
  legs: TripLeg[];
  roomRate: number;
  rooms: number;
  roomActual?: number;
  roomInForeign?: boolean;
  foodPerPersonDay: number;
  foodActual?: number;
  foodInForeign?: boolean;
  activities: number;
  activitiesActual?: number;
  activitiesInForeign?: boolean;
  customItems: TripCustomItem[];
  /** 1 unit of foreign currency = fxRate units of home currency (1 when disabled). */
  fxRate: number;
};

export type DetailedTripLine = {
  name: string;
  split: "shared" | "perPerson";
  plannedHome: number;
  actualHome: number;
  plannedForeign: number;
  actualForeign: number;
};

export type DetailedTripResult = {
  lines: DetailedTripLine[];
  totalPlannedHome: number;
  totalActualHome: number;
  varianceHome: number;
  totalPlannedForeign: number;
  totalActualForeign: number;
  sharedPlannedHome: number;
  perPersonDirectHome: number;
  costPerPersonHome: number;
  costPerDayHome: number;
};

/** Detailed trip budget supporting multi-leg transit/drive, FX conversion, shared vs per-person split, and actuals. */
export function detailedTripCost(t: DetailedTripInputs): DetailedTripResult {
  const rate = t.fxRate > 0 ? t.fxRate : 1;
  const toHome = (amt: number, inForeign?: boolean) => (inForeign ? amt * rate : amt);
  const toForeign = (homeAmt: number) => homeAmt / rate;

  const lines: DetailedTripLine[] = [];

  for (const leg of t.legs) {
    if (leg.kind === "drive") {
      const fuel = leg.efficiency > 0 ? (leg.distanceKm / leg.efficiency) * leg.fuelPrice : 0;
      const plannedHome = toHome(fuel + leg.tolls, leg.inForeignCurrency);
      lines.push({
        name: `${leg.label || "Drive leg"} (fuel + tolls)`,
        split: "shared",
        plannedHome,
        actualHome: plannedHome,
        plannedForeign: toForeign(plannedHome),
        actualForeign: toForeign(plannedHome),
      });
    } else {
      const plannedHome = toHome(leg.ticketsPerPerson * t.travellers, leg.inForeignCurrency);
      lines.push({
        name: `${leg.label || "Transit leg"} (tickets)`,
        split: "perPerson",
        plannedHome,
        actualHome: plannedHome,
        plannedForeign: toForeign(plannedHome),
        actualForeign: toForeign(plannedHome),
      });
    }
  }

  const accPlanned = toHome(t.roomRate * t.rooms * t.nights, t.roomInForeign);
  const accActual = t.roomActual !== undefined ? toHome(t.roomActual, t.roomInForeign) : accPlanned;
  lines.push({
    name: "Accommodation",
    split: "shared",
    plannedHome: accPlanned,
    actualHome: accActual,
    plannedForeign: toForeign(accPlanned),
    actualForeign: toForeign(accActual),
  });

  const foodPlanned = toHome(t.foodPerPersonDay * t.travellers * t.days, t.foodInForeign);
  const foodActual = t.foodActual !== undefined ? toHome(t.foodActual, t.foodInForeign) : foodPlanned;
  lines.push({
    name: "Food & dining",
    split: "perPerson",
    plannedHome: foodPlanned,
    actualHome: foodActual,
    plannedForeign: toForeign(foodPlanned),
    actualForeign: toForeign(foodActual),
  });

  const actPlanned = toHome(t.activities, t.activitiesInForeign);
  const actActual = t.activitiesActual !== undefined ? toHome(t.activitiesActual, t.activitiesInForeign) : actPlanned;
  lines.push({
    name: "Activities & entry fees",
    split: "shared",
    plannedHome: actPlanned,
    actualHome: actActual,
    plannedForeign: toForeign(actPlanned),
    actualForeign: toForeign(actActual),
  });

  for (const item of t.customItems) {
    const mult = item.split === "perPerson" ? t.travellers : 1;
    const plannedHome = toHome(item.planned * mult, item.inForeignCurrency);
    const actualHome = toHome(item.actual * mult, item.inForeignCurrency);
    lines.push({
      name: item.name || "Custom item",
      split: item.split,
      plannedHome,
      actualHome,
      plannedForeign: toForeign(plannedHome),
      actualForeign: toForeign(actualHome),
    });
  }

  const totalPlannedHome = lines.reduce((s, l) => s + l.plannedHome, 0);
  const totalActualHome = lines.reduce((s, l) => s + l.actualHome, 0);
  const sharedPlannedHome = lines.filter((l) => l.split === "shared").reduce((s, l) => s + l.plannedHome, 0);
  const perPersonDirectHome = lines.filter((l) => l.split === "perPerson").reduce((s, l) => s + l.plannedHome, 0);
  const travellers = Math.max(1, t.travellers);
  const days = Math.max(1, t.days);

  return {
    lines,
    totalPlannedHome,
    totalActualHome,
    varianceHome: totalPlannedHome - totalActualHome,
    totalPlannedForeign: toForeign(totalPlannedHome),
    totalActualForeign: toForeign(totalActualHome),
    sharedPlannedHome,
    perPersonDirectHome,
    costPerPersonHome: totalPlannedHome / travellers,
    costPerDayHome: totalPlannedHome / days,
  };
}

/* ============================================================================
 * 4. WEDDING / EVENT BUDGET
 * ========================================================================== */

export type BudgetLine = { name: string; planned: number; actual: number };

export const DEFAULT_BUDGET: BudgetLine[] = [
  "Venue", "Catering", "Attire", "Photography & video", "Decor & flowers", "Music / entertainment",
  "Invitations", "Rings & jewellery", "Transport", "Gifts & favours", "Other",
].map((name) => ({ name, planned: 0, actual: 0 }));

export function budgetTotals(lines: BudgetLine[]) {
  const planned = lines.reduce((s, l) => s + l.planned, 0);
  const actual = lines.reduce((s, l) => s + l.actual, 0);
  return { planned, actual, difference: planned - actual };
}

/** Reads saved v1 budget lines; anything malformed gives null (use the defaults). */
export function parseBudget(text: string | null): BudgetLine[] | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (!Array.isArray(data)) return null;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return data
      .filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null)
      .map((x) => ({ name: String(x.name ?? ""), planned: num(x.planned), actual: num(x.actual) }));
  } catch {
    return null;
  }
}

export type WeddingEvent = {
  id: string;
  name: string;
  date: string;
  brideGuests: number;
  groomGuests: number;
  sharedGuests: number;
  perHeadRate: number;
};

export type EventBudgetLine = {
  id: string;
  eventId: string;
  name: string;
  planned: number;
  actual: number;
  advancePaid: number;
  vendor: string;
  dueDate: string;
  isRefund?: boolean;
  linkedToCatering?: boolean;
};

export type CategoryAllocation = {
  name: string;
  pct: number;
};

export type EventBudgetState = {
  version: 2;
  overallBudget: number;
  events: WeddingEvent[];
  lines: EventBudgetLine[];
  allocations: CategoryAllocation[];
};

export const DEFAULT_ALLOCATIONS: CategoryAllocation[] = [
  { name: "Catering", pct: 40 },
  { name: "Venue", pct: 18 },
  { name: "Attire & jewellery", pct: 15 },
  { name: "Decor & stage", pct: 8 },
  { name: "Photography & video", pct: 7 },
  { name: "Gifts & favours", pct: 6 },
  { name: "Transport & misc", pct: 6 },
];

export function eventGuestCount(e: WeddingEvent): number {
  return Math.max(0, e.brideGuests) + Math.max(0, e.groomGuests) + Math.max(0, e.sharedGuests);
}

export function cateringCostForEvent(e: WeddingEvent): number {
  return eventGuestCount(e) * Math.max(0, e.perHeadRate);
}

export function signedLineAmounts(l: EventBudgetLine): { planned: number; actual: number } {
  if (l.isRefund) {
    return {
      planned: -Math.abs(l.planned),
      actual: -Math.abs(l.actual),
    };
  }
  return { planned: l.planned, actual: l.actual };
}

export function lineEffectiveTotal(l: EventBudgetLine): number {
  const { planned, actual } = signedLineAmounts(l);
  if (l.isRefund || planned < 0 || actual < 0) return actual !== 0 ? actual : planned;
  return actual > 0 ? actual : planned;
}

export function lineBalanceDue(l: EventBudgetLine): number {
  const effective = lineEffectiveTotal(l);
  if (effective <= 0) return 0;
  return Math.max(0, effective - Math.max(0, l.advancePaid));
}

export function eventBudgetTotals(state: EventBudgetState) {
  let planned = 0;
  let actual = 0;
  let totalAdvance = 0;
  let totalBalanceDue = 0;

  const eventMap = new Map<string, { eventId: string; name: string; planned: number; actual: number; advancePaid: number; balanceDue: number }>();
  for (const ev of state.events) {
    eventMap.set(ev.id, { eventId: ev.id, name: ev.name, planned: 0, actual: 0, advancePaid: 0, balanceDue: 0 });
  }

  const catMap = new Map<string, { name: string; planned: number; actual: number }>();

  for (const l of state.lines) {
    const s = signedLineAmounts(l);
    const bal = lineBalanceDue(l);
    const adv = l.isRefund ? 0 : Math.max(0, l.advancePaid);

    planned += s.planned;
    actual += s.actual;
    totalAdvance += adv;
    totalBalanceDue += bal;

    const evEntry = eventMap.get(l.eventId);
    if (evEntry) {
      evEntry.planned += s.planned;
      evEntry.actual += s.actual;
      evEntry.advancePaid += adv;
      evEntry.balanceDue += bal;
    }

    const catKey = l.name.trim() || "Other";
    const cat = catMap.get(catKey) ?? { name: catKey, planned: 0, actual: 0 };
    cat.planned += s.planned;
    cat.actual += s.actual;
    catMap.set(catKey, cat);
  }

  return {
    planned,
    actual,
    difference: planned - actual,
    totalAdvance,
    totalBalanceDue,
    byEvent: Array.from(eventMap.values()),
    byCategory: Array.from(catMap.values()),
  };
}

/** Scales overall budget across allocation % rows (normalizing if total != 100 or keeping raw %). */
export function applyAllocationPercentages(
  overallBudget: number,
  allocations: CategoryAllocation[],
): Array<{ name: string; pct: number; amount: number }> {
  return allocations.map((a) => ({
    name: a.name,
    pct: a.pct,
    amount: Math.round((Math.max(0, overallBudget) * Math.max(0, a.pct)) / 100),
  }));
}

export type PaymentScheduleItem = {
  lineId: string;
  eventName: string;
  category: string;
  vendor: string;
  dueDate: string;
  effectiveTotal: number;
  advancePaid: number;
  balanceDue: number;
};

/** Returns vendor payments sorted chronologically by dueDate (items with balanceDue > 0 or dueDate). */
export function paymentSchedule(state: EventBudgetState): PaymentScheduleItem[] {
  const eventNames = new Map(state.events.map((e) => [e.id, e.name]));
  return state.lines
    .filter((l) => !l.isRefund && (lineBalanceDue(l) > 0 || l.dueDate.trim() !== ""))
    .map((l) => ({
      lineId: l.id,
      eventName: eventNames.get(l.eventId) ?? "Event",
      category: l.name,
      vendor: l.vendor.trim() || "Unassigned vendor",
      dueDate: l.dueDate.trim(),
      effectiveTotal: lineEffectiveTotal(l),
      advancePaid: Math.max(0, l.advancePaid),
      balanceDue: lineBalanceDue(l),
    }))
    .sort((a, b) => {
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return b.balanceDue - a.balanceDue;
    });
}

function escapeIcsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Builds a valid RFC 5545 .ics calendar string for all dated vendor payments. */
export function buildScheduleIcs(items: PaymentScheduleItem[], calendarName = "Event Payment Schedule"): string {
  const dated = items.filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.dueDate));
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Life Cost Planners//Wedding Budget//EN",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];
  for (const item of dated) {
    const dt = item.dueDate.replace(/-/g, "");
    const summary = `${item.eventName}: ${item.category} (${item.vendor})`;
    const desc = `Balance due: ${item.balanceDue} | Advance paid: ${item.advancePaid}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.lineId}@life-cost.netlify.app`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(desc)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

/** Migrates v1 flat BudgetLine[] storage into the v2 multi-event EventBudgetState. */
export function migrateV1Budget(v1: BudgetLine[], defaultBudget = 0): EventBudgetState {
  const eventId = "ev-main";
  return {
    version: 2,
    overallBudget: defaultBudget,
    events: [
      {
        id: eventId,
        name: "Main Event",
        date: "",
        brideGuests: 100,
        groomGuests: 100,
        sharedGuests: 50,
        perHeadRate: 0,
      },
    ],
    lines: v1.map((l, idx) => ({
      id: `line-${idx + 1}`,
      eventId,
      name: l.name,
      planned: l.planned,
      actual: l.actual,
      advancePaid: 0,
      vendor: "",
      dueDate: "",
      isRefund: l.planned < 0 || l.actual < 0,
    })),
    allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
  };
}

/** Parses v2 JSON or migrates v1 JSON; returns null when malformed. */
export function parseEventBudget(text: string | null): EventBudgetState | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (Array.isArray(data)) {
      const v1 = parseBudget(text);
      return v1 ? migrateV1Budget(v1) : null;
    }
    if (typeof data !== "object" || data === null) return null;
    const obj = data as Record<string, unknown>;
    if (obj.version !== 2 || !Array.isArray(obj.events) || !Array.isArray(obj.lines)) return null;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    const events: WeddingEvent[] = obj.events
      .filter((e): e is Record<string, unknown> => typeof e === "object" && e !== null)
      .map((e, i) => ({
        id: String(e.id ?? `ev-${i + 1}`),
        name: String(e.name ?? `Event ${i + 1}`),
        date: String(e.date ?? ""),
        brideGuests: Math.max(0, num(e.brideGuests)),
        groomGuests: Math.max(0, num(e.groomGuests)),
        sharedGuests: Math.max(0, num(e.sharedGuests)),
        perHeadRate: Math.max(0, num(e.perHeadRate)),
      }));
    if (!events.length) return null;
    const fallbackEventId = events[0].id;
    const lines: EventBudgetLine[] = obj.lines
      .filter((l): l is Record<string, unknown> => typeof l === "object" && l !== null)
      .map((l, i) => ({
        id: String(l.id ?? `line-${i + 1}`),
        eventId: String(l.eventId ?? fallbackEventId),
        name: String(l.name ?? ""),
        planned: num(l.planned),
        actual: num(l.actual),
        advancePaid: Math.max(0, num(l.advancePaid)),
        vendor: String(l.vendor ?? ""),
        dueDate: String(l.dueDate ?? ""),
        isRefund: Boolean(l.isRefund),
        linkedToCatering: Boolean(l.linkedToCatering),
      }));
    const allocations: CategoryAllocation[] = Array.isArray(obj.allocations)
      ? obj.allocations
          .filter((a): a is Record<string, unknown> => typeof a === "object" && a !== null)
          .map((a) => ({ name: String(a.name ?? ""), pct: Math.max(0, num(a.pct)) }))
      : DEFAULT_ALLOCATIONS.map((a) => ({ ...a }));

    return {
      version: 2,
      overallBudget: Math.max(0, num(obj.overallBudget)),
      events,
      lines,
      allocations,
    };
  } catch {
    return null;
  }
}

/* ============================================================================
 * 5. MOVING COST
 * ========================================================================== */

export type MovingInputs = {
  distance: number;
  truckPerDay: number;
  truckDays: number;
  efficiency: number;
  fuelPrice: number;
  movers: number;
  hours: number;
  moverRate: number;
  packing: number;
  storagePerMonth: number;
  storageMonths: number;
  insurance: number;
  cleaning: number;
  other: number;
};

export function movingCost(m: MovingInputs) {
  const items: CostItem[] = [
    { name: "Truck / van rental", amount: m.truckPerDay * m.truckDays },
    { name: "Fuel", amount: m.efficiency > 0 ? (m.distance / m.efficiency) * m.fuelPrice : 0 },
    { name: "Movers / labour", amount: m.movers * m.hours * m.moverRate },
    { name: "Packing supplies", amount: m.packing },
    { name: "Storage", amount: m.storagePerMonth * m.storageMonths },
    { name: "Insurance", amount: m.insurance },
    { name: "Cleaning", amount: m.cleaning },
    { name: "Other", amount: m.other },
  ];
  return { items, total: sum(items) };
}

export type MoveVolumeInputs = {
  bedrooms: number;
  livingRooms: number;
  kitchen: boolean;
  diningRoom: boolean;
  studyOrStore: number;
  sofas: number;
  beds: number;
  wardrobes: number;
  appliances: number;
};

export type SuggestedVehicle = {
  id: "pickup" | "shehzore" | "container20" | "container40";
  name: string;
  capacityCuFt: number;
  note: string;
};

export type MoveVolumeEstimate = {
  volumeCuFt: number;
  volumeM3: number;
  estimatedBoxes: number;
  vehicle: SuggestedVehicle;
};

/** Estimates move volume, box count, and suggested vehicle from rooms and bulky items. */
export function estimateMoveVolume(v: MoveVolumeInputs): MoveVolumeEstimate {
  const roomVolume =
    Math.max(0, v.bedrooms) * 80 +
    Math.max(0, v.livingRooms) * 90 +
    (v.kitchen ? 55 : 0) +
    (v.diningRoom ? 50 : 0) +
    Math.max(0, v.studyOrStore) * 45;

  const itemVolume =
    Math.max(0, v.sofas) * 40 +
    Math.max(0, v.beds) * 45 +
    Math.max(0, v.wardrobes) * 40 +
    Math.max(0, v.appliances) * 20;

  const volumeCuFt = Math.round(roomVolume + itemVolume);
  const volumeM3 = Math.round((volumeCuFt * 0.0283168) * 10) / 10;
  const estimatedBoxes = Math.max(
    0,
    Math.round(
      Math.max(0, v.bedrooms) * 12 +
        Math.max(0, v.livingRooms) * 10 +
        (v.kitchen ? 14 : 0) +
        (v.diningRoom ? 6 : 0) +
        Math.max(0, v.studyOrStore) * 10,
    ),
  );

  let vehicle: SuggestedVehicle;
  if (volumeCuFt <= 200) {
    vehicle = {
      id: "pickup",
      name: "Suzuki Pickup / Compact Van",
      capacityCuFt: 200,
      note: "Fits a studio or 1-room light shift with 10–18 boxes.",
    };
  } else if (volumeCuFt <= 620) {
    vehicle = {
      id: "shehzore",
      name: "Hyundai Shehzore / 14-ft Box Truck",
      capacityCuFt: 620,
      note: "Ideal for a 1–2 bedroom apartment or light 5-marla shift.",
    };
  } else if (volumeCuFt <= 1300) {
    vehicle = {
      id: "container20",
      name: "20-ft Container / Large Moving Truck",
      capacityCuFt: 1300,
      note: "Suited for a 3-bed / 5–10 marla family home.",
    };
  } else {
    vehicle = {
      id: "container40",
      name: "40-ft Container / Two-Truck Convoy",
      capacityCuFt: 2200,
      note: "Recommended for 4–5+ bedroom / 1-kanal houses.",
    };
  }

  return { volumeCuFt, volumeM3, estimatedBoxes, vehicle };
}

export type PackingPrices = {
  smallBox: number;
  mediumBox: number;
  largeBox: number;
  tapeRoll: number;
  bubbleWrapRoll: number;
};

export type PackingMaterialsResult = {
  smallBoxes: number;
  mediumBoxes: number;
  largeBoxes: number;
  tapeRolls: number;
  bubbleWrapRolls: number;
  items: CostItem[];
  totalCost: number;
};

/** Computes recommended packing quantities and material cost from estimated box count. */
export function calculatePackingMaterials(totalBoxes: number, prices: PackingPrices): PackingMaterialsResult {
  const n = Math.max(0, Math.round(totalBoxes));
  if (n === 0) {
    return {
      smallBoxes: 0,
      mediumBoxes: 0,
      largeBoxes: 0,
      tapeRolls: 0,
      bubbleWrapRolls: 0,
      items: [],
      totalCost: 0,
    };
  }
  const smallBoxes = Math.round(n * 0.35);
  const largeBoxes = Math.max(1, Math.round(n * 0.2));
  const mediumBoxes = Math.max(0, n - smallBoxes - largeBoxes);
  const tapeRolls = Math.max(1, Math.ceil(n / 10));
  const bubbleWrapRolls = Math.max(1, Math.ceil(n / 18));

  const items: CostItem[] = [
    { name: `Small boxes (${smallBoxes})`, amount: smallBoxes * prices.smallBox },
    { name: `Medium boxes (${mediumBoxes})`, amount: mediumBoxes * prices.mediumBox },
    { name: `Large boxes (${largeBoxes})`, amount: largeBoxes * prices.largeBox },
    { name: `Tape rolls (${tapeRolls})`, amount: tapeRolls * prices.tapeRoll },
    { name: `Bubble wrap rolls (${bubbleWrapRolls})`, amount: bubbleWrapRolls * prices.bubbleWrapRoll },
  ];

  return {
    smallBoxes,
    mediumBoxes,
    largeBoxes,
    tapeRolls,
    bubbleWrapRolls,
    items,
    totalCost: sum(items),
  };
}

export type MoverQuote = {
  id: string;
  name: string;
  baseFee: number;
  labourFee: number;
  packingFee: number;
  insuranceFee: number;
  extraFee: number;
};

export function compareMoverQuotes(quotes: MoverQuote[]) {
  const rows = quotes.map((q) => {
    const total = q.baseFee + q.labourFee + q.packingFee + q.insuranceFee + q.extraFee;
    return { ...q, total };
  });
  const min = rows.length ? Math.min(...rows.map((r) => r.total)) : 0;
  const max = rows.length ? Math.max(...rows.map((r) => r.total)) : 0;
  return {
    quotes: rows.map((r) => ({
      ...r,
      isCheapest: rows.length > 0 && Math.abs(r.total - min) < 1e-6,
      savingsVsHighest: max - r.total,
    })),
    cheapestTotal: min,
    spread: max - min,
  };
}

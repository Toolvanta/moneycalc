export type CurrencyCode = "PKR" | "USD" | "GBP" | "EUR" | "AED" | "SAR" | "INR";
export type GroupingMode = "lakh" | "intl";

export type CurrencyInfo = {
  code: CurrencyCode;
  symbol: string;
  label: string;
  defaultGrouping: GroupingMode;
};

export const CURRENCIES: readonly CurrencyInfo[] = [
  { code: "PKR", symbol: "Rs", label: "PKR (Rs)", defaultGrouping: "lakh" },
  { code: "USD", symbol: "$", label: "USD ($)", defaultGrouping: "intl" },
  { code: "GBP", symbol: "£", label: "GBP (£)", defaultGrouping: "intl" },
  { code: "EUR", symbol: "€", label: "EUR (€)", defaultGrouping: "intl" },
  { code: "AED", symbol: "AED", label: "AED", defaultGrouping: "intl" },
  { code: "SAR", symbol: "SAR", label: "SAR", defaultGrouping: "intl" },
  { code: "INR", symbol: "₹", label: "INR (₹)", defaultGrouping: "lakh" },
];

export type MoneyPrefs = {
  currency: CurrencyCode;
  grouping: GroupingMode;
};

export const DEFAULT_MONEY_PREFS: MoneyPrefs = {
  currency: "PKR",
  grouping: "lakh",
};

export const MONEY_STORAGE_KEY = "life-cost.money.v1";

export function currencyInfo(code: CurrencyCode): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function currencySymbol(code: CurrencyCode): string {
  return currencyInfo(code).symbol;
}

/** Formats a number with either South Asian lakh/crore grouping (12,34,567) or international (1,234,567). */
export function formatGrouped(n: number, grouping: GroupingMode, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  const locale = grouping === "lakh" ? "en-IN" : "en-US";
  return n.toLocaleString(locale, { maximumFractionDigits: digits });
}

/** Formats money using user's currency and grouping preference. */
export function formatMoney(
  n: number,
  prefs: MoneyPrefs = DEFAULT_MONEY_PREFS,
  digits = 0,
): string {
  if (!Number.isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const sym = currencySymbol(prefs.currency);
  const space = sym.length > 1 ? " " : "";
  return `${sign}${sym}${space}${formatGrouped(abs, prefs.grouping, digits)}`;
}

/** Short human-readable scale words for large numbers ("1.50 crore", "15.00 lakh", "1.50 million"). */
export function amountInWords(n: number, grouping: GroupingMode = "lakh"): string {
  if (!Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  const sign = n < 0 ? "minus " : "";
  if (grouping === "lakh") {
    if (abs >= 1e7) return `${sign}${(abs / 1e7).toFixed(2)} crore`;
    if (abs >= 1e5) return `${sign}${(abs / 1e5).toFixed(2)} lakh`;
    if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)} thousand`;
    return `${sign}${Math.round(abs)}`;
  }
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)} billion`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)} million`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)} thousand`;
  return `${sign}${Math.round(abs)}`;
}

/** Rounds a raw number cleanly for CSV export (never formatted with commas or currency symbols). */
export function rawCsvNum(n: number, digits = 2): number {
  if (!Number.isFinite(n)) return 0;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** Approximate FX multiplier relative to PKR so defaults scale naturally with currency picker. */
export type CurrencyDefaults = {
  rentBuy: {
    homePrice: number;
    downPct: number;
    loanRate: number;
    loanYears: number;
    years: number;
    buyCostPct: number;
    sellCostPct: number;
    ownCostPct: number;
    appreciation: number;
    rent: number;
    rentIncrease: number;
    investReturn: number;
    rentDepositMonths: number;
  };
  car: {
    price: number;
    downPayment: number;
    loanRate: number;
    loanYears: number;
    years: number;
    resaleValue: number;
    kmPerYear: number;
    efficiency: number;
    fuelPrice: number;
    electricityPrice: number;
    insurancePct: number;
    registrationTaxYearly: number;
    servicingYearly: number;
    tyreSetCost: number;
    tyreIntervalKm: number;
    parkingTollsYearly: number;
    driverSalaryMonthly: number;
    rideHailPerKm: number;
  };
  trip: {
    fuelPrice: number;
    tolls: number;
    ticketsPerPerson: number;
    roomRate: number;
    foodPerPersonDay: number;
    activities: number;
    other: number;
  };
  moving: {
    truckPerDay: number;
    fuelPrice: number;
    moverRate: number;
    packing: number;
    storagePerMonth: number;
    insurance: number;
    cleaning: number;
    other: number;
    boxSmallPrice: number;
    boxMediumPrice: number;
    boxLargePrice: number;
    tapeRollPrice: number;
    bubbleWrapPrice: number;
  };
  wedding: {
    overallBudget: number;
    defaultPerHead: number;
  };
};

const SCALE_FROM_USD: Record<CurrencyCode, number> = {
  PKR: 280,
  INR: 84,
  USD: 1,
  GBP: 0.79,
  EUR: 0.92,
  AED: 3.67,
  SAR: 3.75,
};

function roundNice(val: number): number {
  if (val >= 1_000_000) return Math.round(val / 100_000) * 100_000;
  if (val >= 100_000) return Math.round(val / 10_000) * 10_000;
  if (val >= 10_000) return Math.round(val / 1_000) * 1_000;
  if (val >= 1_000) return Math.round(val / 100) * 100;
  if (val >= 100) return Math.round(val / 10) * 10;
  if (val >= 10) return Math.round(val);
  return Math.round(val * 100) / 100;
}

export function defaultsForCurrency(code: CurrencyCode): CurrencyDefaults {
  if (code === "PKR") {
    return {
      rentBuy: {
        homePrice: 25_000_000,
        downPct: 25,
        loanRate: 16,
        loanYears: 20,
        years: 10,
        buyCostPct: 5,
        sellCostPct: 3,
        ownCostPct: 1,
        appreciation: 8,
        rent: 90_000,
        rentIncrease: 8,
        investReturn: 12,
        rentDepositMonths: 2,
      },
      car: {
        price: 4_500_000,
        downPayment: 1_350_000,
        loanRate: 16,
        loanYears: 5,
        years: 5,
        resaleValue: 2_900_000,
        kmPerYear: 15_000,
        efficiency: 14,
        fuelPrice: 260,
        electricityPrice: 55,
        insurancePct: 2.2,
        registrationTaxYearly: 15_000,
        servicingYearly: 45_000,
        tyreSetCost: 85_000,
        tyreIntervalKm: 50_000,
        parkingTollsYearly: 30_000,
        driverSalaryMonthly: 0,
        rideHailPerKm: 85,
      },
      trip: {
        fuelPrice: 260,
        tolls: 4_500,
        ticketsPerPerson: 0,
        roomRate: 12_000,
        foodPerPersonDay: 3_500,
        activities: 15_000,
        other: 8_000,
      },
      moving: {
        truckPerDay: 18_000,
        fuelPrice: 260,
        moverRate: 1_000,
        packing: 15_000,
        storagePerMonth: 0,
        insurance: 0,
        cleaning: 8_000,
        other: 5_000,
        boxSmallPrice: 250,
        boxMediumPrice: 380,
        boxLargePrice: 520,
        tapeRollPrice: 250,
        bubbleWrapPrice: 1_800,
      },
      wedding: {
        overallBudget: 3_500_000,
        defaultPerHead: 3_200,
      },
    };
  }

  const s = SCALE_FROM_USD[code];
  const isSouthAsia = code === "INR";
  return {
    rentBuy: {
      homePrice: roundNice(350_000 * s),
      downPct: 20,
      loanRate: isSouthAsia ? 9 : 6.5,
      loanYears: 25,
      years: 10,
      buyCostPct: 3,
      sellCostPct: 5,
      ownCostPct: 1.5,
      appreciation: isSouthAsia ? 6 : 3.5,
      rent: roundNice(1_600 * s),
      rentIncrease: 3,
      investReturn: isSouthAsia ? 9 : 6.5,
      rentDepositMonths: isSouthAsia ? 3 : 1,
    },
    car: {
      price: roundNice(28_000 * s),
      downPayment: roundNice(5_600 * s),
      loanRate: isSouthAsia ? 9.5 : 7,
      loanYears: 5,
      years: 5,
      resaleValue: roundNice(14_000 * s),
      kmPerYear: 15_000,
      efficiency: 14,
      fuelPrice: code === "USD" ? 1.05 : roundNice(1.45 * s),
      electricityPrice: code === "USD" ? 0.16 : roundNice(0.2 * s),
      insurancePct: 3,
      registrationTaxYearly: roundNice(350 * s),
      servicingYearly: roundNice(600 * s),
      tyreSetCost: roundNice(650 * s),
      tyreIntervalKm: 55_000,
      parkingTollsYearly: roundNice(400 * s),
      driverSalaryMonthly: 0,
      rideHailPerKm: roundNice(1.3 * s),
    },
    trip: {
      fuelPrice: code === "USD" ? 1.05 : roundNice(1.45 * s),
      tolls: roundNice(40 * s),
      ticketsPerPerson: 0,
      roomRate: roundNice(120 * s),
      foodPerPersonDay: roundNice(45 * s),
      activities: roundNice(180 * s),
      other: roundNice(60 * s),
    },
    moving: {
      truckPerDay: roundNice(130 * s),
      fuelPrice: code === "USD" ? 1.05 : roundNice(1.45 * s),
      moverRate: roundNice(35 * s),
      packing: roundNice(180 * s),
      storagePerMonth: 0,
      insurance: 0,
      cleaning: roundNice(120 * s),
      other: roundNice(60 * s),
      boxSmallPrice: roundNice(2 * s),
      boxMediumPrice: roundNice(3 * s),
      boxLargePrice: roundNice(4.5 * s),
      tapeRollPrice: roundNice(3 * s),
      bubbleWrapPrice: roundNice(18 * s),
    },
    wedding: {
      overallBudget: roundNice(25_000 * s),
      defaultPerHead: roundNice(65 * s),
    },
  };
}

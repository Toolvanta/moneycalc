export type CpiCountry = "PK" | "US";

export type CpiSeriesMeta = {
  code: CpiCountry;
  name: string;
  currencySymbol: string;
  baseLabel: string;
  source: string;
  sourceUrl: string;
  license: string;
  asOf: string;
  minYear: number;
  maxYear: number;
  values: Readonly<Record<number, number>>;
};

/**
 * Bundled historical annual Consumer Price Index (CPI) series.
 * - Pakistan (PK): Derived continuously from World Bank `FP.CPI.TOTL` (2010 = 100) and
 *   `FP.CPI.TOTL.ZG` (annual CPI inflation %, IMF IFS / PBS), CC BY 4.0.
 * - United States (US): BLS CPI-U All Urban Consumers (1982-84 = 100, annual average), public domain.
 */
export const CPI_DATASETS: Record<CpiCountry, CpiSeriesMeta> = {
  PK: {
    code: "PK",
    name: "Pakistan (PKR)",
    currencySymbol: "Rs",
    baseLabel: "2010 = 100",
    source: "World Bank WDI (FP.CPI.TOTL / FP.CPI.TOTL.ZG)",
    sourceUrl: "https://data.worldbank.org/indicator/FP.CPI.TOTL?locations=PK",
    license: "CC BY 4.0",
    asOf: "2024",
    minYear: 1990,
    maxYear: 2024,
    values: {
      1990: 18.02,
      1991: 20.14,
      1992: 22.06,
      1993: 24.26,
      1994: 27.26,
      1995: 30.62,
      1996: 33.80,
      1997: 37.65,
      1998: 39.98,
      1999: 41.62,
      2000: 43.45,
      2001: 44.80,
      2002: 46.28,
      2003: 47.62,
      2004: 51.14,
      2005: 55.77,
      2006: 60.19,
      2007: 64.77,
      2008: 77.91,
      2009: 88.54,
      2010: 100.00,
      2011: 111.92,
      2012: 122.75,
      2013: 132.19,
      2014: 141.69,
      2015: 145.27,
      2016: 150.75,
      2017: 156.91,
      2018: 164.88,
      2019: 182.33,
      2020: 200.08,
      2021: 219.07,
      2022: 262.61,
      2023: 343.40,
      2024: 386.80,
    },
  },
  US: {
    code: "US",
    name: "United States (USD)",
    currencySymbol: "$",
    baseLabel: "1982-84 = 100",
    source: "U.S. Bureau of Labor Statistics (CPI-U Annual Average)",
    sourceUrl: "https://www.bls.gov/cpi/",
    license: "Public Domain",
    asOf: "2025",
    minYear: 1990,
    maxYear: 2025,
    values: {
      1990: 130.7,
      1991: 136.2,
      1992: 140.3,
      1993: 144.5,
      1994: 148.2,
      1995: 152.4,
      1996: 156.9,
      1997: 160.5,
      1998: 163.0,
      1999: 166.6,
      2000: 172.2,
      2001: 177.1,
      2002: 179.9,
      2003: 184.0,
      2004: 188.9,
      2005: 195.3,
      2006: 201.6,
      2007: 207.342,
      2008: 215.303,
      2009: 214.537,
      2010: 218.056,
      2011: 224.939,
      2012: 229.594,
      2013: 232.957,
      2014: 236.736,
      2015: 237.017,
      2016: 240.007,
      2017: 245.120,
      2018: 251.107,
      2019: 255.657,
      2020: 258.811,
      2021: 270.970,
      2022: 292.655,
      2023: 304.702,
      2024: 313.689,
      2025: 321.943,
    },
  },
};

export function cpiAvailableRange(country: CpiCountry): { minYear: number; maxYear: number } {
  const ds = CPI_DATASETS[country];
  return { minYear: ds.minYear, maxYear: ds.maxYear };
}

export type CpiYearPoint = {
  year: number;
  index: number;
  yoyPct: number | null;
  equivalentValue: number;
};

export type CpiConversionResult =
  | {
      ok: true;
      country: CpiCountry;
      amount: number;
      fromYear: number;
      toYear: number;
      fromIndex: number;
      toIndex: number;
      convertedAmount: number;
      multiplier: number;
      cumulativePct: number;
      impliedAnnualPct: number;
      buyingPowerChangePct: number;
      series: CpiYearPoint[];
      meta: CpiSeriesMeta;
    }
  | {
      ok: false;
      error: string;
      minYear: number;
      maxYear: number;
    };

/**
 * Converts an amount of money from `fromYear` into equivalent purchasing power in `toYear`
 * using the bundled CPI series. Supports forward and backward comparisons.
 */
export function cpiConvert(
  country: CpiCountry,
  amount: number,
  fromYear: number,
  toYear: number,
): CpiConversionResult {
  const meta = CPI_DATASETS[country];
  if (!Number.isFinite(amount) || amount < 0) {
    return {
      ok: false,
      error: "Enter a non-negative amount.",
      minYear: meta.minYear,
      maxYear: meta.maxYear,
    };
  }
  const y1 = Math.round(fromYear);
  const y2 = Math.round(toYear);
  const fromIndex = meta.values[y1];
  const toIndex = meta.values[y2];

  if (fromIndex === undefined || toIndex === undefined) {
    return {
      ok: false,
      error: `Years must be within available ${meta.name} CPI data (${meta.minYear} to ${meta.maxYear}).`,
      minYear: meta.minYear,
      maxYear: meta.maxYear,
    };
  }

  const multiplier = toIndex / fromIndex;
  const convertedAmount = amount * multiplier;
  const cumulativePct = (multiplier - 1) * 100;
  const span = y2 - y1;
  const impliedAnnualPct =
    span === 0 ? 0 : ((toIndex / fromIndex) ** (1 / span) - 1) * 100;
  const buyingPowerChangePct = (1 / multiplier - 1) * 100;

  const startY = Math.min(y1, y2);
  const endY = Math.max(y1, y2);
  const series: CpiYearPoint[] = [];
  for (let y = startY; y <= endY; y++) {
    const idx = meta.values[y];
    const prev = meta.values[y - 1];
    if (idx === undefined) continue;
    series.push({
      year: y,
      index: idx,
      yoyPct: prev !== undefined ? ((idx / prev) - 1) * 100 : null,
      equivalentValue: amount * (idx / fromIndex),
    });
  }

  return {
    ok: true,
    country,
    amount,
    fromYear: y1,
    toYear: y2,
    fromIndex,
    toIndex,
    convertedAmount,
    multiplier,
    cumulativePct,
    impliedAnnualPct,
    buyingPowerChangePct,
    series,
    meta,
  };
}

/**
 * When the bundled CPI values were last compared with their sources. Annual series only: no dated,
 * licensed monthly Pakistan Bureau of Statistics series is bundled, so the tool stays annual.
 */
export const CPI_DATA_STATUS = {
  lastChecked: "2026-12-10",
  pkSource: "World Bank World Development Indicators, FP.CPI.TOTL (2010 = 100), CC BY 4.0",
  usSource: "U.S. Bureau of Labor Statistics, CPI-U annual average (1982-84 = 100), public domain",
  nextUpdate: "Expected with the next annual World Bank WDI update, when the latest year is added",
} as const;

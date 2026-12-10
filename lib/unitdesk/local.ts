// South Asian (Pakistan/India) units. Each list gives the size of one unit in a base unit.

export type LinearUnit = { id: string; name: string; factor: number };

// ---- Land area (base: square feet) ----
// A marla is not the same everywhere: 225 sq ft is common in Lahore/LDA and many housing societies today,
// while the traditional revenue (Punjab) marla is 272.25 sq ft. The user picks; we default to 225.
export const MARLA_OPTIONS = [225, 272.25] as const;
export const SQFT_M2 = 0.09290304; // exact (0.3048²)
export const ACRE_SQFT = 43560; // international acre
export const MURABBA_ACRES = 25; // Punjab revenue square (murabba) = 25 acres (killas)

export function landUnits(marlaSqft: number): LinearUnit[] {
  return [
    { id: "marla", name: "Marla", factor: marlaSqft },
    { id: "kanal", name: "Kanal (20 marla)", factor: 20 * marlaSqft },
    { id: "sqft", name: "Square foot", factor: 1 },
    { id: "sqyd", name: "Square yard (gaz)", factor: 9 },
    { id: "sqm", name: "Square metre", factor: 1 / SQFT_M2 },
    { id: "acre", name: "Acre / killa", factor: ACRE_SQFT },
    { id: "murabba", name: "Murabba / square (25 acres)", factor: MURABBA_ACRES * ACRE_SQFT },
    { id: "ha", name: "Hectare", factor: 10000 / SQFT_M2 },
  ];
}

// ---- Gold (base: grams) ----
export const TOLA_G = 11.6638038; // 180 grains, as fixed in British India
export const goldUnits: LinearUnit[] = [
  { id: "tola", name: "Tola", factor: TOLA_G },
  { id: "masha", name: "Masha (1/12 tola)", factor: TOLA_G / 12 },
  { id: "ratti", name: "Ratti (1/8 masha)", factor: TOLA_G / 96 },
  { id: "g", name: "Gram", factor: 1 },
  { id: "kg", name: "Kilogram", factor: 1000 },
  { id: "ozt", name: "Troy ounce", factor: 31.1034768 },
];

/** Splits grams into whole tola, masha and ratti (ratti rounded to 2 decimals). */
export function tolaMashaRatti(grams: number) {
  let ratti = Math.round((grams / (TOLA_G / 96)) * 100) / 100;
  const tola = Math.floor(ratti / 96);
  ratti -= tola * 96;
  const masha = Math.floor(ratti / 8);
  ratti = Math.round((ratti - masha * 8) * 100) / 100;
  return { tola, masha, ratti };
}

/** Value of a gold weight from a rate per tola or per 10 grams. */
export function goldValue(grams: number, rate: number, per: "tola" | "10g"): number {
  return (grams / (per === "tola" ? TOLA_G : 10)) * rate;
}

// ---- Maund & seer (base: kilograms) ----
// Standard Indian/Pakistani maund (1833 British India): 37.3242 kg, 40 seer; 1 seer = 16 chhatank.
// Many Pakistani markets now trade in a rounded "40 kg maund"; the tool offers both.
export const STANDARD_MAUND_KG = 37.3242;
export const MARKET_MAUND_KG = 40;

export function maundUnits(maundKg: number): LinearUnit[] {
  return [
    { id: "maund", name: "Maund (mann)", factor: maundKg },
    { id: "seer", name: "Seer (1/40 maund)", factor: maundKg / 40 },
    { id: "chhatank", name: "Chhatank (1/16 seer)", factor: maundKg / 640 },
    { id: "kg", name: "Kilogram", factor: 1 },
    { id: "t", name: "Tonne", factor: 1000 },
    { id: "lb", name: "Pound", factor: 0.45359237 },
  ];
}

// ---- Gaz & hath (base: metres) ----
export const lengthUnits: LinearUnit[] = [
  { id: "gaz", name: "Gaz (yard, 3 ft)", factor: 0.9144 },
  { id: "hath", name: "Hath (cubit, 18 in)", factor: 0.4572 },
  { id: "ft", name: "Foot", factor: 0.3048 },
  { id: "in", name: "Inch", factor: 0.0254 },
  { id: "m", name: "Metre", factor: 1 },
  { id: "cm", name: "Centimetre", factor: 0.01 },
];

/** Converts between two units of one list. */
export function convertUnits(units: LinearUnit[], value: number, from: string, to: string): number {
  const f = units.find((u) => u.id === from)?.factor ?? NaN;
  const t = units.find((u) => u.id === to)?.factor ?? NaN;
  return (value * f) / t;
}

/** Up to 6 decimals, scientific for very large or tiny values. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a !== 0 && (a < 1e-6 || a >= 1e15)) return n.toPrecision(6);
  return n.toLocaleString("en-US", { maximumFractionDigits: a < 1 ? 8 : 6 });
}

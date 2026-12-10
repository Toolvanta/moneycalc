// Number helpers shared by every Money Planner tool. Pure functions, no DOM.

const EXTENDED_DIGITS: Record<string, string> = {};
// Arabic-Indic (U+0660..U+0669) and Extended Arabic-Indic / Urdu (U+06F0..U+06F9) digits.
for (let i = 0; i < 10; i++) {
  EXTENDED_DIGITS[String.fromCharCode(0x0660 + i)] = String(i);
  EXTENDED_DIGITS[String.fromCharCode(0x06f0 + i)] = String(i);
  // Devanagari digits (U+0966..U+096F) for Hindi input.
  EXTENDED_DIGITS[String.fromCharCode(0x0966 + i)] = String(i);
}

/** Turns Urdu, Arabic-Indic and Devanagari digits into 0-9 and the Arabic decimal and group marks into "." and ",". */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩۰-۹०-९]/g, (d) => EXTENDED_DIGITS[d] ?? d)
    .replace(/٫/g, ".")
    .replace(/[٬،]/g, ",");
}

/**
 * Reads a typed amount: any digit set, any grouping ("1,25,000", "125,000", "1 25 000"), optional "Rs" or "PKR".
 * Returns NaN for empty or unreadable text.
 */
export function parseAmount(input: string): number {
  const s = normalizeDigits(String(input ?? ""))
    .trim()
    .replace(/^(rs\.?|pkr|inr)\s*/i, "")
    .replace(/[\s,'  _]/g, "");
  if (s === "" || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return Number(s);
}

/** Rounds to whole paisa (2 decimals) without float noise: 0.1 + 0.2 -> 0.3. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** "1,25,000" style grouping (lakh and crore) for PKR amounts. */
export function formatLakh(n: number, digits = 0): string {
  if (!Number.isFinite(n)) return "-";
  return n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** "Rs 1,25,000" with lakh grouping. Negative values keep the minus in front of Rs. */
export function formatRs(n: number, digits = 0): string {
  if (!Number.isFinite(n)) return "-";
  return `${n < 0 ? "-" : ""}Rs ${formatLakh(Math.abs(n), digits)}`;
}

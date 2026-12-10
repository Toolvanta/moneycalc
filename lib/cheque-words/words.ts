// Amount in words for cheques: English (lakh and crore, or million and billion) and Urdu.
// Pure functions, no DOM. Whole rupees go up to 99,99,99,99,999 (99,999,999,999), plus paisa.

import { normalizeDigits } from "../common/numbers.ts";

export const MAX_AMOUNT = 99_999_999_999.99;

export type WordStyle = "lakh" | "international";
export type WordCase = "title" | "upper";
export type PaisaMode = "words" | "fraction" | "ignore";
export type CurrencyWord = "Rupees" | "PKR" | "none";

export type ChequeOptions = {
  style: WordStyle;
  case: WordCase;
  only: boolean;
  paisa: PaisaMode;
  currency: CurrencyWord;
};

export const DEFAULT_OPTIONS: ChequeOptions = { style: "lakh", case: "title", only: true, paisa: "words", currency: "Rupees" };

export type ParsedAmount =
  | { ok: true; rupees: number; paisa: number; value: number }
  | { ok: false; error: string };

/**
 * Reads a typed amount. Accepts any comma or space grouping, "Rs" or "PKR" in front, and Urdu or
 * Arabic-Indic digits. Refuses negatives, more than 2 decimals and anything above the maximum.
 * Works on the digit string so paisa never suffer float rounding.
 */
export function parseChequeAmount(input: string): ParsedAmount {
  const s = normalizeDigits(String(input ?? ""))
    .trim()
    .replace(/^(rs\.?|pkr)\s*/i, "")
    .replace(/[\s,'  _]/g, "");
  if (s === "") return { ok: false, error: "Type an amount." };
  if (s.startsWith("-")) return { ok: false, error: "A cheque amount cannot be negative." };
  const m = /^\+?(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (m[1] === "" && (m[2] ?? "") === "")) return { ok: false, error: "Use digits only, for example 1,25,000 or 1250.50." };
  const frac = m[2] ?? "";
  if (frac.length > 2) return { ok: false, error: "Paisa can have at most 2 decimal places." };
  const whole = (m[1] || "0").replace(/^0+(?=\d)/, "");
  if (whole.length > 11) return { ok: false, error: "The largest amount is 99,99,99,99,999.99." };
  const rupees = Number(whole);
  const paisa = frac === "" ? 0 : Number(frac.padEnd(2, "0"));
  if (rupees > 99_999_999_999) return { ok: false, error: "The largest amount is 99,99,99,99,999.99." };
  return { ok: true, rupees, paisa, value: rupees + paisa / 100 };
}

const ONES = [
  "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

/** 0..99 in English: "Twenty-Five". */
function below100(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]}-${ONES[o]}` : TENS[t];
}

/** 1..999 in English, no "and": "One Hundred Twenty-Five". */
function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} Hundred`);
  if (r) parts.push(below100(r));
  return parts.join(" ");
}

/** South Asian grouping: crore (10^7), lakh (10^5), thousand, hundred. Crore count can itself exceed 99. */
function lakhWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  let rest = n % 10_000_000;
  if (crore) parts.push(`${lakhWords(crore)} Crore`);
  const lakh = Math.floor(rest / 100_000);
  rest %= 100_000;
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  const thousand = Math.floor(rest / 1000);
  rest %= 1000;
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

/** International grouping: billion, million, thousand. */
function internationalWords(n: number): string {
  if (n === 0) return "Zero";
  const scales: [number, string][] = [
    [1_000_000_000, "Billion"],
    [1_000_000, "Million"],
    [1000, "Thousand"],
  ];
  const parts: string[] = [];
  let rest = n;
  for (const [size, name] of scales) {
    const q = Math.floor(rest / size);
    rest %= size;
    if (q) parts.push(`${below1000(q)} ${name}`);
  }
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

/** Whole number to English words in the chosen grouping. */
export function integerToWords(n: number, style: WordStyle = "lakh"): string {
  if (!Number.isInteger(n) || n < 0) throw new RangeError("Expected a whole number of 0 or more");
  return style === "lakh" ? lakhWords(n) : internationalWords(n);
}

/** Full cheque wording, e.g. "Rupees One Lakh Twenty-Five Thousand Only". */
export function chequeWords(rupees: number, paisa: number, opts: ChequeOptions = DEFAULT_OPTIONS): string {
  const rupeeWords = integerToWords(rupees, opts.style);
  const prefix = opts.currency === "none" ? "" : `${opts.currency} `;
  let text: string;
  if (paisa > 0 && opts.paisa === "words") {
    const p = `${below100(paisa)} Paisa`;
    text = rupees === 0 ? p : `${prefix}${rupeeWords} and ${p}`;
  } else if (paisa > 0 && opts.paisa === "fraction") {
    text = `${prefix}${rupeeWords} and ${String(paisa).padStart(2, "0")}/100`;
  } else {
    text = `${prefix}${rupeeWords}`;
  }
  if (opts.only) text += " Only";
  return opts.case === "upper" ? text.toUpperCase() : text;
}

// ---------------------------------------------------------------------------------------------
// Urdu
// TO BE REVIEWED BY A NATIVE URDU WRITER BEFORE LAUNCH. Urdu numbers 0 to 99 are irregular, so each
// one is listed. The spellings follow common Pakistani usage but have not yet been checked by a
// native writer, as the README requires.
// ---------------------------------------------------------------------------------------------

export const URDU_WORDS_REVIEWED = false;

export const URDU_0_99: readonly string[] = [
  "صفر", "ایک", "دو", "تین", "چار", "پانچ", "چھ", "سات", "آٹھ", "نو",
  "دس", "گیارہ", "بارہ", "تیرہ", "چودہ", "پندرہ", "سولہ", "سترہ", "اٹھارہ", "انیس",
  "بیس", "اکیس", "بائیس", "تئیس", "چوبیس", "پچیس", "چھبیس", "ستائیس", "اٹھائیس", "انتیس",
  "تیس", "اکتیس", "بتیس", "تینتیس", "چونتیس", "پینتیس", "چھتیس", "سینتیس", "اڑتیس", "انتالیس",
  "چالیس", "اکتالیس", "بیالیس", "تینتالیس", "چوالیس", "پینتالیس", "چھیالیس", "سینتالیس", "اڑتالیس", "انچاس",
  "پچاس", "اکیاون", "باون", "ترپن", "چون", "پچپن", "چھپن", "ستاون", "اٹھاون", "انسٹھ",
  "ساٹھ", "اکسٹھ", "باسٹھ", "تریسٹھ", "چونسٹھ", "پینسٹھ", "چھیاسٹھ", "سڑسٹھ", "اڑسٹھ", "انہتر",
  "ستر", "اکہتر", "بہتر", "تہتر", "چوہتر", "پچھتر", "چھہتر", "ستتر", "اٹھہتر", "اناسی",
  "اسی", "اکیاسی", "بیاسی", "تراسی", "چوراسی", "پچاسی", "چھیاسی", "ستاسی", "اٹھاسی", "نواسی",
  "نوے", "اکانوے", "بانوے", "ترانوے", "چورانوے", "پچانوے", "چھیانوے", "ستانوے", "اٹھانوے", "ننانوے",
];

const URDU_SCALES: [number, string][] = [
  [100_000_000_000, "کھرب"],
  [1_000_000_000, "ارب"],
  [10_000_000, "کروڑ"],
  [100_000, "لاکھ"],
  [1000, "ہزار"],
  [100, "سو"],
];

/** Whole number to Urdu words: 125000 -> "ایک لاکھ پچیس ہزار". */
export function integerToUrdu(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new RangeError("Expected a whole number of 0 or more");
  if (n === 0) return URDU_0_99[0];
  const parts: string[] = [];
  let rest = n;
  for (const [size, name] of URDU_SCALES) {
    const q = Math.floor(rest / size);
    rest %= size;
    if (q) parts.push(`${q < 100 ? URDU_0_99[q] : integerToUrdu(q)} ${name}`);
  }
  if (rest) parts.push(URDU_0_99[rest]);
  return parts.join(" ");
}

/** Urdu cheque wording: "ایک لاکھ پچیس ہزار روپے صرف". Paisa are written in words or left out. */
export function chequeWordsUrdu(rupees: number, paisa: number, opts: { only: boolean; paisa: PaisaMode }): string {
  const parts: string[] = [];
  const showPaisa = paisa > 0 && opts.paisa !== "ignore";
  if (rupees > 0 || !showPaisa) parts.push(`${integerToUrdu(rupees)} روپے`);
  if (showPaisa) {
    if (rupees > 0) parts.push("اور");
    parts.push(`${URDU_0_99[paisa]} پیسے`);
  }
  if (opts.only) parts.push("صرف");
  return parts.join(" ");
}

/** "1,25,000.50" with lakh grouping. */
export function lakhNumeric(rupees: number, paisa: number): string {
  const whole = rupees.toLocaleString("en-IN");
  return paisa > 0 ? `${whole}.${String(paisa).padStart(2, "0")}` : whole;
}

/** DD-MM-YYYY for the cheque date box. */
export function chequeDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

export type BatchRow = { input: string; numeric: string; words: string; urdu: string; error: string };

/** One line per amount; blank lines are skipped. */
export function batchConvert(text: string, opts: ChequeOptions): BatchRow[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const p = parseChequeAmount(line);
      if (!p.ok) return { input: line, numeric: "", words: "", urdu: "", error: p.error };
      return {
        input: line,
        numeric: lakhNumeric(p.rupees, p.paisa),
        words: chequeWords(p.rupees, p.paisa, opts),
        urdu: chequeWordsUrdu(p.rupees, p.paisa, opts),
        error: "",
      };
    });
}

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  batchConvert,
  chequeDate,
  chequeWords,
  chequeWordsUrdu,
  DEFAULT_OPTIONS,
  integerToUrdu,
  integerToWords,
  lakhNumeric,
  parseChequeAmount,
  URDU_0_99,
} from "./words.ts";

const words = (input: string, opts = DEFAULT_OPTIONS) => {
  const p = parseChequeAmount(input);
  assert.ok(p.ok, `could not parse ${input}`);
  return chequeWords(p.rupees, p.paisa, opts);
};

test("1,25,000 reads the Pakistani way", () => {
  assert.equal(words("1,25,000"), "Rupees One Lakh Twenty-Five Thousand Only");
});

test("README presets 1,250, 15,000 and 10,00,000", () => {
  assert.equal(words("1,250"), "Rupees One Thousand Two Hundred Fifty Only");
  assert.equal(words("15,000"), "Rupees Fifteen Thousand Only");
  assert.equal(words("10,00,000"), "Rupees Ten Lakh Only");
});

test("zero", () => {
  assert.equal(words("0"), "Rupees Zero Only");
  assert.equal(integerToUrdu(0), "صفر");
});

test("paisa in words, as a fraction or ignored", () => {
  assert.equal(words("1250.50"), "Rupees One Thousand Two Hundred Fifty and Fifty Paisa Only");
  assert.equal(words("1250.5", { ...DEFAULT_OPTIONS, paisa: "fraction" }), "Rupees One Thousand Two Hundred Fifty and 50/100 Only");
  assert.equal(words("1250.05", { ...DEFAULT_OPTIONS, paisa: "fraction" }), "Rupees One Thousand Two Hundred Fifty and 05/100 Only");
  assert.equal(words("1250.99", { ...DEFAULT_OPTIONS, paisa: "ignore" }), "Rupees One Thousand Two Hundred Fifty Only");
  assert.equal(words("0.75"), "Seventy-Five Paisa Only");
});

test("options: case, Only, currency word", () => {
  assert.equal(words("500", { ...DEFAULT_OPTIONS, case: "upper" }), "RUPEES FIVE HUNDRED ONLY");
  assert.equal(words("500", { ...DEFAULT_OPTIONS, only: false }), "Rupees Five Hundred");
  assert.equal(words("500", { ...DEFAULT_OPTIONS, currency: "PKR" }), "PKR Five Hundred Only");
  assert.equal(words("500", { ...DEFAULT_OPTIONS, currency: "none" }), "Five Hundred Only");
});

test("maximum amount in both styles", () => {
  assert.equal(
    words("99,99,99,99,999.99"),
    "Rupees Nine Thousand Nine Hundred Ninety-Nine Crore Ninety-Nine Lakh Ninety-Nine Thousand Nine Hundred Ninety-Nine and Ninety-Nine Paisa Only",
  );
  assert.equal(
    integerToWords(99_999_999_999, "international"),
    "Ninety-Nine Billion Nine Hundred Ninety-Nine Million Nine Hundred Ninety-Nine Thousand Nine Hundred Ninety-Nine",
  );
  assert.equal(integerToUrdu(99_999_999_999), "ننانوے ارب ننانوے کروڑ ننانوے لاکھ ننانوے ہزار نو سو ننانوے");
});

test("international style", () => {
  assert.equal(integerToWords(125000, "international"), "One Hundred Twenty-Five Thousand");
  assert.equal(integerToWords(1_000_000, "international"), "One Million");
  assert.equal(integerToWords(2_500_000_000, "international"), "Two Billion Five Hundred Million");
  assert.equal(integerToWords(1_00_00_000, "lakh"), "One Crore");
});

test("parsing refuses bad input and accepts other digit sets", () => {
  assert.deepEqual(parseChequeAmount("-5").ok, false);
  assert.deepEqual(parseChequeAmount("12.345").ok, false);
  assert.deepEqual(parseChequeAmount("1,00,00,00,00,000").ok, false);
  assert.deepEqual(parseChequeAmount("").ok, false);
  assert.deepEqual(parseChequeAmount("12a").ok, false);
  const urdu = parseChequeAmount("۱,۲۵,۰۰۰");
  assert.ok(urdu.ok && urdu.rupees === 125000);
  const arabic = parseChequeAmount("١٢٥٠٫٥٠");
  assert.ok(arabic.ok && arabic.rupees === 1250 && arabic.paisa === 50);
  const pref = parseChequeAmount("Rs 15,000");
  assert.ok(pref.ok && pref.rupees === 15000);
});

test("Urdu words", () => {
  assert.equal(URDU_0_99.length, 100);
  assert.equal(new Set(URDU_0_99).size, 100);
  assert.equal(integerToUrdu(125000), "ایک لاکھ پچیس ہزار");
  assert.equal(integerToUrdu(1250), "ایک ہزار دو سو پچاس");
  assert.equal(chequeWordsUrdu(125000, 0, { only: true, paisa: "words" }), "ایک لاکھ پچیس ہزار روپے صرف");
  assert.equal(chequeWordsUrdu(1250, 50, { only: false, paisa: "words" }), "ایک ہزار دو سو پچاس روپے اور پچاس پیسے");
});

test("numeric grouping, date and batch", () => {
  assert.equal(lakhNumeric(125000, 0), "1,25,000");
  assert.equal(lakhNumeric(1000000, 5), "10,00,000.05");
  assert.equal(chequeDate(new Date(2026, 2, 5)), "05-03-2026");
  const rows = batchConvert("1250\n\n-3\n15,000", DEFAULT_OPTIONS);
  assert.equal(rows.length, 3);
  assert.equal(rows[1].error !== "", true);
  assert.equal(rows[2].words, "Rupees Fifteen Thousand Only");
});

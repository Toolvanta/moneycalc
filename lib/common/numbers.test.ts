import { test } from "node:test";
import assert from "node:assert/strict";
import { formatLakh, formatRs, normalizeDigits, parseAmount, round2 } from "./numbers.ts";

test("Urdu and Arabic-Indic digits become Latin digits", () => {
  assert.equal(normalizeDigits("۱۲۵۰۰۰"), "125000");
  assert.equal(normalizeDigits("١٢٣٫٥"), "123.5");
  assert.equal(normalizeDigits("१२३"), "123");
});

test("amounts parse with any grouping and prefix", () => {
  assert.equal(parseAmount("1,25,000"), 125000);
  assert.equal(parseAmount("125,000.50"), 125000.5);
  assert.equal(parseAmount("Rs 4,500"), 4500);
  assert.equal(parseAmount("PKR 10 00 000"), 1000000);
  assert.equal(parseAmount("۲۵۰"), 250);
  assert.equal(parseAmount("-50"), -50);
  assert.ok(Number.isNaN(parseAmount("")));
  assert.ok(Number.isNaN(parseAmount("12a")));
  assert.ok(Number.isNaN(parseAmount("1.2.3")));
});

test("rounding and lakh formatting", () => {
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(1.005), 1.01);
  assert.equal(formatLakh(125000), "1,25,000");
  assert.equal(formatLakh(10000000), "1,00,00,000");
  assert.equal(formatRs(-4500), "-Rs 4,500");
  assert.equal(formatRs(NaN), "-");
});

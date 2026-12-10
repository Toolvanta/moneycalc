import { test } from "node:test";
import assert from "node:assert/strict";
import type { ConsumerTariff, SurchargeLine } from "../data/rates.ts";
import { computeBill, energyCharge, nextSlabInfo, protectedCheck, unitsFromReadings, validateTariff } from "./bill.ts";

// TEST TARIFFS ONLY. Round numbers for checking the arithmetic. They are not NEPRA or DISCO rates.
const TEST_TELESCOPIC: ConsumerTariff = {
  id: "test-tele",
  label: "Test telescopic",
  method: "telescopic",
  slabs: [
    { upTo: 100, rate: 10 },
    { upTo: 200, rate: 20 },
    { upTo: null, rate: 30 },
  ],
};
const TEST_SINGLE: ConsumerTariff = {
  id: "test-single",
  label: "Test single slab",
  method: "single-slab",
  slabs: [
    { upTo: 200, rate: 20 },
    { upTo: 300, rate: 30 },
    { upTo: null, rate: 40 },
  ],
  fixedCharge: 100,
};
const TEST_LINES: SurchargeLine[] = [
  { id: "fpa", label: "Fuel price adjustment", kind: "per-unit", value: 2, defaultOn: true },
  { id: "qta", label: "Quarterly adjustment", kind: "per-unit", value: 1, defaultOn: false },
  { id: "ed", label: "Electricity duty", kind: "percent-energy", value: 1.5, defaultOn: true },
  { id: "tv", label: "TV fee", kind: "fixed", value: 35, defaultOn: true },
  { id: "gst", label: "Sales tax", kind: "percent-subtotal", value: 10, defaultOn: true },
];

test("199-unit bill on the test telescopic tariff", () => {
  const e = energyCharge(TEST_TELESCOPIC, 199);
  assert.equal(e.amount, 100 * 10 + 99 * 20); // 2,980
  assert.equal(e.slabIndex, 1);
  const b = computeBill(TEST_TELESCOPIC, TEST_LINES, 199);
  // fpa 398, duty 44.7, tv 35, gst 10% of (2980 + 398) = 337.8
  assert.deepEqual(
    b.lines.map((l) => [l.id, l.amount]),
    [
      ["energy", 2980],
      ["fpa", 398],
      ["ed", 44.7],
      ["tv", 35],
      ["gst", 337.8],
    ],
  );
  assert.equal(b.total, 3795.5);
  assert.equal(b.payable, 3796);
  assert.equal(b.costPerUnit, 19.07);
});

test("201-unit bill crosses into the top telescopic slab", () => {
  const e = energyCharge(TEST_TELESCOPIC, 201);
  assert.equal(e.amount, 1000 + 2000 + 30);
  assert.equal(e.slabIndex, 2);
  assert.deepEqual(
    e.slabUse.map((s) => [s.units, s.rate]),
    [
      [100, 10],
      [100, 20],
      [1, 30],
    ],
  );
});

test("single-slab method bills every unit at the slab rate (the slab cliff)", () => {
  assert.equal(energyCharge(TEST_SINGLE, 199).amount, 3980);
  assert.equal(energyCharge(TEST_SINGLE, 201).amount, 6030);
  const info = nextSlabInfo(TEST_SINGLE, [], 199);
  assert.ok(info);
  assert.equal(info.unitsMore, 2);
  assert.equal(info.nextTotal, 201 * 30 + 100);
  assert.equal(info.extra, 6130 - 4080);
});

test("next-slab info for telescopic and none in the top slab", () => {
  const info = nextSlabInfo(TEST_TELESCOPIC, [], 195);
  assert.ok(info);
  assert.equal(info.unitsMore, 6);
  assert.equal(info.extra, 130); // 3,030 at 201 units minus 2,900 at 195 units
  assert.equal(nextSlabInfo(TEST_TELESCOPIC, [], 250), null);
});

test("zero units still pays the fixed charge and fixed lines", () => {
  const b = computeBill(TEST_SINGLE, TEST_LINES, 0);
  assert.equal(b.energy, 0);
  assert.equal(b.lines.find((l) => l.id === "fixed")?.amount, 100);
  assert.equal(b.lines.find((l) => l.id === "gst")?.amount, 10);
  assert.equal(b.total, 145);
  assert.ok(Number.isNaN(b.costPerUnit));
});

test("decimal units are billed as typed", () => {
  const b = computeBill(TEST_TELESCOPIC, [], 150.5);
  assert.equal(b.energy, 1000 + 50.5 * 20);
});

test("huge units warn about a commercial meter", () => {
  const b = computeBill(TEST_TELESCOPIC, [], 6000);
  assert.equal(b.warnings.length, 1);
  assert.equal(b.energy, 1000 + 2000 + 5800 * 30);
});

test("negative or missing units and bad tables give errors, no number", () => {
  assert.ok(computeBill(TEST_TELESCOPIC, [], -1).errors.length > 0);
  assert.ok(Number.isNaN(computeBill(TEST_TELESCOPIC, [], NaN).total));
  assert.ok(validateTariff({ slabs: [{ upTo: 100, rate: 5 }, { upTo: 50, rate: 6 }] }).length > 0);
  assert.ok(validateTariff({ slabs: [{ upTo: null, rate: 5 }, { upTo: 50, rate: 6 }] }).length > 0);
  assert.ok(validateTariff({ slabs: [] }).length > 0);
  assert.deepEqual(validateTariff(TEST_TELESCOPIC), []);
});

test("meter readings, including a rollover past 999,999", () => {
  assert.deepEqual(unitsFromReadings(45210, 45460), { units: 250, rolledOver: false, error: "" });
  const back = unitsFromReadings(999_900, 150);
  assert.ok(back.error.includes("roll over"));
  assert.deepEqual(unitsFromReadings(999_900, 150, true), { units: 250, rolledOver: true, error: "" });
  assert.ok(unitsFromReadings(NaN, 10).error.length > 0);
  assert.ok(unitsFromReadings(5, 1_000_000).error.length > 0);
});

test("protected check against a limit passed in", () => {
  assert.deepEqual(protectedCheck([120, 150, 90, 180, 199, 160], 200), { complete: true, eligible: true, highest: 199, monthsOver: 0 });
  const over = protectedCheck([120, 150, 90, 180, 201, 160], 200);
  assert.equal(over.eligible, false);
  assert.equal(over.monthsOver, 1);
  assert.equal(protectedCheck([120, 150], 200).complete, false);
  assert.equal(protectedCheck([1, 2, 3, 4, 5, 6], NaN).complete, false);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { cpiAvailableRange, cpiConvert } from "./cpi.ts";

test("cpiConvert calculates forward and backward Pakistan CPI accurately", () => {
  const fwd = cpiConvert("PK", 1000, 2010, 2024);
  assert.equal(fwd.ok, true);
  if (fwd.ok) {
    assert.equal(fwd.fromIndex, 100);
    assert.equal(fwd.toIndex, 386.8);
    assert.ok(Math.abs(fwd.convertedAmount - 3868) < 0.01);
    assert.ok(Math.abs(fwd.cumulativePct - 286.8) < 0.01);
    assert.equal(fwd.series.length, 15);
  }

  const back = cpiConvert("PK", 3868, 2024, 2010);
  assert.equal(back.ok, true);
  if (back.ok) {
    assert.ok(Math.abs(back.convertedAmount - 1000) < 0.05);
  }
});

test("cpiConvert calculates US CPI-U accurately", () => {
  const res = cpiConvert("US", 100, 2000, 2025);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.convertedAmount > 180 && res.convertedAmount < 195);
    assert.equal(res.meta.license, "Public Domain");
  }
});

test("cpiConvert rejects out-of-range years and negative amounts", () => {
  const rangePk = cpiAvailableRange("PK");
  assert.equal(rangePk.minYear, 1990);
  assert.equal(rangePk.maxYear, 2024);

  const oob = cpiConvert("PK", 1000, 1980, 2024);
  assert.equal(oob.ok, false);
  if (!oob.ok) {
    assert.match(oob.error, /1990 to 2024/);
  }

  const neg = cpiConvert("US", -50, 2010, 2020);
  assert.equal(neg.ok, false);
});

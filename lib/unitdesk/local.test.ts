import { test } from "node:test";
import assert from "node:assert/strict";
import { convertUnits, goldUnits, goldValue, landUnits, lengthUnits, maundUnits, STANDARD_MAUND_KG, tolaMashaRatti } from "./local.ts";

const near = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("land area", () => {
  const l225 = landUnits(225);
  const l272 = landUnits(272.25);
  near(convertUnits(l225, 1, "kanal", "marla"), 20);
  near(convertUnits(l225, 1, "marla", "sqft"), 225);
  near(convertUnits(l272, 1, "kanal", "sqft"), 5445);
  near(convertUnits(l272, 1, "acre", "kanal"), 8); // traditional: 1 acre = 8 kanal with the 272.25 marla
  near(convertUnits(l225, 1, "acre", "marla"), 193.6);
  near(convertUnits(l225, 1, "sqyd", "sqft"), 9);
  near(convertUnits(l225, 1, "acre", "sqm"), 4046.8564224, 1e-7);
  near(convertUnits(l225, 1, "murabba", "acre"), 25);
  near(convertUnits(l225, 1, "ha", "sqm"), 10000, 1e-9);
});

test("gold weight", () => {
  near(convertUnits(goldUnits, 1, "tola", "g"), 11.6638038);
  near(convertUnits(goldUnits, 1, "tola", "masha"), 12);
  near(convertUnits(goldUnits, 1, "masha", "ratti"), 8);
  near(convertUnits(goldUnits, 10, "g", "tola"), 0.857353, 1e-6);
  assert.deepEqual(tolaMashaRatti(11.6638038 * 2.5), { tola: 2, masha: 6, ratti: 0 });
  assert.deepEqual(tolaMashaRatti(11.6638038 / 12 + 11.6638038 / 96), { tola: 0, masha: 1, ratti: 1 });
  near(goldValue(11.6638038, 250000, "tola"), 250000, 1e-6);
  near(goldValue(11.6638038, 200000, "10g"), 233276.076, 1e-6);
});


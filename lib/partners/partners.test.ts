import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePartners, splitByWeights, type Partner, type PartnersInput } from "./partners.ts";

const partner = (p: Partial<Partner>): Partner => ({
  name: "",
  capital: 0,
  months: 12,
  working: false,
  monthlyDrawing: 0,
  monthlySalary: 0,
  loan: 0,
  customPercent: 0,
  ...p,
});

const base = (partners: Partner[], extra: Partial<PartnersInput> = {}): PartnersInput => ({
  partners,
  result: 0,
  periodMonths: 12,
  structure: "musharakah",
  ratio: "capital",
  workPercent: 0,
  weightByMonths: false,
  ...extra,
});

test("split keeps every paisa", () => {
  assert.deepEqual(splitByWeights(100, [1, 1, 1]), [33.34, 33.33, 33.33]);
  assert.deepEqual(splitByWeights(0, [1, 2]), [0, 0]);
  assert.deepEqual(splitByWeights(50, [0, 0]), [0, 0]);
});

test("profit by capital ratio 2:1", () => {
  const r = calculatePartners(base([partner({ name: "Ali", capital: 1_000_000 }), partner({ name: "Bilal", capital: 500_000 })], { result: 600_000 }));
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.lines.map((l) => l.profitShare), [400_000, 200_000]);
});

test("two brothers, one runs the shop: 20% for the working partner, rest by capital", () => {
  const r = calculatePartners(
    base([partner({ name: "Imran", capital: 1_000_000 }), partner({ name: "Kamran", capital: 500_000, working: true, monthlyDrawing: 20_000 })], {
      result: 600_000,
      ratio: "capital-plus-work",
      workPercent: 20,
    }),
  );
  // Pool 120,000 to Kamran; 480,000 by capital 2:1 gives 320,000 and 160,000.
  assert.equal(r.lines[0].profitShare, 320_000);
  assert.equal(r.lines[1].profitShare, 280_000);
  assert.equal(r.lines[1].drawings, 240_000);
  assert.equal(r.lines[1].netPayable, 40_000);
  assert.equal(r.lines[1].profitPercent, 46.67);
});

test("management salary comes off before the split", () => {
  const r = calculatePartners(
    base(
      [
        partner({ name: "A", capital: 300_000 }),
        partner({ name: "B", capital: 300_000 }),
        partner({ name: "C", capital: 300_000, working: true, monthlySalary: 10_000 }),
      ],
      { result: 420_000 },
    ),
  );
  assert.equal(r.salaries, 120_000);
  assert.deepEqual(r.lines.map((l) => l.profitShare), [100_000, 100_000, 100_000]);
  assert.equal(r.lines[2].netPayable, 220_000);
});

test("loss follows capital even when profit is by custom percent", () => {
  const ps = [partner({ name: "A", capital: 800_000, customPercent: 40 }), partner({ name: "B", capital: 200_000, working: true, customPercent: 60 })];
  const profit = calculatePartners(base(ps, { result: 100_000, ratio: "custom" }));
  assert.deepEqual(profit.lines.map((l) => l.profitShare), [40_000, 60_000]);
  const loss = calculatePartners(base(ps, { result: -100_000, ratio: "custom" }));
  assert.deepEqual(loss.lines.map((l) => l.lossShare), [80_000, 20_000]);
  assert.deepEqual(loss.lines.map((l) => l.closingCapital), [720_000, 180_000]);
});

test("custom percents must total 100", () => {
  const r = calculatePartners(base([partner({ capital: 1, customPercent: 50 }), partner({ capital: 1, customPercent: 40 })], { result: 10, ratio: "custom" }));
  assert.ok(r.errors[0].includes("90%"));
});

test("weighting by months: equal capital, 12 months against 6 months gives 2:1", () => {
  const r = calculatePartners(
    base([partner({ capital: 600_000, months: 12 }), partner({ capital: 600_000, months: 6 })], { result: 90_000, weightByMonths: true }),
  );
  assert.deepEqual(r.lines.map((l) => l.profitShare), [60_000, 30_000]);
  assert.equal(r.notes.length, 1);
});

test("mudarabah: investor and trader share profit 60:40, the investor alone bears a loss", () => {
  const ps = [partner({ name: "Investor", capital: 1_000_000 }), partner({ name: "Trader", working: true })];
  const p = calculatePartners(base(ps, { structure: "mudarabah", result: 300_000, workPercent: 40 }));
  assert.deepEqual(p.lines.map((l) => l.profitShare), [180_000, 120_000]);
  const l = calculatePartners(base(ps, { structure: "mudarabah", result: -100_000, workPercent: 40 }));
  assert.deepEqual(l.lines.map((x) => x.lossShare), [100_000, 0]);
  assert.equal(l.lines[0].closingCapital, 900_000);
});

test("mudarabah needs a capital partner and a worker without capital", () => {
  const r = calculatePartners(base([partner({ capital: 100 }), partner({ capital: 100 })], { structure: "mudarabah", result: 10, workPercent: 30 }));
  assert.ok(r.errors.some((e) => e.includes("mudarib")));
});

test("validation: negative capital, one partner, idle partner, loss above capital", () => {
  assert.ok(calculatePartners(base([partner({ capital: -5 }), partner({ capital: 5 })], { result: 1 })).errors.length > 0);
  assert.ok(calculatePartners(base([partner({ capital: 5 })], { result: 1 })).errors.length > 0);
  const idle = calculatePartners(base([partner({ capital: 5 }), partner({ name: "Zain" })], { result: 1 }));
  assert.ok(idle.warnings.some((w) => w.includes("Zain")));
  const big = calculatePartners(base([partner({ capital: 100 }), partner({ capital: 100 })], { result: -500 }));
  assert.ok(big.warnings.some((w) => w.includes("larger than the total capital")));
});

test("partner loan stays outside capital and drawings beyond earnings reduce capital", () => {
  const r = calculatePartners(
    base([partner({ capital: 100_000, loan: 50_000, monthlyDrawing: 5_000 }), partner({ capital: 100_000 })], { result: 20_000 }),
  );
  assert.equal(r.lines[0].profitShare, 10_000);
  assert.equal(r.lines[0].loan, 50_000);
  assert.equal(r.lines[0].netPayable, -50_000);
  assert.equal(r.lines[0].closingCapital, 50_000);
});

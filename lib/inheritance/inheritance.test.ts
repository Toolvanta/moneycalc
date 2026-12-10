// Worked examples below are standard textbook cases from Hanafi fara'id teaching (al-Sirajiyyah order).
// Each one is to be verified by a mufti or a recognised Darul Ifta before launch (see lib/data/rates.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { add, frac, fracText, mul, sub } from "./fraction.ts";
import { amountsFor, calculateShares, distributableEstate, type HeirId, type InheritanceInput } from "./inheritance.ts";

function shares(input: InheritanceInput): Record<string, string> {
  const r = calculateShares(input);
  assert.equal(r.kind, "ok", JSON.stringify(r));
  if (r.kind !== "ok") return {};
  return Object.fromEntries(r.heirs.map((h) => [h.id, h.status === "blocked" ? "blocked" : fracText(h.share)]));
}

test("fractions reduce and add exactly", () => {
  assert.deepEqual(add(frac(1, 8), frac(7, 8)), frac(1));
  assert.deepEqual(sub(frac(1, 2), frac(1, 6)), frac(1, 3));
  assert.deepEqual(mul(frac(2, 4), frac(2, 3)), frac(1, 3));
});

test("wife, 2 sons, 1 daughter: wife 1/8, remainder 7/8 split 2:2:1", () => {
  const r = calculateShares({ deceased: "male", heirs: { wife: 1, son: 2, daughter: 1 } });
  assert.equal(r.kind, "ok");
  if (r.kind !== "ok") return;
  const by = (id: HeirId) => r.heirs.find((h) => h.id === id)!;
  assert.equal(fracText(by("wife").share), "1/8");
  assert.equal(fracText(by("son").share), "7/10"); // 7/8 x 4/5
  assert.equal(fracText(by("son").perPerson), "7/20");
  assert.equal(fracText(by("daughter").share), "7/40");
  assert.equal(r.method, "exact");
  const { rows, remainder } = amountsFor(r.heirs, 8_000_000);
  assert.equal(rows.find((x) => x.id === "wife")!.total, 1_000_000);
  assert.equal(rows.find((x) => x.id === "son")!.perPerson, 2_800_000);
  assert.equal(rows.find((x) => x.id === "daughter")!.perPerson, 1_400_000);
  assert.equal(remainder, 0);
});

test("husband, mother, 1 daughter: radd to mother and daughter, not the husband (4/16, 3/16, 9/16)", () => {
  const r = calculateShares({ deceased: "female", heirs: { husband: 1, mother: 1, daughter: 1 } });
  assert.equal(r.kind === "ok" && r.method, "radd");
  assert.deepEqual(shares({ deceased: "female", heirs: { husband: 1, mother: 1, daughter: 1 } }), {
    husband: "1/4",
    daughter: "9/16",
    mother: "3/16",
  });
});

test("parents and 3 daughters: daughters 2/3, mother 1/6, father 1/6 with nothing left over", () => {
  assert.deepEqual(shares({ deceased: "male", heirs: { father: 1, mother: 1, daughter: 3 } }), {
    daughter: "2/3",
    father: "1/6",
    mother: "1/6",
  });
});

test("aul: husband, 2 full sisters, mother; base 6 raised to 8", () => {
  const r = calculateShares({ deceased: "female", heirs: { husband: 1, fullSister: 2, mother: 1 } });
  assert.equal(r.kind === "ok" && r.method, "aul");
  assert.ok(r.kind === "ok" && r.steps.some((s) => s.includes("base of 6 is raised to 8")));
  assert.deepEqual(shares({ deceased: "female", heirs: { husband: 1, fullSister: 2, mother: 1 } }), {
    husband: "3/8",
    mother: "1/8",
    fullSister: "1/2",
  });
});

test("Umariyyatan: husband, father, mother gives 1/2, 1/3, 1/6", () => {
  assert.deepEqual(shares({ deceased: "female", heirs: { husband: 1, father: 1, mother: 1 } }), {
    husband: "1/2",
    father: "1/3",
    mother: "1/6",
  });
});

test("Umariyyatan: wife, father, mother gives 1/4, 1/2, 1/4", () => {
  assert.deepEqual(shares({ deceased: "male", heirs: { wife: 1, father: 1, mother: 1 } }), {
    wife: "1/4",
    father: "1/2",
    mother: "1/4",
  });
});

test("with the grandfather instead of the father, the mother keeps 1/3 of the whole (Abu Hanifa)", () => {
  assert.deepEqual(shares({ deceased: "female", heirs: { husband: 1, grandfather: 1, mother: 1 } }), {
    husband: "1/2",
    mother: "1/3",
    grandfather: "1/6",
  });
});

test("son's daughter completes two thirds with one daughter; full brother takes the rest", () => {
  assert.deepEqual(shares({ deceased: "male", heirs: { daughter: 1, sonsDaughter: 1, fullBrother: 1 } }), {
    daughter: "1/2",
    sonsDaughter: "1/6",
    fullBrother: "1/3",
  });
});

test("two daughters block the son's daughter unless a son's son is present", () => {
  assert.deepEqual(shares({ deceased: "male", heirs: { daughter: 2, sonsDaughter: 1, fullBrother: 1 } }), {
    daughter: "2/3",
    sonsDaughter: "blocked",
    fullBrother: "1/3",
  });
  assert.deepEqual(shares({ deceased: "male", heirs: { daughter: 2, sonsSon: 1, sonsDaughter: 1, fullBrother: 1 } }), {
    daughter: "2/3",
    sonsSon: "2/9",
    sonsDaughter: "1/9",
    fullBrother: "blocked",
  });
});

test("the paternal grandfather blocks full siblings (Abu Hanifa's view)", () => {
  const out = shares({ deceased: "male", heirs: { grandfather: 1, fullBrother: 1, mother: 1 } });
  assert.deepEqual(out, { mother: "1/3", grandfather: "2/3", fullBrother: "blocked" });
});

test("a full sister takes the residue with a daughter and blocks the paternal half brother", () => {
  assert.deepEqual(shares({ deceased: "male", heirs: { daughter: 1, fullSister: 1, paternalBrother: 1 } }), {
    daughter: "1/2",
    fullSister: "1/2",
    paternalBrother: "blocked",
  });
});

test("maternal half siblings share 1/3 equally, men and women alike", () => {
  assert.deepEqual(shares({ deceased: "male", heirs: { mother: 1, maternalBrother: 1, maternalSister: 1, fullBrother: 1 } }), {
    mother: "1/6",
    fullBrother: "1/2",
    maternalBrother: "1/6",
    maternalSister: "1/6",
  });
});

test("grandmothers share 1/6; the mother blocks both", () => {
  assert.deepEqual(shares({ deceased: "male", heirs: { paternalGrandmother: 1, maternalGrandmother: 1, son: 1 } }), {
    son: "5/6",
    paternalGrandmother: "1/12",
    maternalGrandmother: "1/12",
  });
  assert.deepEqual(shares({ deceased: "male", heirs: { mother: 1, maternalGrandmother: 1, son: 1 } }), {
    son: "5/6",
    mother: "1/6",
    maternalGrandmother: "blocked",
  });
});

test("four wives share 1/8 with a son", () => {
  const r = calculateShares({ deceased: "male", heirs: { wife: 4, son: 1 } });
  assert.ok(r.kind === "ok");
  if (r.kind !== "ok") return;
  assert.equal(fracText(r.heirs[0].perPerson), "1/32");
});

test("needs a scholar: only the spouse, or distant male relatives with a remainder", () => {
  assert.equal(calculateShares({ deceased: "male", heirs: { wife: 1 } }).kind, "scholar");
  assert.equal(calculateShares({ deceased: "male", heirs: { daughter: 1 }, otherAgnates: true }).kind, "scholar");
  assert.equal(calculateShares({ deceased: "male", heirs: {}, otherAgnates: true }).kind, "scholar");
});

test("validation: both spouses, more than four wives, wrong spouse for gender, no heirs", () => {
  assert.equal(calculateShares({ deceased: "female", heirs: { husband: 1, wife: 1 } }).kind, "invalid");
  assert.equal(calculateShares({ deceased: "male", heirs: { wife: 5 } }).kind, "invalid");
  assert.equal(calculateShares({ deceased: "male", heirs: { husband: 1 } }).kind, "invalid");
  assert.equal(calculateShares({ deceased: "male", heirs: {} }).kind, "invalid");
  assert.equal(calculateShares({ deceased: "male", heirs: { son: 1.5 } }).kind, "invalid");
});

test("estate: funeral and debts first, bequest capped at one third of the rest", () => {
  const r = distributableEstate({ estate: 9_300_000, funeral: 100_000, debts: 200_000, bequest: 5_000_000, bequestCap: 1 / 3 });
  assert.equal(r.afterDebts, 9_000_000);
  assert.equal(r.bequestApplied, 3_000_000);
  assert.equal(r.net, 6_000_000);
  assert.equal(r.warnings.length, 1);
});

test("estate: debts larger than the estate and zero estate", () => {
  assert.ok(distributableEstate({ estate: 500_000, funeral: 0, debts: 800_000, bequest: 0, bequestCap: 1 / 3 }).errors[0].includes("Nothing is left"));
  assert.ok(distributableEstate({ estate: 0, funeral: 0, debts: 0, bequest: 0, bequestCap: 1 / 3 }).errors.length > 0);
  assert.ok(distributableEstate({ estate: 100, funeral: -1, debts: 0, bequest: 0, bequestCap: 1 / 3 }).errors.length > 0);
});

test("rounding to the rupee reports the remainder", () => {
  const r = calculateShares({ deceased: "male", heirs: { son: 3 } });
  assert.ok(r.kind === "ok");
  if (r.kind !== "ok") return;
  const { rows, remainder } = amountsFor(r.heirs, 100);
  assert.equal(rows[0].perPerson, 33);
  assert.equal(remainder, 1);
});

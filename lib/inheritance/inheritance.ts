// Islamic inheritance (mirath) arithmetic, Hanafi rule set only.
// Order followed: fixed shares (ashab al-furud), blocking (hajb), residuaries (asabah), then aul or radd,
// as set out in the standard Hanafi text al-Sirajiyyah. Every rule here is marked "needs-verification"
// in lib/data/rates.ts until a mufti or a recognised Darul Ifta has checked it and the test cases.
// Combinations outside the supported set return a "scholar" outcome instead of numbers.

import { add, cmp, div, frac, fracText, isZero, mul, ONE, sub, sum, toNumber, ZERO, type Frac } from "./fraction.ts";

export type Gender = "male" | "female";

export type HeirId =
  | "husband"
  | "wife"
  | "son"
  | "daughter"
  | "sonsSon"
  | "sonsDaughter"
  | "father"
  | "mother"
  | "grandfather"
  | "paternalGrandmother"
  | "maternalGrandmother"
  | "fullBrother"
  | "fullSister"
  | "paternalBrother"
  | "paternalSister"
  | "maternalBrother"
  | "maternalSister";

export const HEIRS: { id: HeirId; label: string; max: number }[] = [
  { id: "husband", label: "Husband", max: 1 },
  { id: "wife", label: "Wife", max: 4 },
  { id: "son", label: "Son", max: 30 },
  { id: "daughter", label: "Daughter", max: 30 },
  { id: "sonsSon", label: "Son's son", max: 30 },
  { id: "sonsDaughter", label: "Son's daughter", max: 30 },
  { id: "father", label: "Father", max: 1 },
  { id: "mother", label: "Mother", max: 1 },
  { id: "grandfather", label: "Paternal grandfather", max: 1 },
  { id: "paternalGrandmother", label: "Paternal grandmother", max: 1 },
  { id: "maternalGrandmother", label: "Maternal grandmother", max: 1 },
  { id: "fullBrother", label: "Full brother", max: 30 },
  { id: "fullSister", label: "Full sister", max: 30 },
  { id: "paternalBrother", label: "Paternal half brother", max: 30 },
  { id: "paternalSister", label: "Paternal half sister", max: 30 },
  { id: "maternalBrother", label: "Maternal half brother", max: 30 },
  { id: "maternalSister", label: "Maternal half sister", max: 30 },
];

export const heirLabel = (id: HeirId) => HEIRS.find((h) => h.id === id)?.label ?? id;

export type HeirCounts = Partial<Record<HeirId, number>>;

export type InheritanceInput = {
  deceased: Gender;
  heirs: HeirCounts;
  /** Nephews, paternal uncles, cousins or other male relatives through the father who are alive. */
  otherAgnates?: boolean;
};

export type HeirStatus = "fixed" | "residuary" | "fixed+residuary" | "blocked";

export type HeirShare = {
  id: HeirId;
  label: string;
  count: number;
  status: HeirStatus;
  /** Share of the whole distributable estate for the group. */
  share: Frac;
  /** Share of one person in the group. */
  perPerson: Frac;
  rule: string;
  blockedBy?: string;
};

export type InheritanceOutcome =
  | { kind: "ok"; heirs: HeirShare[]; steps: string[]; method: "exact" | "aul" | "radd" }
  | { kind: "invalid"; messages: string[] }
  | { kind: "scholar"; messages: string[] };

type Entry = { status: HeirStatus; fixed: Frac; residue: Frac; rule: string; blockedBy?: string };

const MALE: HeirId[] = ["husband", "son", "sonsSon", "father", "grandfather", "fullBrother", "paternalBrother", "maternalBrother"];

export function validateHeirs(input: InheritanceInput): string[] {
  const errors: string[] = [];
  const c = input.heirs;
  for (const h of HEIRS) {
    const n = c[h.id] ?? 0;
    if (!Number.isInteger(n) || n < 0) errors.push(`${h.label}: enter a whole number of 0 or more.`);
    else if (n > h.max) errors.push(h.id === "wife" ? "A man can leave at most 4 wives." : `${h.label}: at most ${h.max}.`);
  }
  if ((c.husband ?? 0) > 0 && (c.wife ?? 0) > 0) errors.push("Choose either a husband or wives, not both.");
  if (input.deceased === "male" && (c.husband ?? 0) > 0) errors.push("A deceased man leaves wives, not a husband. Change the deceased's gender or untick husband.");
  if (input.deceased === "female" && (c.wife ?? 0) > 0) errors.push("A deceased woman leaves a husband, not wives. Change the deceased's gender or clear wives.");
  return errors;
}

/** Works out each heir's share of the distributable estate. Pure, exact fractions. */
export function calculateShares(input: InheritanceInput): InheritanceOutcome {
  const errors = validateHeirs(input);
  if (errors.length) return { kind: "invalid", messages: errors };

  const n = (id: HeirId) => input.heirs[id] ?? 0;
  const present = HEIRS.filter((h) => n(h.id) > 0).map((h) => h.id);
  if (present.length === 0) {
    return input.otherAgnates
      ? { kind: "scholar", messages: ["Only more distant relatives are left. This case needs a scholar."] }
      : { kind: "invalid", messages: ["Tick at least one surviving relative."] };
  }

  const e = new Map<HeirId, Entry>();
  const fixed = (id: HeirId, f: Frac, rule: string) => e.set(id, { status: "fixed", fixed: f, residue: ZERO, rule });
  const residuary = (id: HeirId, rule: string, alsoFixed?: Frac) =>
    e.set(id, { status: alsoFixed ? "fixed+residuary" : "residuary", fixed: alsoFixed ?? ZERO, residue: ZERO, rule });
  const blocked = (id: HeirId, by: string) => e.set(id, { status: "blocked", fixed: ZERO, residue: ZERO, rule: "Blocked (mahjub)", blockedBy: by });

  const son = n("son");
  const daughter = n("daughter");
  const sonsSon = n("sonsSon");
  const sonsDaughter = n("sonsDaughter");
  const maleDesc = son + sonsSon > 0;
  const desc = son + daughter + sonsSon + sonsDaughter > 0;
  const femaleDesc = daughter + sonsDaughter > 0;
  const father = n("father") > 0;
  const grandfather = n("grandfather") > 0 && !father;
  const siblings =
    n("fullBrother") + n("fullSister") + n("paternalBrother") + n("paternalSister") + n("maternalBrother") + n("maternalSister");

  // Spouse
  if (n("husband")) fixed("husband", desc ? frac(1, 4) : frac(1, 2), desc ? "1/4 because the deceased left children" : "1/2 because the deceased left no children");
  if (n("wife"))
    fixed(
      "wife",
      desc ? frac(1, 8) : frac(1, 4),
      `${desc ? "1/8 because the deceased left children" : "1/4 because the deceased left no children"}${n("wife") > 1 ? ", shared equally between the wives" : ""}`,
    );
  const spouseShare = e.get("husband")?.fixed ?? e.get("wife")?.fixed ?? ZERO;

  // Children
  if (son) {
    residuary("son", "Residuary: takes what is left, a son twice a daughter");
    if (daughter) residuary("daughter", "Residuary with the sons (2:1)");
  } else if (daughter) {
    fixed("daughter", daughter === 1 ? frac(1, 2) : frac(2, 3), daughter === 1 ? "1/2 as an only daughter with no son" : "2/3 shared by two or more daughters with no son");
  }

  // Son's children
  if (sonsSon) {
    if (son) blocked("sonsSon", "a son");
    else residuary("sonsSon", "Residuary: takes what is left, twice a son's daughter");
  }
  if (sonsDaughter) {
    if (son) blocked("sonsDaughter", "a son");
    else if (sonsSon) residuary("sonsDaughter", "Residuary with the son's son (2:1)");
    else if (daughter === 0)
      fixed("sonsDaughter", sonsDaughter === 1 ? frac(1, 2) : frac(2, 3), sonsDaughter === 1 ? "1/2 in the place of a daughter" : "2/3 in the place of daughters");
    else if (daughter === 1) fixed("sonsDaughter", frac(1, 6), "1/6 to complete two thirds with the one daughter");
    else blocked("sonsDaughter", "two or more daughters, who took the full 2/3");
  }

  // Father and grandfather
  const parentRole = (id: "father" | "grandfather") => {
    if (maleDesc) fixed(id, frac(1, 6), `1/6 because the deceased left a son or son's son`);
    else if (desc) residuary(id, `1/6 plus whatever is left, as there are only female descendants`, frac(1, 6));
    else residuary(id, `Residuary: takes what is left, as there are no descendants`);
  };
  if (n("father")) parentRole("father");
  if (n("grandfather")) {
    if (father) blocked("grandfather", "the father");
    else parentRole("grandfather");
  }

  // Mother (including the two Umariyyatan cases, Hanafi: only with the father, not the grandfather)
  let umariyyah = false;
  if (n("mother")) {
    if (desc) fixed("mother", frac(1, 6), "1/6 because the deceased left children");
    else if (siblings >= 2) fixed("mother", frac(1, 6), "1/6 because the deceased left two or more brothers or sisters");
    else if (father && !isZero(spouseShare)) {
      umariyyah = true;
      fixed("mother", mul(frac(1, 3), sub(ONE, spouseShare)), "1/3 of what is left after the spouse's share (Umariyyatan case)");
    } else fixed("mother", frac(1, 3), "1/3 as there are no children and fewer than two brothers or sisters");
  }

  // Grandmothers share 1/6
  const gms: HeirId[] = [];
  if (n("paternalGrandmother")) {
    if (father) blocked("paternalGrandmother", "the father");
    else if (n("mother")) blocked("paternalGrandmother", "the mother");
    else gms.push("paternalGrandmother");
  }
  if (n("maternalGrandmother")) {
    if (n("mother")) blocked("maternalGrandmother", "the mother");
    else gms.push("maternalGrandmother");
  }
  for (const g of gms) fixed(g, frac(1, 6 * gms.length), gms.length > 1 ? "1/6 shared equally by the grandmothers" : "1/6 as grandmother with no mother");

  // Maternal half siblings: equal shares for men and women
  const mat = n("maternalBrother") + n("maternalSister");
  const matBlocker = desc ? "a child or son's child" : father ? "the father" : grandfather ? "the paternal grandfather" : "";
  for (const id of ["maternalBrother", "maternalSister"] as const) {
    if (!n(id)) continue;
    if (matBlocker) blocked(id, matBlocker);
    else {
      const total = mat === 1 ? frac(1, 6) : frac(1, 3);
      fixed(id, mul(total, frac(n(id), mat)), mat === 1 ? "1/6 as the only maternal half sibling" : "1/3 shared equally by maternal half siblings, men and women alike");
    }
  }

  // Full siblings (Abu Hanifa: the grandfather blocks them like the father)
  const fullBlocker = maleDesc ? "a son or son's son" : father ? "the father" : grandfather ? "the paternal grandfather (Abu Hanifa's view)" : "";
  let fullSisterWithDaughters = false;
  if (n("fullBrother")) {
    if (fullBlocker) blocked("fullBrother", fullBlocker);
    else residuary("fullBrother", "Residuary: takes what is left, a brother twice a sister");
  }
  if (n("fullSister")) {
    if (fullBlocker) blocked("fullSister", fullBlocker);
    else if (n("fullBrother")) residuary("fullSister", "Residuary with the full brother (2:1)");
    else if (femaleDesc) {
      fullSisterWithDaughters = true;
      residuary("fullSister", "Residuary together with the daughters (asabah ma'a al-ghayr)");
    } else fixed("fullSister", n("fullSister") === 1 ? frac(1, 2) : frac(2, 3), n("fullSister") === 1 ? "1/2 as the only full sister" : "2/3 shared by two or more full sisters");
  }

  // Paternal half siblings
  const patBlocker =
    fullBlocker ||
    (n("fullBrother") ? "a full brother" : fullSisterWithDaughters ? "a full sister who takes the residue with the daughters" : "");
  if (n("paternalBrother")) {
    if (patBlocker) blocked("paternalBrother", patBlocker);
    else residuary("paternalBrother", "Residuary: takes what is left, a brother twice a sister");
  }
  if (n("paternalSister")) {
    const fs = n("fullSister");
    if (patBlocker) blocked("paternalSister", patBlocker);
    else if (n("paternalBrother")) residuary("paternalSister", "Residuary with the paternal half brother (2:1)");
    else if (fs >= 2) blocked("paternalSister", "two or more full sisters, who took the full 2/3");
    else if (fs === 1) fixed("paternalSister", frac(1, 6), "1/6 to complete two thirds with the one full sister");
    else if (femaleDesc) residuary("paternalSister", "Residuary together with the daughters (asabah ma'a al-ghayr)");
    else
      fixed("paternalSister", n("paternalSister") === 1 ? frac(1, 2) : frac(2, 3), n("paternalSister") === 1 ? "1/2 as the only paternal half sister" : "2/3 shared by two or more paternal half sisters");
  }

  // Residuary classes in order of priority. Only the first class present takes the residue.
  const classes: HeirId[][] = [
    ["son", "daughter"],
    ["sonsSon", "sonsDaughter"],
    ["father"],
    ["grandfather"],
    ["fullBrother", "fullSister"],
    ["fullSister"],
    ["paternalBrother", "paternalSister"],
    ["paternalSister"],
  ];
  const isRes = (id: HeirId) => {
    const s = e.get(id)?.status;
    return s === "residuary" || s === "fixed+residuary";
  };
  const resClass = classes.find((cl) => isRes(cl[0]))?.filter(isRes) ?? [];

  const fixedIds = [...e.keys()].filter((id) => !isZero(e.get(id)!.fixed));
  const fixedTotal = sum(fixedIds.map((id) => e.get(id)!.fixed));
  const steps: string[] = [];
  steps.push(`Fixed shares add up to ${fracText(fixedTotal)} of the estate.`);
  if (umariyyah) steps.push("Umariyyatan: the mother takes one third of what is left after the spouse, so the father keeps twice her share.");

  let method: "exact" | "aul" | "radd" = "exact";
  const result = new Map<HeirId, Frac>();
  for (const id of e.keys()) result.set(id, e.get(id)!.fixed);

  const remainder = sub(ONE, fixedTotal);
  if (cmp(remainder, ZERO) < 0) {
    method = "aul";
    const base = fixedIds.reduce((l, id) => lcm(l, e.get(id)!.fixed.d), 1);
    const raised = fixedTotal.n * (base / fixedTotal.d);
    steps.push(
      `Aul: the shares come to more than the whole estate, so every share is reduced in proportion. The base of ${base} is raised to ${raised}.`,
    );
    for (const id of fixedIds) result.set(id, div(e.get(id)!.fixed, fixedTotal));
    if (resClass.length) steps.push("Nothing is left for the residuary heirs.");
  } else if (resClass.length) {
    if (isZero(remainder)) steps.push("Nothing is left for the residuary heirs after the fixed shares.");
    else {
      const units = resClass.reduce((u, id) => u + n(id) * (MALE.includes(id) ? 2 : 1), 0);
      const label = resClass.map(heirLabel).join(" and ");
      steps.push(`${fracText(remainder)} is left and goes to the residuary heirs: ${label}${resClass.length > 1 ? ", a man taking twice a woman's share" : ""}.`);
      for (const id of resClass) {
        const part = mul(remainder, frac(n(id) * (MALE.includes(id) ? 2 : 1), units));
        result.set(id, add(result.get(id)!, part));
      }
    }
  } else if (!isZero(remainder)) {
    if (input.otherAgnates)
      return {
        kind: "scholar",
        messages: [
          "Part of the estate would go to more distant male relatives on the father's side (nephews, uncles or cousins). Their order is not covered by this calculator. This case needs a scholar.",
        ],
      };
    const eligible = fixedIds.filter((id) => id !== "husband" && id !== "wife");
    if (!eligible.length)
      return {
        kind: "scholar",
        messages: [
          "Only the spouse is a sharer, so what is left would go to distant relatives or be returned to the spouse depending on the case. This case needs a scholar.",
        ],
      };
    method = "radd";
    const pool = sub(ONE, spouseShare);
    const eligibleTotal = sum(eligible.map((id) => e.get(id)!.fixed));
    steps.push(
      `Radd: ${fracText(remainder)} is left and there is no residuary heir, so it returns to the sharers${isZero(spouseShare) ? "" : " other than the spouse"} in proportion to their shares.`,
    );
    for (const id of eligible) result.set(id, mul(pool, div(e.get(id)!.fixed, eligibleTotal)));
  }

  const heirs: HeirShare[] = HEIRS.filter((h) => e.has(h.id)).map((h) => {
    const entry = e.get(h.id)!;
    const share = result.get(h.id) ?? ZERO;
    return {
      id: h.id,
      label: h.label,
      count: n(h.id),
      status: entry.status,
      share,
      perPerson: div(share, frac(n(h.id))),
      rule: entry.rule,
      blockedBy: entry.blockedBy,
    };
  });

  const total = sum(heirs.map((h) => h.share));
  if (cmp(total, ONE) !== 0) {
    return { kind: "scholar", messages: [`The shares came to ${fracText(total)}, not the whole estate. This case needs a scholar.`] };
  }
  steps.push("Total check: all shares add up to the whole estate (100%).");
  return { kind: "ok", heirs, steps, method };
}

function lcm(a: number, b: number): number {
  let x = a;
  let y = b;
  while (y) [x, y] = [y, x % y];
  return (a / x) * b;
}

export type EstateInput = { estate: number; funeral: number; debts: number; bequest: number; bequestCap: number };

export type EstateResult = { net: number; afterDebts: number; bequestApplied: number; errors: string[]; warnings: string[] };

const MAX_ESTATE = 10_000_000_000;

/** Funeral costs and debts come first, then the bequest up to the cap of what remains, then the heirs. */
export function distributableEstate(i: EstateInput): EstateResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const v = (x: number) => (Number.isFinite(x) ? x : 0);
  if (!Number.isFinite(i.estate) || i.estate <= 0) errors.push("Enter the value of the estate.");
  if (i.estate > MAX_ESTATE) errors.push("The estate value is above Rs 10,00,00,00,000. Check the number of zeros.");
  for (const [label, x] of [["Funeral costs", i.funeral], ["Debts", i.debts], ["Bequest", i.bequest]] as const)
    if (v(x) < 0) errors.push(`${label} cannot be negative.`);
  const afterDebts = v(i.estate) - v(i.funeral) - v(i.debts);
  if (!errors.length && afterDebts <= 0) errors.push("Funeral costs and debts use up the whole estate. Nothing is left to distribute.");
  const cap = Math.max(0, afterDebts) * i.bequestCap;
  let bequestApplied = Math.max(0, v(i.bequest));
  if (bequestApplied > cap + 1e-9) {
    warnings.push(
      `The bequest is above one third of what remains after debts. Only ${Math.floor(cap).toLocaleString("en-IN")} is applied here; anything more needs the adult heirs' consent.`,
    );
    bequestApplied = cap;
  }
  const net = errors.length ? 0 : Math.max(0, afterDebts - bequestApplied);
  return { net, afterDebts: Math.max(0, afterDebts), bequestApplied, errors, warnings };
}

export type PersonAmount = { id: HeirId; label: string; count: number; perPerson: number; total: number };

/** Rupee amounts per person, rounded to the nearest rupee, with the rounding remainder reported. */
export function amountsFor(heirs: HeirShare[], net: number): { rows: PersonAmount[]; remainder: number } {
  const rows = heirs
    .filter((h) => h.status !== "blocked")
    .map((h) => {
      const perPerson = Math.round(net * toNumber(h.perPerson));
      return { id: h.id, label: h.label, count: h.count, perPerson, total: perPerson * h.count };
    });
  const assigned = rows.reduce((s, r) => s + r.total, 0);
  return { rows, remainder: Math.round((net - assigned) * 100) / 100 };
}

export { fracText, toNumber };

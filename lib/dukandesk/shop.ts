/** Rounds money to 2 decimals (avoids 1.005 -> 1.00 float drift). */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* ==========================================================================
   1. DISCOUNT & OFFERS
   ========================================================================== */

export type DiscountStep = { kind: "percent" | "amount"; value: number };

/** Applies discounts one after another (stacked), e.g. 20% then 10% = 28% off, not 30%. */
export function stackedDiscount(price: number, steps: DiscountStep[]) {
  let final = price;
  let floored = false;
  const after: number[] = [];
  for (const s of steps) {
    const raw = s.kind === "percent" ? final * (1 - s.value / 100) : final - s.value;
    if (raw < 0) floored = true;
    final = Math.max(0, raw);
    after.push(final);
  }
  const saved = price - final;
  return {
    final,
    saved,
    effectivePercent: price > 0 ? (saved / price) * 100 : 0,
    after,
    floored,
  };
}

/** Finds original price from a sale price and discount percentage. Returns null if discount >= 100% or invalid. */
export function originalFromSale(salePrice: number, discountPercent: number): { original: number; saved: number } | null {
  if (!Number.isFinite(salePrice) || !Number.isFinite(discountPercent)) return null;
  if (salePrice < 0 || discountPercent < 0 || discountPercent >= 100) return null;
  const original = salePrice / (1 - discountPercent / 100);
  return { original, saved: original - salePrice };
}

/** Finds percentage discount from original price and sale price. Returns null if originalPrice <= 0 or invalid. */
export function discountPercentFromPrices(
  originalPrice: number,
  salePrice: number,
): { saved: number; percent: number } | null {
  if (!Number.isFinite(originalPrice) || !Number.isFinite(salePrice)) return null;
  if (originalPrice <= 0 || salePrice < 0) return null;
  const saved = originalPrice - salePrice;
  return { saved, percent: (saved / originalPrice) * 100 };
}

/** Buy X, get Y free offer across `sets` bundles (e.g. buy 2 get 1 free = 33.33% off per unit). */
export function buyXGetYOffer(unitPrice: number, buyQty: number, getFreeQty: number, sets = 1) {
  const paidUnits = buyQty * sets;
  const totalUnits = (buyQty + getFreeQty) * sets;
  const regularTotal = unitPrice * totalUnits;
  const finalTotal = unitPrice * paidUnits;
  const saved = regularTotal - finalTotal;
  const effectiveUnitPrice = totalUnits > 0 ? finalTotal / totalUnits : 0;
  const effectivePercent = regularTotal > 0 ? (saved / regularTotal) * 100 : 0;
  return {
    paidUnits,
    totalUnits,
    regularTotal,
    finalTotal,
    saved,
    effectiveUnitPrice,
    effectivePercent,
  };
}

/** Buy 1, get 2nd item at `secondOffPercent`% off across `pairs` pairs. */
export function secondItemOffer(unitPrice: number, secondOffPercent: number, pairs = 1) {
  const totalUnits = pairs * 2;
  const regularTotal = unitPrice * totalUnits;
  const pairCost = unitPrice * (1 + (1 - secondOffPercent / 100));
  const finalTotal = pairCost * pairs;
  const saved = regularTotal - finalTotal;
  const effectiveUnitPrice = totalUnits > 0 ? finalTotal / totalUnits : 0;
  const effectivePercent = regularTotal > 0 ? (saved / regularTotal) * 100 : 0;
  return {
    totalUnits,
    regularTotal,
    finalTotal,
    saved,
    effectiveUnitPrice,
    effectivePercent,
  };
}

/** Flat discount when subtotal meets or exceeds `minSpend` (e.g. Rs 500 off above Rs 2,500). */
export function thresholdFlatOffer(unitPrice: number, quantity: number, flatOff: number, minSpend: number) {
  const subtotal = unitPrice * quantity;
  const qualified = subtotal >= minSpend && minSpend >= 0;
  const appliedDiscount = qualified ? Math.min(subtotal, Math.max(0, flatOff)) : 0;
  const finalTotal = subtotal - appliedDiscount;
  const effectiveUnitPrice = quantity > 0 ? finalTotal / quantity : 0;
  const effectivePercent = subtotal > 0 ? (appliedDiscount / subtotal) * 100 : 0;
  const shortfallToQualify = Math.max(0, minSpend - subtotal);
  return {
    subtotal,
    qualified,
    appliedDiscount,
    finalTotal,
    effectiveUnitPrice,
    effectivePercent,
    shortfallToQualify,
  };
}

/** Applies quantity and post-discount sales tax / GST. */
export function applyQuantityAndTax(unitFinalPrice: number, quantity: number, taxPercent: number) {
  const subtotal = unitFinalPrice * quantity;
  const tax = subtotal * (taxPercent / 100);
  return { subtotal, tax, totalWithTax: subtotal + tax };
}

export type DealSpec =
  | { kind: "stacked"; unitPrice: number; quantity: number; steps: DiscountStep[]; taxPercent: number }
  | { kind: "bxgy"; unitPrice: number; buyQty: number; freeQty: number; sets: number; taxPercent: number }
  | { kind: "second"; unitPrice: number; secondOffPercent: number; pairs: number; taxPercent: number }
  | { kind: "threshold"; unitPrice: number; quantity: number; flatOff: number; minSpend: number; taxPercent: number };

export type DealSummary = {
  units: number;
  regularPreTax: number;
  finalPreTax: number;
  savedPreTax: number;
  effectivePercent: number;
  effectiveUnitPreTax: number;
  tax: number;
  totalWithTax: number;
  effectiveUnitWithTax: number;
};

export function evaluateDeal(spec: DealSpec): DealSummary {
  if (spec.kind === "stacked") {
    const d = stackedDiscount(spec.unitPrice, spec.steps);
    const t = applyQuantityAndTax(d.final, spec.quantity, spec.taxPercent);
    const regularPreTax = spec.unitPrice * spec.quantity;
    return {
      units: spec.quantity,
      regularPreTax,
      finalPreTax: t.subtotal,
      savedPreTax: regularPreTax - t.subtotal,
      effectivePercent: d.effectivePercent,
      effectiveUnitPreTax: d.final,
      tax: t.tax,
      totalWithTax: t.totalWithTax,
      effectiveUnitWithTax: spec.quantity > 0 ? t.totalWithTax / spec.quantity : 0,
    };
  }
  if (spec.kind === "bxgy") {
    const o = buyXGetYOffer(spec.unitPrice, spec.buyQty, spec.freeQty, spec.sets);
    const tax = o.finalTotal * (spec.taxPercent / 100);
    const totalWithTax = o.finalTotal + tax;
    return {
      units: o.totalUnits,
      regularPreTax: o.regularTotal,
      finalPreTax: o.finalTotal,
      savedPreTax: o.saved,
      effectivePercent: o.effectivePercent,
      effectiveUnitPreTax: o.effectiveUnitPrice,
      tax,
      totalWithTax,
      effectiveUnitWithTax: o.totalUnits > 0 ? totalWithTax / o.totalUnits : 0,
    };
  }
  if (spec.kind === "second") {
    const o = secondItemOffer(spec.unitPrice, spec.secondOffPercent, spec.pairs);
    const tax = o.finalTotal * (spec.taxPercent / 100);
    const totalWithTax = o.finalTotal + tax;
    return {
      units: o.totalUnits,
      regularPreTax: o.regularTotal,
      finalPreTax: o.finalTotal,
      savedPreTax: o.saved,
      effectivePercent: o.effectivePercent,
      effectiveUnitPreTax: o.effectiveUnitPrice,
      tax,
      totalWithTax,
      effectiveUnitWithTax: o.totalUnits > 0 ? totalWithTax / o.totalUnits : 0,
    };
  }
  const o = thresholdFlatOffer(spec.unitPrice, spec.quantity, spec.flatOff, spec.minSpend);
  const tax = o.finalTotal * (spec.taxPercent / 100);
  const totalWithTax = o.finalTotal + tax;
  return {
    units: spec.quantity,
    regularPreTax: o.subtotal,
    finalPreTax: o.finalTotal,
    savedPreTax: o.appliedDiscount,
    effectivePercent: o.effectivePercent,
    effectiveUnitPreTax: o.effectiveUnitPrice,
    tax,
    totalWithTax,
    effectiveUnitWithTax: spec.quantity > 0 ? totalWithTax / spec.quantity : 0,
  };
}

export function compareDeals(specA: DealSpec, specB: DealSpec) {
  const a = evaluateDeal(specA);
  const b = evaluateDeal(specB);
  const diff = a.effectiveUnitWithTax - b.effectiveUnitWithTax;
  const winner: "a" | "b" | "tie" = Math.abs(diff) < 1e-6 ? "tie" : diff < 0 ? "a" : "b";
  return {
    a,
    b,
    winner,
    perUnitDiff: Math.abs(diff),
    totalDiff: Math.abs(a.totalWithTax - b.totalWithTax),
  };
}

/* ==========================================================================
   2. SALES TAX / GST
   ========================================================================== */

export type TaxRounding = "0.01" | "1" | "none";

export function roundTaxValue(n: number, rounding: TaxRounding): number {
  if (rounding === "0.01") return round2(n);
  if (rounding === "1") return Math.round(n + Number.EPSILON);
  return n;
}

/** Adds tax to a net amount, or takes it out of a gross (tax-inclusive) amount. */
export function salesTax(amount: number, ratePercent: number, mode: "add" | "remove") {
  const r = ratePercent / 100;
  const net = mode === "add" ? amount : amount / (1 + r);
  const gross = mode === "add" ? amount * (1 + r) : amount;
  return { net, tax: gross - net, gross };
}

export type TaxCalcResult = {
  net: number;
  tax: number;
  furtherTax: number;
  gross: number;
  totalPayable: number;
  cgst: number;
  sgst: number;
};

/** Full GST / sales tax calculation with rounding, CGST/SGST 50/50 split, and optional further tax. */
export function calculateSalesTax(
  amount: number,
  ratePercent: number,
  mode: "add" | "remove",
  opts: { rounding?: TaxRounding; furtherTaxPercent?: number } = {},
): TaxCalcResult | null {
  const rounding = opts.rounding ?? "0.01";
  const furtherPct = opts.furtherTaxPercent ?? 0;
  if (!Number.isFinite(amount) || !Number.isFinite(ratePercent) || !Number.isFinite(furtherPct)) return null;
  if (amount < 0 || furtherPct < 0) return null;
  if (mode === "add" && ratePercent < 0) return null;
  if (mode === "remove" && ratePercent + furtherPct <= -100) return null;
  if (mode === "remove" && ratePercent <= -100) return null;

  const splitRound = rounding === "none" ? "0.01" : rounding;

  if (mode === "add") {
    const net = roundTaxValue(amount, rounding);
    const tax = roundTaxValue(net * (ratePercent / 100), rounding);
    const furtherTax = roundTaxValue(net * (furtherPct / 100), rounding);
    const gross = roundTaxValue(net + tax, rounding);
    const totalPayable = roundTaxValue(net + tax + furtherTax, rounding);
    const cgst = roundTaxValue(tax / 2, splitRound);
    const sgst = roundTaxValue(tax - cgst, splitRound);
    return { net, tax, furtherTax, gross, totalPayable, cgst, sgst };
  }

  const combinedRate = (ratePercent + furtherPct) / 100;
  const rawNet = amount / (1 + combinedRate);
  const net = roundTaxValue(rawNet, rounding);
  if (furtherPct === 0) {
    const tax = roundTaxValue(amount - net, rounding);
    const cgst = roundTaxValue(tax / 2, splitRound);
    const sgst = roundTaxValue(tax - cgst, splitRound);
    return { net, tax, furtherTax: 0, gross: amount, totalPayable: amount, cgst, sgst };
  }

  const tax = roundTaxValue(net * (ratePercent / 100), rounding);
  const furtherTax = roundTaxValue(Math.max(0, amount - net - tax), rounding);
  const gross = roundTaxValue(net + tax, rounding);
  const cgst = roundTaxValue(tax / 2, splitRound);
  const sgst = roundTaxValue(tax - cgst, splitRound);
  return { net, tax, furtherTax, gross, totalPayable: amount, cgst, sgst };
}

export type TaxLineInput = {
  label: string;
  quantity: number;
  unitAmount: number;
  ratePercent: number;
  furtherTaxPercent?: number;
};

export type TaxRateGroup = {
  ratePercent: number;
  lineCount: number;
  net: number;
  tax: number;
  furtherTax: number;
  gross: number;
  totalPayable: number;
};

export function multiLineSalesTax(
  lines: TaxLineInput[],
  mode: "add" | "remove",
  rounding: TaxRounding = "0.01",
) {
  const computed = lines.map((line) => {
    const lineAmount = line.quantity * line.unitAmount;
    const res = calculateSalesTax(lineAmount, line.ratePercent, mode, {
      rounding,
      furtherTaxPercent: line.furtherTaxPercent ?? 0,
    });
    return {
      label: line.label,
      quantity: line.quantity,
      unitAmount: line.unitAmount,
      ratePercent: line.ratePercent,
      furtherTaxPercent: line.furtherTaxPercent ?? 0,
      result: res,
    };
  });

  const groupMap = new Map<number, TaxRateGroup>();
  let totalNet = 0;
  let totalTax = 0;
  let totalFurtherTax = 0;
  let totalGross = 0;
  let totalPayable = 0;

  for (const item of computed) {
    if (!item.result) continue;
    const r = item.result;
    totalNet = roundTaxValue(totalNet + r.net, rounding);
    totalTax = roundTaxValue(totalTax + r.tax, rounding);
    totalFurtherTax = roundTaxValue(totalFurtherTax + r.furtherTax, rounding);
    totalGross = roundTaxValue(totalGross + r.gross, rounding);
    totalPayable = roundTaxValue(totalPayable + r.totalPayable, rounding);

    const existing = groupMap.get(item.ratePercent);
    if (existing) {
      existing.lineCount += 1;
      existing.net = roundTaxValue(existing.net + r.net, rounding);
      existing.tax = roundTaxValue(existing.tax + r.tax, rounding);
      existing.furtherTax = roundTaxValue(existing.furtherTax + r.furtherTax, rounding);
      existing.gross = roundTaxValue(existing.gross + r.gross, rounding);
      existing.totalPayable = roundTaxValue(existing.totalPayable + r.totalPayable, rounding);
    } else {
      groupMap.set(item.ratePercent, {
        ratePercent: item.ratePercent,
        lineCount: 1,
        net: r.net,
        tax: r.tax,
        furtherTax: r.furtherTax,
        gross: r.gross,
        totalPayable: r.totalPayable,
      });
    }
  }

  const rateSummary = Array.from(groupMap.values()).sort((a, b) => a.ratePercent - b.ratePercent);
  return {
    lines: computed,
    totals: { net: totalNet, tax: totalTax, furtherTax: totalFurtherTax, gross: totalGross, totalPayable },
    rateSummary,
  };
}

export function buildMakeBillsUrl(
  lines: { description: string; quantity: number; price: number; tax: number }[],
  currency = "PKR",
): string {
  const payload = encodeURIComponent(JSON.stringify(lines));
  return `https://make-bills.netlify.app/?currency=${encodeURIComponent(currency)}&lines=${payload}`;
}

/* ==========================================================================
   3. BILL SPLITTER & SETTLE-UP
   ========================================================================== */

export type Expense = { payer: number; amount: number; among: number[] };
export type Transfer = { from: number; to: number; amount: number };

/** Net balance per person (positive = is owed). Each expense is split equally among `among`. Works in cents. */
export function balances(people: number, expenses: Expense[]): number[] {
  const cents = new Array<number>(people).fill(0);
  for (const e of expenses) {
    const among = e.among.filter((p) => p >= 0 && p < people);
    if (!among.length || !(e.amount > 0)) continue;
    const total = Math.round(e.amount * 100);
    const share = Math.floor(total / among.length);
    let rest = total - share * among.length; // leftover cents go to the first people in the list
    cents[e.payer] += total;
    for (const p of among) cents[p] -= share + (rest-- > 0 ? 1 : 0);
  }
  return cents.map((c) => c / 100);
}

/**
 * Settle-up transfers: repeatedly pays the biggest debtor into the biggest creditor.
 * Greedy gives at most n-1 transfers; cents-safe.
 */
export function settle(bal: number[]): Transfer[] {
  const c = bal.map((b) => Math.round(b * 100));
  const out: Transfer[] = [];
  for (;;) {
    let debtor = -1;
    let creditor = -1;
    c.forEach((v, i) => {
      if (v < 0 && (debtor < 0 || v < c[debtor])) debtor = i;
      if (v > 0 && (creditor < 0 || v > c[creditor])) creditor = i;
    });
    if (debtor < 0 || creditor < 0) return out;
    const amt = Math.min(-c[debtor], c[creditor]);
    c[debtor] += amt;
    c[creditor] -= amt;
    out.push({ from: debtor, to: creditor, amount: amt / 100 });
  }
}

/**
 * Largest-remainder cents distribution across positive weights.
 * Guarantees the returned integer array sums strictly to `totalCents`.
 */
export function allocateCentsByWeights(totalCents: number, weights: number[]): number[] {
  const n = weights.length;
  const out = new Array<number>(n).fill(0);
  if (totalCents === 0 || n === 0) return out;
  const sumWeights = weights.reduce((a, w) => a + (w > 0 ? w : 0), 0);
  if (sumWeights <= 0) return out;

  const exact = weights.map((w) => (w > 0 ? (totalCents * w) / sumWeights : 0));
  const floored = exact.map((x) => Math.floor(x));
  let remainder = totalCents - floored.reduce((a, b) => a + b, 0);

  const ranked = exact
    .map((x, i) => ({ i, frac: x - floored[i], w: weights[i] }))
    .filter((r) => r.w > 0)
    .sort((a, b) => b.frac - a.frac || a.i - b.i);

  for (let k = 0; k < ranked.length && remainder > 0; k++) {
    floored[ranked[k].i] += 1;
    remainder -= 1;
  }
  return floored;
}

export type SplitMethod = "equal" | "shares" | "percent" | "exact" | "itemised";

export type ItemisedRow = {
  label: string;
  amount: number;
  among: number[];
};

export type RichExpense = {
  label: string;
  payer: number;
  amount: number;
  rateToBase?: number;
  splitType: SplitMethod;
  among?: number[];
  shares?: number[];
  percents?: number[];
  exactAmounts?: number[];
  items?: ItemisedRow[];
  taxValue?: number;
  tipValue?: number;
  taxTipMode?: "percent" | "amount";
};

export type RecordedPayment = {
  from: number;
  to: number;
  amount: number;
};

export type RichSplitOutput = {
  paidBase: number[];
  shareBase: number[];
  balancesBeforePayments: number[];
  balancesAfterPayments: number[];
  transfers: Transfer[];
  totalSpentBase: number;
  errors: string[];
  /** [payer][consumer] in base currency: who paid for whom. */
  matrixBase: number[][];
  /** Base-currency total of each input expense (0 when the expense was skipped for an error). */
  expenseTotalsBase: number[];
};

/**
 * Computes multi-currency, multi-method group balances and remaining transfers after recorded payments.
 * All calculations run in integer base-currency cents.
 */
export function computeRichBalances(
  peopleCount: number,
  expenses: RichExpense[],
  recordedPayments: RecordedPayment[] = [],
): RichSplitOutput {
  const paidCents = new Array<number>(peopleCount).fill(0);
  const shareCents = new Array<number>(peopleCount).fill(0);
  const errors: string[] = [];
  // matrixCents[payer][consumer]: how much of what the payer paid was consumed by each person.
  const matrixCents = Array.from({ length: peopleCount }, () => new Array<number>(peopleCount).fill(0));
  const expenseTotalsCents = new Array<number>(expenses.length).fill(0);
  const addShares = (expenseIdx: number, payer: number, alloc: number[]) => {
    for (let p = 0; p < peopleCount; p++) {
      shareCents[p] += alloc[p];
      matrixCents[payer][p] += alloc[p];
      expenseTotalsCents[expenseIdx] += alloc[p];
    }
  };

  for (let idx = 0; idx < expenses.length; idx++) {
    const e = expenses[idx];
    const tag = e.label.trim() || `Expense ${idx + 1}`;
    const fx = e.rateToBase ?? 1;
    if (!(fx > 0) || !Number.isFinite(fx)) {
      errors.push(`${tag}: exchange rate must be greater than 0.`);
      continue;
    }
    if (e.payer < 0 || e.payer >= peopleCount) {
      errors.push(`${tag}: choose a valid payer.`);
      continue;
    }

    if (e.splitType === "itemised") {
      const items = e.items ?? [];
      if (!items.length) {
        errors.push(`${tag}: add at least one item.`);
        continue;
      }
      const subtotalPerPerson = new Array<number>(peopleCount).fill(0);
      let subtotalCents = 0;
      let itemBad = false;

      for (let j = 0; j < items.length; j++) {
        const it = items[j];
        const validAmong = it.among.filter((p) => p >= 0 && p < peopleCount);
        if (!validAmong.length) {
          errors.push(`${tag} (item ${j + 1}): assign at least one person.`);
          itemBad = true;
          continue;
        }
        if (!(it.amount >= 0) || !Number.isFinite(it.amount)) {
          errors.push(`${tag} (item ${j + 1}): enter an amount of 0 or more.`);
          itemBad = true;
          continue;
        }
        const itemCents = Math.round(it.amount * fx * 100);
        subtotalCents += itemCents;
        const alloc = allocateCentsByWeights(
          itemCents,
          new Array<number>(peopleCount).fill(0).map((_, p) => (validAmong.includes(p) ? 1 : 0)),
        );
        for (let p = 0; p < peopleCount; p++) subtotalPerPerson[p] += alloc[p];
      }
      if (itemBad) continue;

      const taxRaw = e.taxValue ?? 0;
      const tipRaw = e.tipValue ?? 0;
      if (taxRaw < 0 || tipRaw < 0 || !Number.isFinite(taxRaw) || !Number.isFinite(tipRaw)) {
        errors.push(`${tag}: tax and tip must be 0 or more.`);
        continue;
      }
      const taxCents =
        e.taxTipMode === "percent"
          ? Math.round((subtotalCents * taxRaw) / 100)
          : Math.round(taxRaw * fx * 100);
      const tipCents =
        e.taxTipMode === "percent"
          ? Math.round((subtotalCents * tipRaw) / 100)
          : Math.round(tipRaw * fx * 100);

      const extrasCents = taxCents + tipCents;
      const totalCents = subtotalCents + extrasCents;
      if (totalCents === 0) continue;

      const extraAlloc =
        subtotalCents > 0
          ? allocateCentsByWeights(extrasCents, subtotalPerPerson)
          : new Array<number>(peopleCount).fill(0);

      paidCents[e.payer] += totalCents;
      addShares(
        idx,
        e.payer,
        subtotalPerPerson.map((c, p) => c + extraAlloc[p]),
      );
      continue;
    }

    if (!(e.amount >= 0) || !Number.isFinite(e.amount)) {
      errors.push(`${tag}: enter an amount of 0 or more.`);
      continue;
    }
    const totalCents = Math.round(e.amount * fx * 100);
    if (totalCents === 0) continue;

    if (e.splitType === "equal") {
      const validAmong = (e.among ?? []).filter((p) => p >= 0 && p < peopleCount);
      if (!validAmong.length) {
        errors.push(`${tag}: tick at least one person to split with.`);
        continue;
      }
      const weights = new Array<number>(peopleCount).fill(0).map((_, p) => (validAmong.includes(p) ? 1 : 0));
      const alloc = allocateCentsByWeights(totalCents, weights);
      paidCents[e.payer] += totalCents;
      addShares(idx, e.payer, alloc);
    } else if (e.splitType === "shares") {
      const weights = new Array<number>(peopleCount).fill(0).map((_, p) => Math.max(0, e.shares?.[p] ?? 0));
      const sumW = weights.reduce((a, b) => a + b, 0);
      if (!(sumW > 0)) {
        errors.push(`${tag}: enter at least one positive share.`);
        continue;
      }
      const alloc = allocateCentsByWeights(totalCents, weights);
      paidCents[e.payer] += totalCents;
      addShares(idx, e.payer, alloc);
    } else if (e.splitType === "percent") {
      const pcts = new Array<number>(peopleCount).fill(0).map((_, p) => e.percents?.[p] ?? 0);
      if (pcts.some((v) => v < 0 || !Number.isFinite(v))) {
        errors.push(`${tag}: percentages must be 0 or more.`);
        continue;
      }
      const sumPct = pcts.reduce((a, b) => a + b, 0);
      if (Math.abs(sumPct - 100) > 0.05) {
        errors.push(`${tag}: percentages must add up to 100% (currently ${round2(sumPct)}%).`);
        continue;
      }
      const alloc = allocateCentsByWeights(totalCents, pcts);
      paidCents[e.payer] += totalCents;
      addShares(idx, e.payer, alloc);
    } else if (e.splitType === "exact") {
      const exactVals = new Array<number>(peopleCount).fill(0).map((_, p) => e.exactAmounts?.[p] ?? 0);
      if (exactVals.some((v) => v < 0 || !Number.isFinite(v))) {
        errors.push(`${tag}: exact amounts must be 0 or more.`);
        continue;
      }
      const exactSum = exactVals.reduce((a, b) => a + b, 0);
      if (Math.abs(exactSum - e.amount) > 0.02) {
        errors.push(`${tag}: exact shares (${round2(exactSum)}) must equal expense total (${round2(e.amount)}).`);
        continue;
      }
      const exactCentsWeights = exactVals.map((v) => Math.round(v * fx * 100));
      const alloc = allocateCentsByWeights(totalCents, exactCentsWeights);
      paidCents[e.payer] += totalCents;
      addShares(idx, e.payer, alloc);
    }
  }

  const netBeforeCents = paidCents.map((p, i) => p - shareCents[i]);
  const netAfterCents = [...netBeforeCents];
  for (const pay of recordedPayments) {
    if (pay.from < 0 || pay.from >= peopleCount || pay.to < 0 || pay.to >= peopleCount) continue;
    if (pay.from === pay.to || !(pay.amount > 0) || !Number.isFinite(pay.amount)) continue;
    const c = Math.round(pay.amount * 100);
    netAfterCents[pay.from] += c;
    netAfterCents[pay.to] -= c;
  }

  const balancesAfterPayments = netAfterCents.map((c) => c / 100);
  const transfers = settle(balancesAfterPayments);

  return {
    paidBase: paidCents.map((c) => c / 100),
    shareBase: shareCents.map((c) => c / 100),
    balancesBeforePayments: netBeforeCents.map((c) => c / 100),
    balancesAfterPayments,
    transfers,
    totalSpentBase: paidCents.reduce((a, b) => a + b, 0) / 100,
    errors,
    matrixBase: matrixCents.map((row) => row.map((c) => c / 100)),
    expenseTotalsBase: expenseTotalsCents.map((c) => c / 100),
  };
}

export function quickSplitBill(opts: {
  amount: number;
  taxPercent: number;
  tipPercent: number;
  tipOnPreTax: boolean;
  people: number;
}) {
  const { amount, taxPercent, tipPercent, tipOnPreTax, people } = opts;
  const tax = amount * (taxPercent / 100);
  const tipBase = tipOnPreTax ? amount : amount + tax;
  const tip = tipBase * (tipPercent / 100);
  const total = amount + tax + tip;
  const perPerson = people > 0 ? total / people : 0;
  const tipPerPerson = people > 0 ? tip / people : 0;
  const roundedUpPerPerson = Math.ceil(perPerson);
  return {
    subtotal: amount,
    tax,
    tip,
    total,
    perPerson,
    tipPerPerson,
    roundedUpPerPerson,
  };
}

export function formatWhatsAppSummary(opts: {
  groupName: string;
  currency: string;
  people: string[];
  totalSpent: number;
  transfers: Transfer[];
  settledCount?: number;
  /** Raast ID or IBAN per person (same order as people); shown next to the person who receives money. */
  payIds?: (string | undefined)[];
}): string {
  const lines: string[] = [];
  lines.push(`*${opts.groupName || "Group Expense Split"}* (${opts.currency})`);
  lines.push(`People: ${opts.people.join(", ")}`);
  lines.push(`Total spent: ${opts.currency} ${round2(opts.totalSpent).toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
  if (opts.settledCount && opts.settledCount > 0) {
    lines.push(`Recorded settlements: ${opts.settledCount}`);
  }
  lines.push("");
  if (opts.transfers.length === 0) {
    lines.push("Everyone is settled up.");
  } else {
    lines.push("*To settle up:*");
    for (const t of opts.transfers) {
      const from = opts.people[t.from] ?? `Person ${t.from + 1}`;
      const to = opts.people[t.to] ?? `Person ${t.to + 1}`;
      const payId = opts.payIds?.[t.to]?.trim();
      lines.push(
        `- ${from} pays ${to}: ${opts.currency} ${round2(t.amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}${payId ? ` (send to ${payId})` : ""}`,
      );
    }
  }
  return lines.join("\n");
}

/* ==========================================================================
   4. UNIT PRICE COMPARISON
   ========================================================================== */

export type UnitGroup =
  | "weight"
  | "volume"
  | "length"
  | "area"
  | "count"
  | "rolls"
  | "sheets"
  | "washes"
  | "tablets"
  | "uses";

export type UnitDef = {
  group: UnitGroup;
  factor: number;
  label: string;
};

/** Units grouped by what they measure; factor converts to the base unit (g, ml, m, sq ft, piece, etc.). */
export const UNITS: Record<string, UnitDef> = {
  mg: { group: "weight", factor: 0.001, label: "mg (milligram)" },
  g: { group: "weight", factor: 1, label: "g (gram)" },
  kg: { group: "weight", factor: 1000, label: "kg (kilogram)" },
  oz: { group: "weight", factor: 28.349523125, label: "oz (ounce)" },
  lb: { group: "weight", factor: 453.59237, label: "lb (pound)" },
  seer: { group: "weight", factor: 933.105, label: "seer (standard 933 g)" },
  maund: { group: "weight", factor: 37324.2, label: "maund (standard 37.32 kg)" },
  "maund (40kg)": { group: "weight", factor: 40000, label: "maund (market 40 kg)" },
  ml: { group: "volume", factor: 1, label: "ml (millilitre)" },
  cl: { group: "volume", factor: 10, label: "cl (centilitre)" },
  l: { group: "volume", factor: 1000, label: "l (litre)" },
  "fl oz": { group: "volume", factor: 29.5735295625, label: "fl oz (US fluid oz)" },
  gal: { group: "volume", factor: 3785.411784, label: "gal (US gallon)" },
  cm: { group: "length", factor: 0.01, label: "cm (centimetre)" },
  m: { group: "length", factor: 1, label: "m (metre)" },
  ft: { group: "length", factor: 0.3048, label: "ft (foot)" },
  yd: { group: "length", factor: 0.9144, label: "yd (yard)" },
  "sq ft": { group: "area", factor: 1, label: "sq ft (square foot)" },
  "sq m": { group: "area", factor: 10.7639104167, label: "sq m (square metre)" },
  piece: { group: "count", factor: 1, label: "piece" },
  dozen: { group: "count", factor: 12, label: "dozen (12)" },
  roll: { group: "rolls", factor: 1, label: "roll" },
  sheet: { group: "sheets", factor: 1, label: "sheet" },
  wash: { group: "washes", factor: 1, label: "wash (detergent load)" },
  tablet: { group: "tablets", factor: 1, label: "tablet / capsule" },
  use: { group: "uses", factor: 1, label: "use / serving" },
};

export const UNIT_DISPLAY: Record<UnitGroup, { normalLabel: string; normalFactor: number; altLabel?: string; altFactor?: number }> = {
  weight: { normalLabel: "per kg", normalFactor: 1000, altLabel: "per 100 g", altFactor: 100 },
  volume: { normalLabel: "per litre", normalFactor: 1000, altLabel: "per 100 ml", altFactor: 100 },
  length: { normalLabel: "per m", normalFactor: 1 },
  area: { normalLabel: "per sq ft", normalFactor: 1 },
  count: { normalLabel: "per piece", normalFactor: 1 },
  rolls: { normalLabel: "per roll", normalFactor: 1 },
  sheets: { normalLabel: "per 100 sheets", normalFactor: 100 },
  washes: { normalLabel: "per wash", normalFactor: 1 },
  tablets: { normalLabel: "per tablet", normalFactor: 1 },
  uses: { normalLabel: "per use", normalFactor: 1 },
};

/** Price per 1 base unit (per g, per ml, per m, per sq ft, or per piece). */
export function unitPrice(price: number, quantity: number, unit: string): number {
  const def = UNITS[unit];
  if (!def) return NaN;
  return price / (quantity * def.factor);
}

/** Multipack + free extra calculation (e.g. 3 x 500 g with +20% free). */
export function effectivePackUnitPrice(opts: {
  price: number;
  packCount: number;
  sizePerPack: number;
  unit: string;
  bonusPercent?: number;
}) {
  const def = UNITS[opts.unit];
  if (!def) return null;
  const bonus = opts.bonusPercent ?? 0;
  if (opts.price < 0 || opts.packCount <= 0 || opts.sizePerPack <= 0 || bonus < 0) return null;
  const totalQuantity = opts.packCount * opts.sizePerPack * (1 + bonus / 100);
  const totalBaseUnits = totalQuantity * def.factor;
  const perBaseUnit = opts.price / totalBaseUnits;
  return {
    group: def.group,
    totalQuantity,
    totalBaseUnits,
    perBaseUnit,
  };
}

/** Parses quick pack strings like "3 x 500 g + 20% free" or "2x1.5l". */
export function parsePackExpression(input: string): {
  packCount: number;
  sizePerPack: number;
  unit: string | null;
  bonusPercent: number;
} | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;
  let bonusPercent = 0;
  const bonusMatch = trimmed.match(/\+\s*(\d+(?:\.\d+)?)\s*%/);
  if (bonusMatch) bonusPercent = Number(bonusMatch[1]);
  const main = trimmed.replace(/\+\s*\d+(?:\.\d+)?\s*%.*$/, "").trim();

  const multi = main.match(/^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*([a-z0-9()\s]*)$/);
  if (multi) {
    const unitRaw = multi[3].trim();
    return {
      packCount: Number(multi[1]),
      sizePerPack: Number(multi[2]),
      unit: unitRaw && UNITS[unitRaw] ? unitRaw : null,
      bonusPercent,
    };
  }
  const single = main.match(/^(\d+(?:\.\d+)?)\s*([a-z0-9()\s]*)$/);
  if (single) {
    const unitRaw = single[2].trim();
    return {
      packCount: 1,
      sizePerPack: Number(single[1]),
      unit: unitRaw && UNITS[unitRaw] ? unitRaw : null,
      bonusPercent,
    };
  }
  return null;
}

/* ==========================================================================
   5. CASH COUNTER
   ========================================================================== */

/** Total value of counted notes/coins using integer cents arithmetic (no float drift). */
export function cashTotal(rows: { denomination: number; count: number }[]) {
  let totalCents = 0;
  let pieces = 0;
  for (const r of rows) {
    const denomCents = Math.round(r.denomination * 100);
    totalCents += denomCents * r.count;
    pieces += r.count;
  }
  return { total: totalCents / 100, pieces };
}

/** Reconciles counted cash against an expected till balance in integer cents. */
export function reconcileTill(countedTotal: number, expectedTotal: number) {
  const countedCents = Math.round(countedTotal * 100);
  const expectedCents = Math.round(expectedTotal * 100);
  const diffCents = countedCents - expectedCents;
  const status: "exact" | "over" | "short" = diffCents === 0 ? "exact" : diffCents > 0 ? "over" : "short";
  return {
    difference: diffCents / 100,
    absDifference: Math.abs(diffCents) / 100,
    status,
  };
}

// Wedding planner extras: salami ledger, jahez checklist, vendor quotes, per-side cost split,
// countdown and storage migration. Pure functions; amounts are whatever the family types.

import { eventGuestCount, lineEffectiveTotal, lineBalanceDue, parseEventBudget, type EventBudgetLine, type EventBudgetState, type WeddingEvent } from "./life.ts";

export type Side = "bride" | "groom" | "shared";

export type GiftEntry = { id: string; eventId: string; giver: string; side: Side; amount: number; note: string };
export type JahezStatus = "planned" | "bought" | "given";
export type JahezItem = { id: string; item: string; status: JahezStatus; estCost: number; note: string };
export type VendorQuote = { vendor: string; amount: number };
/** Up to 3 quotes per budget line (a line is one category of one event). */
export type QuoteSet = { lineId: string; quotes: VendorQuote[] };

export type WeddingPlan = EventBudgetState & {
  gifts?: GiftEntry[];
  jahez?: JahezItem[];
  quotes?: QuoteSet[];
  /** Share of shared guests counted for the bride's side, per event id, in percent. Default 50. */
  sharedBridePct?: Record<string, number>;
};

export const MAX_QUOTES = 3;
export const NEW_KEY = "moneycalc:wedding:v1";
export const OLD_V2_KEY = "event-budget.v2";
export const OLD_V1_KEY = "event-budget.v1";

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : v === undefined || v === null ? "" : String(v));
const objs = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [];

/** Parses a saved or shared plan: the base budget through parseEventBudget plus the extras. */
export function parseWeddingPlan(text: string | null): WeddingPlan | null {
  const base = parseEventBudget(text);
  if (!base || !text) return base;
  let raw: Record<string, unknown> = {};
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data === "object" && data !== null && !Array.isArray(data)) raw = data as Record<string, unknown>;
  } catch {
    return base;
  }
  const sides: Side[] = ["bride", "groom", "shared"];
  const statuses: JahezStatus[] = ["planned", "bought", "given"];
  const plan: WeddingPlan = { ...base };
  plan.gifts = objs(raw.gifts).map((g, i) => ({
    id: str(g.id) || `g-${i + 1}`,
    eventId: str(g.eventId) || base.events[0].id,
    giver: str(g.giver),
    side: sides.includes(g.side as Side) ? (g.side as Side) : "shared",
    amount: Math.max(0, n(g.amount)),
    note: str(g.note),
  }));
  plan.jahez = objs(raw.jahez).map((j, i) => ({
    id: str(j.id) || `j-${i + 1}`,
    item: str(j.item),
    status: statuses.includes(j.status as JahezStatus) ? (j.status as JahezStatus) : "planned",
    estCost: Math.max(0, n(j.estCost)),
    note: str(j.note),
  }));
  plan.quotes = objs(raw.quotes).map((q) => ({
    lineId: str(q.lineId),
    quotes: objs(q.quotes)
      .slice(0, MAX_QUOTES)
      .map((x) => ({ vendor: str(x.vendor), amount: Math.max(0, n(x.amount)) })),
  }));
  const pct: Record<string, number> = {};
  if (typeof raw.sharedBridePct === "object" && raw.sharedBridePct !== null) {
    for (const [k, v] of Object.entries(raw.sharedBridePct as Record<string, unknown>)) pct[k] = Math.min(100, Math.max(0, n(v)));
  }
  plan.sharedBridePct = pct;
  return plan;
}

/** One-time migration: the new key wins; otherwise the old v2 key, then the old v1 key. */
export function readPlanFromStorage(get: (key: string) => string | null): { plan: WeddingPlan | null; from: string | null } {
  for (const key of [NEW_KEY, OLD_V2_KEY, OLD_V1_KEY]) {
    const plan = parseWeddingPlan(get(key));
    if (plan) return { plan, from: key };
  }
  return { plan: null, from: null };
}

// ---------------------------------------------------------------- salami and gifts

export function giftTotals(plan: WeddingPlan) {
  const gifts = plan.gifts ?? [];
  const bySide = { bride: 0, groom: 0, shared: 0 };
  const byEvent = new Map<string, number>();
  let total = 0;
  for (const g of gifts) {
    const a = Math.max(0, g.amount);
    total += a;
    bySide[g.side] += a;
    byEvent.set(g.eventId, (byEvent.get(g.eventId) ?? 0) + a);
  }
  return { total, bySide, byEvent };
}

// ---------------------------------------------------------------- jahez checklist

export function jahezSummary(items: JahezItem[]) {
  const count = { planned: 0, bought: 0, given: 0 };
  let estTotal = 0;
  let estRemaining = 0;
  for (const it of items) {
    count[it.status]++;
    const c = Math.max(0, it.estCost);
    estTotal += c;
    if (it.status === "planned") estRemaining += c;
  }
  return { count, estTotal, estRemaining, total: items.length };
}

// ---------------------------------------------------------------- vendor quotes

/** Lowest quote with an amount above zero, or null. */
export function cheapestQuote(quotes: VendorQuote[]): { index: number; quote: VendorQuote } | null {
  let best: { index: number; quote: VendorQuote } | null = null;
  quotes.forEach((q, index) => {
    if (q.amount > 0 && (!best || q.amount < best.quote.amount)) best = { index, quote: q };
  });
  return best;
}

/** Writes the chosen quote into its line: vendor name and planned amount (catering sync is turned off). */
export function pickQuote(plan: WeddingPlan, lineId: string, index: number): WeddingPlan {
  const set = plan.quotes?.find((q) => q.lineId === lineId);
  const q = set?.quotes[index];
  if (!q) return plan;
  return {
    ...plan,
    lines: plan.lines.map((l) => (l.id === lineId ? { ...l, vendor: q.vendor.trim() || l.vendor, planned: q.amount, linkedToCatering: false } : l)),
  };
}

// ---------------------------------------------------------------- per-side cost split

export type SideSplit = { eventId: string; name: string; total: number; bride: number; groom: number; bridePct: number };

/**
 * Splits each event's cost (actual if entered, otherwise planned, refunds count as negative)
 * between the bride's and the groom's family in proportion to guests:
 * bride share = (bride guests + shared guests x sharedBridePct) / all guests.
 * With no guests, the event is split evenly.
 */
export function sideSplit(plan: WeddingPlan): SideSplit[] {
  return plan.events.map((ev: WeddingEvent) => {
    const total = plan.lines.filter((l) => l.eventId === ev.id).reduce((s, l: EventBudgetLine) => s + lineEffectiveTotal(l), 0);
    const guests = eventGuestCount(ev);
    const pct = plan.sharedBridePct?.[ev.id] ?? 50;
    const brideHeads = Math.max(0, ev.brideGuests) + (Math.max(0, ev.sharedGuests) * pct) / 100;
    const share = guests > 0 ? brideHeads / guests : 0.5;
    const bride = Math.round(total * share);
    return { eventId: ev.id, name: ev.name, total, bride, groom: total - bride, bridePct: share * 100 };
  });
}

// ---------------------------------------------------------------- countdown

const DAY = 86400000;
const dayNum = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY : NaN;
};

/** Days from today to each dated event, and balances due within the next `windowDays` days (overdue included). */
export function countdown(plan: WeddingPlan, todayIso: string, windowDays = 7) {
  const t = dayNum(todayIso);
  const events = plan.events
    .filter((e) => Number.isFinite(dayNum(e.date)))
    .map((e) => ({ id: e.id, name: e.name, date: e.date, days: dayNum(e.date) - t }))
    .sort((a, b) => a.days - b.days);
  const names = new Map(plan.events.map((e) => [e.id, e.name]));
  const due = plan.lines
    .filter((l) => !l.isRefund && lineBalanceDue(l) > 0 && Number.isFinite(dayNum(l.dueDate)))
    .map((l) => ({ id: l.id, name: l.name, eventName: names.get(l.eventId) ?? "", vendor: l.vendor, date: l.dueDate, days: dayNum(l.dueDate) - t, balance: lineBalanceDue(l) }))
    .filter((d) => d.days <= windowDays)
    .sort((a, b) => a.days - b.days);
  return { events, due, dueTotal: due.reduce((s, d) => s + d.balance, 0) };
}

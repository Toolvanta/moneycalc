import { test } from "node:test";
import assert from "node:assert/strict";
import { cheapestQuote, countdown, giftTotals, jahezSummary, parseWeddingPlan, pickQuote, readPlanFromStorage, sideSplit, type WeddingPlan } from "./wedding-extras.ts";
import { DEFAULT_ALLOCATIONS } from "./life.ts";

const plan = (): WeddingPlan => ({
  version: 2,
  overallBudget: 3000000,
  events: [
    { id: "ev-barat", name: "Barat", date: "2027-01-20", brideGuests: 200, groomGuests: 100, sharedGuests: 50, perHeadRate: 3000 },
    { id: "ev-walima", name: "Walima", date: "2027-01-22", brideGuests: 0, groomGuests: 0, sharedGuests: 0, perHeadRate: 3000 },
  ],
  lines: [
    { id: "l1", eventId: "ev-barat", name: "Catering", planned: 1050000, actual: 0, advancePaid: 200000, vendor: "", dueDate: "2027-01-15" },
    { id: "l2", eventId: "ev-barat", name: "Marquee", planned: 350000, actual: 300000, advancePaid: 300000, vendor: "", dueDate: "2027-01-12" },
    { id: "l3", eventId: "ev-walima", name: "Hall", planned: 400000, actual: 0, advancePaid: 0, vendor: "", dueDate: "2027-02-01" },
  ],
  allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
});

test("Barat for 350 guests split by guest side, shared guests evenly", () => {
  const s = sideSplit(plan());
  // Barat cost = 1,050,000 + 300,000 (actual) = 1,350,000. Bride heads 200 + 25 = 225 of 350.
  assert.equal(s[0].total, 1350000);
  assert.equal(s[0].bride, Math.round((1350000 * 225) / 350));
  assert.equal(s[0].bride + s[0].groom, 1350000);
  // Walima with no guests is split evenly.
  assert.equal(s[1].bride, 200000);
  assert.equal(s[1].groom, 200000);
});

test("shared guests can be given to one side", () => {
  const p = { ...plan(), sharedBridePct: { "ev-barat": 0 } };
  assert.equal(sideSplit(p)[0].bride, Math.round((1350000 * 200) / 350));
});

test("salami ledger totals by side and event", () => {
  const p = {
    ...plan(),
    gifts: [
      { id: "g1", eventId: "ev-barat", giver: "Khala", side: "bride" as const, amount: 10000, note: "" },
      { id: "g2", eventId: "ev-barat", giver: "Chacha", side: "groom" as const, amount: 5000, note: "" },
      { id: "g3", eventId: "ev-walima", giver: "Office", side: "shared" as const, amount: 20000, note: "" },
    ],
  };
  const t = giftTotals(p);
  assert.equal(t.total, 35000);
  assert.deepEqual(t.bySide, { bride: 10000, groom: 5000, shared: 20000 });
  assert.equal(t.byEvent.get("ev-barat"), 15000);
});

test("jahez checklist counts and remaining estimate", () => {
  const s = jahezSummary([
    { id: "1", item: "Fridge", status: "bought", estCost: 150000, note: "" },
    { id: "2", item: "Bed set", status: "planned", estCost: 250000, note: "" },
    { id: "3", item: "Crockery", status: "given", estCost: 0, note: "" },
  ]);
  assert.deepEqual(s.count, { planned: 1, bought: 1, given: 1 });
  assert.equal(s.estTotal, 400000);
  assert.equal(s.estRemaining, 250000);
});

test("vendor quotes: cheapest and pick writes the line", () => {
  const quotes = [
    { vendor: "A Caterers", amount: 1100000 },
    { vendor: "B Foods", amount: 980000 },
    { vendor: "C", amount: 0 },
  ];
  assert.equal(cheapestQuote(quotes)?.index, 1);
  assert.equal(cheapestQuote([{ vendor: "x", amount: 0 }]), null);
  const p = pickQuote({ ...plan(), quotes: [{ lineId: "l1", quotes }] }, "l1", 1);
  assert.equal(p.lines[0].vendor, "B Foods");
  assert.equal(p.lines[0].planned, 980000);
  assert.equal(pickQuote(p, "l1", 5), p);
});

test("countdown: days to events and payments due in the next 7 days", () => {
  const c = countdown(plan(), "2027-01-10");
  assert.deepEqual(
    c.events.map((e) => e.days),
    [10, 12],
  );
  // l1 due in 5 days (balance 850,000); l2 fully paid; l3 is 22 days away.
  assert.deepEqual(c.due.map((d) => d.id), ["l1"]);
  assert.equal(c.dueTotal, 850000);
  const late = countdown(plan(), "2027-01-20");
  assert.equal(late.due[0].days, -5);
});

test("plan round-trips extras and storage migration prefers the new key", () => {
  const p = { ...plan(), gifts: [{ id: "g1", eventId: "ev-barat", giver: "Nani", side: "bride" as const, amount: 5000, note: "" }] };
  const back = parseWeddingPlan(JSON.stringify(p));
  assert.equal(back?.gifts?.[0].giver, "Nani");
  assert.equal(parseWeddingPlan("{bad"), null);
  const store: Record<string, string> = { "event-budget.v2": JSON.stringify(plan()) };
  const old = readPlanFromStorage((k) => store[k] ?? null);
  assert.equal(old.from, "event-budget.v2");
  store["moneycalc:wedding:v1"] = JSON.stringify(p);
  assert.equal(readPlanFromStorage((k) => store[k] ?? null).from, "moneycalc:wedding:v1");
  const v1 = readPlanFromStorage((k) => (k === "event-budget.v1" ? JSON.stringify([{ name: "Venue", planned: 100, actual: 0 }]) : null));
  assert.equal(v1.plan?.lines[0].name, "Venue");
});

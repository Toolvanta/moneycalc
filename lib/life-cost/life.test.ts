import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyAllocationPercentages,
  balanceAfter,
  budgetTotals,
  buildScheduleIcs,
  calculatePackingMaterials,
  carCost,
  carCostDetailed,
  cateringCostForEvent,
  compareCars,
  compareMoverQuotes,
  detailedTripCost,
  emi,
  energyUnitsNeeded,
  estimateMoveVolume,
  estimateResaleValue,
  eventBudgetTotals,
  eventGuestCount,
  lineBalanceDue,
  migrateV1Budget,
  movingCost,
  parseBudget,
  parseEventBudget,
  paymentSchedule,
  rentVsBuy,
  rentVsBuySensitivity,
  rideHailComparison,
  tripCost,
  type CarDetailedInputs,
  type EventBudgetState,
} from "./life.ts";
import { amountInWords, defaultsForCurrency, formatMoney, rawCsvNum } from "./money.ts";

const near = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

test("emi and loan balance", () => {
  near(emi(100000, 12, 12), 8884.88);
  near(balanceAfter(100000, 12, 12, 1), 92115.12);
  near(balanceAfter(100000, 12, 12, 12), 0);
  near(balanceAfter(100000, 0, 10, 5), 50000);
});

const rb = {
  homePrice: 100000, downPct: 20, loanRate: 0, loanYears: 10, years: 2, buyCostPct: 0, sellCostPct: 0,
  ownCostPct: 0, appreciation: 0, rent: 1000, rentIncrease: 10, investReturn: 0,
};

test("rent vs buy: with no rates or fees buying only costs nothing net", () => {
  const rows = rentVsBuy(rb);
  assert.equal(rows.length, 2);
  near(rows[0].buyCost, 0);
  near(rows[0].loanBalance, 72000);
  near(rows[0].rentCost, 12000);
  near(rows[1].rentCost, 25200);
});

test("rent vs buy: fees, ownership costs and growth", () => {
  const [r] = rentVsBuy({ ...rb, years: 1, buyCostPct: 2, sellCostPct: 5, ownCostPct: 1, appreciation: 5, investReturn: 0 });
  near(r.buyCost, 3250);
});

test("rent vs buy: the cheaper option invests the monthly difference", () => {
  const base = { ...rb, years: 1, rent: 500, rentIncrease: 0, investReturn: 12 };
  const [withReturn] = rentVsBuy(base);
  const [noReturn] = rentVsBuy({ ...base, investReturn: 0 });
  near(noReturn.rentCost, 6000);
  assert.ok(withReturn.rentCost < 6000, "renter's investment gains reduce rent cost");
  const g = 1.12 ** (1 / 12);
  let pot = 20000;
  let dep = 20000;
  for (let m = 0; m < 12; m++) {
    pot = pot * g + 80000 / 120 - 500;
    dep += 80000 / 120 - 500;
  }
  near(withReturn.rentCost, 6000 - (pot - dep), 0.01);
  const [rentHigh] = rentVsBuy({ ...base, rent: 2000 });
  const [rentHighNoReturn] = rentVsBuy({ ...base, rent: 2000, investReturn: 0 });
  assert.ok(rentHigh.buyCost < rentHighNoReturn.buyCost);
});

test("rent vs buy: net worth identity, security deposit, tax relief, and sensitivity grid", () => {
  const [r] = rentVsBuy({
    homePrice: 200000,
    downPct: 20,
    loanRate: 10,
    loanYears: 10,
    years: 5,
    buyCostPct: 3,
    sellCostPct: 4,
    ownCostPct: 1,
    appreciation: 5,
    rent: 1200,
    rentIncrease: 5,
    investReturn: 8,
    rentDepositMonths: 2,
  });
  // Exact mathematical identity: buyerNetWorth - renterNetWorth === rentCost - buyCost
  const rows = rentVsBuy({
    homePrice: 200000,
    downPct: 20,
    loanRate: 10,
    loanYears: 10,
    years: 5,
    buyCostPct: 3,
    sellCostPct: 4,
    ownCostPct: 1,
    appreciation: 5,
    rent: 1200,
    rentIncrease: 5,
    investReturn: 8,
    rentDepositMonths: 2,
  });
  const last = rows[rows.length - 1];
  near(last.buyerNetWorth - last.renterNetWorth, last.rentCost - last.buyCost, 0.05);
  assert.ok(r.year === 1);

  // Security deposit reduces renter's initial investable portfolio -> slightly lower renter net worth
  const noDep = rentVsBuy({ ...rb, years: 3, investReturn: 10, rentDepositMonths: 0 }).at(-1)!;
  const twoMoDep = rentVsBuy({ ...rb, years: 3, investReturn: 10, rentDepositMonths: 2 }).at(-1)!;
  assert.ok(twoMoDep.renterNetWorth < noDep.renterNetWorth);

  // Tax relief reduces buyer cost when loanRate > 0
  const noTax = rentVsBuy({ ...rb, loanRate: 10, years: 3, taxReliefPct: 0 }).at(-1)!;
  const withTax = rentVsBuy({ ...rb, loanRate: 10, years: 3, taxReliefPct: 25 }).at(-1)!;
  assert.ok(withTax.taxSaved > 0);
  assert.ok(withTax.buyCost < noTax.buyCost);

  // 100% down payment -> zero loan balance
  const cashBuy = rentVsBuy({ ...rb, downPct: 100, loanRate: 10, years: 2 }).at(-1)!;
  near(cashBuy.loanBalance, 0);

  // Sensitivity 3x3 grid
  const grid = rentVsBuySensitivity({ ...rb, years: 5, appreciation: 4, investReturn: 6 });
  assert.equal(grid.length, 3);
  assert.equal(grid[0].length, 3);
  assert.equal(grid[0][0].appreciation, 2);
  assert.equal(grid[2][2].investReturn, 8);
});

test("car ownership cost (legacy + unit conversions + EV + itemised + compare)", () => {
  const c = carCost({
    price: 30000, downPayment: 30000, loanRate: 10, loanYears: 5, years: 5, resaleValue: 10000,
    kmPerYear: 10000, efficiency: 10, fuelPrice: 2, yearlyCosts: 1000,
  });
  near(c.total, 35000);
  near(c.perKm, 0.7);
  near(c.perMonth, 35000 / 60);

  const z = carCost({ price: 30000, downPayment: 5000, loanRate: 0, loanYears: 5, years: 3, resaleValue: 15000, kmPerYear: 0, efficiency: 10, fuelPrice: 2, yearlyCosts: 0 });
  near(z.interest, 0);
  near(z.total, 15000);
  assert.ok(Number.isNaN(z.perKm));

  const i = carCost({ price: 100000, downPayment: 0, loanRate: 12, loanYears: 1, years: 1, resaleValue: 100000, kmPerYear: 0, efficiency: 1, fuelPrice: 0, yearlyCosts: 0 });
  near(i.interest, 6618.55, 0.05);

  // Fuel unit conversions for 100 km at 10 L/100km == 10 km/L
  near(energyUnitsNeeded(100, 10, "km_l"), 10);
  near(energyUnitsNeeded(100, 10, "l_100km"), 10);
  near(energyUnitsNeeded(100, 23.521458, "mpg_us"), 10, 0.01);
  near(energyUnitsNeeded(100, 28.248094, "mpg_uk"), 10, 0.01);
  near(energyUnitsNeeded(200, 16, "kwh_100km"), 32);
  near(energyUnitsNeeded(200, 5, "km_kwh"), 40);

  // Depreciation estimate
  near(estimateResaleValue(100000, 10, 2), 81000);

  // Detailed EV vs Petrol comparison
  const petrol: CarDetailedInputs = {
    price: 4000000, downPayment: 4000000, loanRate: 0, loanYears: 5, years: 5, resaleValue: 2600000,
    kmPerYear: 15000, powertrain: "petrol", fuelUnit: "km_l", efficiency: 12, energyPrice: 260,
    insurancePct: 2, registrationTaxYearly: 15000, servicingYearly: 45000, tyreSetCost: 75000,
    tyreIntervalKm: 50000, parkingTollsYearly: 20000, driverSalaryMonthly: 0,
  };
  const ev: CarDetailedInputs = {
    ...petrol, powertrain: "ev", fuelUnit: "kwh_100km", efficiency: 15, energyPrice: 55, servicingYearly: 20000,
  };
  const dPetrol = carCostDetailed(petrol);
  near(dPetrol.insurance, 400000);
  near(dPetrol.tyres, (75000 / 50000) * 75000);
  const cmp = compareCars([
    { id: "p", label: "Petrol", inputs: petrol },
    { id: "e", label: "EV", inputs: ev },
  ]);
  assert.equal(cmp[1].isLowestPerKm, true);
  assert.equal(cmp[0].isLowestPerKm, false);

  const rh = rideHailComparison(dPetrol, 15000, 5, 100);
  near(rh.rideHailTotal, 7500000);
  assert.equal(rh.cheaperOption, "own");
});

test("trip cost (legacy + multi-leg + FX + custom items + actuals)", () => {
  const t = tripCost({
    travellers: 2, days: 3, nights: 2, distance: 600, efficiency: 15, fuelPrice: 1.5, tolls: 20, ticketsPerPerson: 0,
    roomRate: 100, rooms: 1, foodPerPersonDay: 30, activities: 100, other: 40,
  });
  near(t.total, 600);
  near(t.perPerson, 300);
  near(t.perDay, 200);

  const det = detailedTripCost({
    travellers: 2,
    days: 4,
    nights: 3,
    legs: [
      { id: "l1", label: "Drive", kind: "drive", distanceKm: 300, efficiency: 15, fuelPrice: 200, tolls: 1000, ticketsPerPerson: 0, inForeignCurrency: false },
      { id: "l2", label: "Flight", kind: "transit", distanceKm: 0, efficiency: 1, fuelPrice: 0, tolls: 0, ticketsPerPerson: 100, inForeignCurrency: true },
    ],
    roomRate: 50,
    rooms: 1,
    roomInForeign: true,
    foodPerPersonDay: 20,
    foodInForeign: true,
    activities: 5000,
    activitiesActual: 7000,
    activitiesInForeign: false,
    customItems: [
      { id: "c1", name: "Visa", planned: 10000, actual: 10000, split: "perPerson", inForeignCurrency: false },
    ],
    fxRate: 280,
  });
  // Drive: 300/15*200 + 1000 = 5000; Flight: 100*2*280 = 56000; Room: 50*1*3*280 = 42000; Food: 20*2*4*280 = 44800; Act: 5000; Visa: 20000
  near(det.totalPlannedHome, 5000 + 56000 + 42000 + 44800 + 5000 + 20000);
  near(det.totalActualHome, det.totalPlannedHome + 2000);
  near(det.varianceHome, -2000);
  near(det.costPerPersonHome, det.totalPlannedHome / 2);
});

test("wedding/event budget: totals, v1 migration, catering, allocations, refunds & ICS", () => {
  const t = budgetTotals([{ name: "Venue", planned: 5000, actual: 5500 }, { name: "Food", planned: 3000, actual: 2000 }]);
  assert.deepEqual(t, { planned: 8000, actual: 7500, difference: 500 });
  assert.equal(parseBudget("not json"), null);
  assert.equal(parseBudget('{"a":1}'), null);
  assert.deepEqual(parseBudget('[{"name":"Venue","planned":"x","actual":10},null]'), [{ name: "Venue", planned: 0, actual: 10 }]);

  // v1 -> v2 automatic migration
  const migrated = parseEventBudget('[{"name":"Venue","planned":100000,"actual":50000}]');
  assert.ok(migrated !== null);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.events.length, 1);
  assert.equal(migrated.lines[0].name, "Venue");
  assert.equal(migrated.lines[0].planned, 100000);

  const migratedDirect = migrateV1Budget([{ name: "Food", planned: 2000, actual: 0 }], 5000);
  assert.equal(migratedDirect.overallBudget, 5000);

  // Guest count & per-head catering
  const state: EventBudgetState = {
    version: 2,
    overallBudget: 1000000,
    events: [
      { id: "e1", name: "Mehndi", date: "2026-12-10", brideGuests: 50, groomGuests: 40, sharedGuests: 10, perHeadRate: 2000 },
      { id: "e2", name: "Walima", date: "2026-12-12", brideGuests: 100, groomGuests: 120, sharedGuests: 30, perHeadRate: 3000 },
    ],
    lines: [
      { id: "l1", eventId: "e1", name: "Catering", planned: 200000, actual: 0, advancePaid: 50000, vendor: "Spice Co", dueDate: "2026-12-05" },
      { id: "l2", eventId: "e2", name: "Venue", planned: 300000, actual: 320000, advancePaid: 100000, vendor: "Royal Hall", dueDate: "2026-12-01" },
      { id: "l3", eventId: "e1", name: "Deposit refund", planned: 10000, actual: 10000, advancePaid: 0, vendor: "Florist", dueDate: "", isRefund: true },
    ],
    allocations: [{ name: "Catering", pct: 40 }, { name: "Venue", pct: 20 }],
  };
  assert.equal(eventGuestCount(state.events[0]), 100);
  assert.equal(cateringCostForEvent(state.events[0]), 200000);
  assert.equal(lineBalanceDue(state.lines[0]), 150000); // planned 200k - 50k advance
  assert.equal(lineBalanceDue(state.lines[1]), 220000); // actual 320k - 100k advance

  const evTotals = eventBudgetTotals(state);
  near(evTotals.planned, 200000 + 300000 - 10000);
  near(evTotals.actual, 0 + 320000 - 10000);
  near(evTotals.totalAdvance, 150000);
  near(evTotals.totalBalanceDue, 370000);

  const alloc = applyAllocationPercentages(1000000, state.allocations);
  assert.equal(alloc[0].amount, 400000);

  const sched = paymentSchedule(state);
  assert.equal(sched.length, 2);
  assert.equal(sched[0].dueDate, "2026-12-01"); // sorted chronologically
  const ics = buildScheduleIcs(sched);
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261201"));
  assert.ok(ics.includes("Royal Hall"));
});

test("moving cost, volume->vehicle mapping, packing materials & quote comparison", () => {
  const m = movingCost({
    distance: 300, truckPerDay: 100, truckDays: 2, efficiency: 10, fuelPrice: 2, movers: 2, hours: 5, moverRate: 25,
    packing: 90, storagePerMonth: 50, storageMonths: 2, insurance: 0, cleaning: 100, other: 0,
  });
  near(m.total, 800);

  const studio = estimateMoveVolume({
    bedrooms: 1, livingRooms: 0, kitchen: false, diningRoom: false, studyOrStore: 0,
    sofas: 0, beds: 1, wardrobes: 0, appliances: 0,
  });
  assert.equal(studio.vehicle.id, "pickup");

  const twoBed = estimateMoveVolume({
    bedrooms: 2, livingRooms: 1, kitchen: true, diningRoom: false, studyOrStore: 0,
    sofas: 1, beds: 1, wardrobes: 0, appliances: 0,
  });
  assert.equal(twoBed.vehicle.id, "shehzore");

  const fiveBed = estimateMoveVolume({
    bedrooms: 5, livingRooms: 2, kitchen: true, diningRoom: true, studyOrStore: 2,
    sofas: 3, beds: 5, wardrobes: 5, appliances: 6,
  });
  assert.equal(fiveBed.vehicle.id, "container40");

  const pack = calculatePackingMaterials(40, {
    smallBox: 100, mediumBox: 200, largeBox: 300, tapeRoll: 150, bubbleWrapRoll: 1000,
  });
  assert.equal(pack.smallBoxes + pack.mediumBoxes + pack.largeBoxes, 40);
  assert.ok(pack.totalCost > 0);

  const qCmp = compareMoverQuotes([
    { id: "a", name: "Mover A", baseFee: 20000, labourFee: 10000, packingFee: 5000, insuranceFee: 0, extraFee: 0 },
    { id: "b", name: "Mover B", baseFee: 18000, labourFee: 9000, packingFee: 4000, insuranceFee: 0, extraFee: 0 },
    { id: "c", name: "Mover C", baseFee: 25000, labourFee: 12000, packingFee: 0, insuranceFee: 3000, extraFee: 2000 },
  ]);
  assert.equal(qCmp.cheapestTotal, 31000);
  assert.equal(qCmp.quotes[1].isCheapest, true);
  assert.equal(qCmp.spread, 11000);
});

test("money formatting, scale words, and currency defaults", () => {
  assert.equal(formatMoney(1500000, { currency: "PKR", grouping: "lakh" }), "Rs 15,00,000");
  assert.equal(formatMoney(1500000, { currency: "USD", grouping: "intl" }), "$1,500,000");
  assert.equal(amountInWords(25000000, "lakh"), "2.50 crore");
  assert.equal(amountInWords(1500000, "intl"), "1.50 million");
  assert.equal(rawCsvNum(12.3456, 2), 12.35);
  assert.ok(defaultsForCurrency("PKR").rentBuy.homePrice > defaultsForCurrency("USD").rentBuy.homePrice);
});

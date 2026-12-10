import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_POINTS, roomArea, splitRent, SQM_TO_SQFT, type RentInput, type Room } from "./rent.ts";

const room = (id: string, name: string, l: number, w: number, extra: Partial<Room> = {}): Room => ({
  id,
  name,
  mode: "ft",
  length: l,
  width: w,
  area: 0,
  bath: false,
  balcony: false,
  ac: false,
  ...extra,
});

const twoRooms: RentInput = {
  rent: 60000,
  sizeWeight: 60,
  featureWeight: 20,
  equalWeight: 20,
  points: DEFAULT_POINTS,
  rooms: [room("a", "Master", 15, 14, { bath: true, ac: true }), room("b", "Small", 10, 9)],
  people: [
    { id: "ali", name: "Ali", roomId: "a", moveInDay: 1 },
    { id: "sara", name: "Sara", roomId: "b", moveInDay: 1 },
  ],
  bills: [],
  deposit: 0,
  daysInMonth: 30,
  roundTo: 0,
  remainderTo: "ali",
};

const near = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test("room area in ft, m and sq ft", () => {
  assert.equal(roomArea(room("x", "x", 12, 10)), 120);
  near(roomArea({ ...room("x", "x", 4, 3), mode: "m" }), 12 * SQM_TO_SQFT, 1e-9);
  assert.equal(roomArea({ ...room("x", "x", 0, 0), mode: "sqft", area: 150 }), 150);
});

test("worked example: master 210 sq ft with bath and A/C, small 90 sq ft, Rs 60,000", () => {
  // size pool 36,000: 210/300 = 25,200 and 90/300 = 10,800
  // feature pool 12,000: master has 2 points of 2 -> 12,000, small 0
  // equal pool 12,000: 6,000 each
  const r = splitRent(twoRooms);
  assert.deepEqual(r.errors, []);
  const [ali, sara] = r.shares;
  assert.equal(ali.sizePart, 25200);
  assert.equal(ali.featurePart, 12000);
  assert.equal(ali.equalPart, 6000);
  assert.equal(ali.rent, 43200);
  assert.equal(sara.rent, 16800);
  assert.equal(ali.rent + sara.rent, 60000);
  assert.match(ali.why, /pays more/);
  assert.match(ali.why, /attached bath and an A\/C/);
  assert.match(sara.why, /pays less/);
});

test("a shared room splits its part between its occupants", () => {
  const r = splitRent({
    ...twoRooms,
    people: [...twoRooms.people, { id: "omar", name: "Omar", roomId: "a", moveInDay: 1 }],
  });
  const [ali, sara, omar] = r.shares;
  // Master: (25,200 + 12,000) / 2 = 18,600 each plus 4,000 equal
  assert.equal(ali.rent, 22600);
  assert.equal(omar.rent, 22600);
  assert.equal(sara.rent, 10800 + 4000);
  near(ali.rent + sara.rent + omar.rent, 60000);
});

test("weights must total 100 and rooms need area", () => {
  assert.ok(splitRent({ ...twoRooms, equalWeight: 30 }).errors.some((e) => e.includes("110%")));
  assert.ok(splitRent({ ...twoRooms, rooms: [room("a", "Master", 0, 14), twoRooms.rooms[1]] }).errors.some((e) => e.includes("no floor area")));
});

test("one person pays everything, with a note", () => {
  const r = splitRent({ ...twoRooms, people: [twoRooms.people[0]], rooms: [twoRooms.rooms[0]] });
  assert.equal(r.shares[0].rent, 60000);
  assert.ok(r.warnings.some((w) => w.includes("Only one person")));
});

test("more people than beds warns; empty rooms are left out", () => {
  const r = splitRent({
    ...twoRooms,
    rooms: [{ ...twoRooms.rooms[0], beds: 1 }, twoRooms.rooms[1], room("c", "Store", 6, 6)],
    people: [...twoRooms.people, { id: "omar", name: "Omar", roomId: "a", moveInDay: 1 }],
  });
  assert.ok(r.warnings.some((w) => w.includes("more people than beds")));
  assert.ok(r.warnings.some((w) => w.includes("Store has nobody")));
  near(r.shares.reduce((s, p) => s + p.rent, 0), 60000);
});

test("move-in on day 16 of 30: pays 15/30 and the other covers the gap", () => {
  const r = splitRent({ ...twoRooms, people: [twoRooms.people[0], { ...twoRooms.people[1], moveInDay: 16 }] });
  const [ali, sara] = r.shares;
  assert.equal(sara.rent, 8400); // 16,800 x 15/30
  assert.equal(ali.rent, 51600);
  assert.equal(sara.proRata, -8400);
  assert.match(sara.why, /15 of 30 days/);
});

test("bills split equally or by person; deposit follows rent shares", () => {
  const r = splitRent({
    ...twoRooms,
    deposit: 120000,
    bills: [
      { id: "e", name: "Electricity", amount: 9000, split: "all", personIds: [] },
      { id: "i", name: "Internet", amount: 3000, split: "some", personIds: ["sara"] },
    ],
  });
  const [ali, sara] = r.shares;
  assert.equal(ali.bills, 4500);
  assert.equal(sara.bills, 7500);
  assert.equal(r.billsTotal, 12000);
  assert.equal(ali.deposit, 86400); // 120,000 x 43,200 / 60,000
  assert.equal(sara.deposit, 33600);
  assert.equal(sara.total, 16800 + 7500);
});

test("rounding to 100 with the remainder to one person", () => {
  const r = splitRent({
    ...twoRooms,
    rent: 50000,
    roundTo: 100,
    remainderTo: "sara",
    people: [...twoRooms.people, { id: "omar", name: "Omar", roomId: "b", moveInDay: 1 }],
  });
  const total = r.shares.reduce((s, p) => s + p.rent, 0);
  assert.equal(total, 50000);
  assert.equal(r.shares[0].rent % 100, 0);
  assert.equal(r.shares[2].rent % 100, 0);
});

test("no features anywhere: feature weight is shared equally", () => {
  const r = splitRent({ ...twoRooms, rooms: [room("a", "A", 10, 10), room("b", "B", 10, 10)] });
  assert.equal(r.shares[0].rent, 30000);
  assert.ok(r.warnings.some((w) => w.includes("feature weight is shared equally")));
});

test("zero rent gives zero shares; negative rent is refused", () => {
  assert.equal(splitRent({ ...twoRooms, rent: 0 }).shares[0].rent, 0);
  assert.ok(splitRent({ ...twoRooms, rent: -1 }).errors.length > 0);
});

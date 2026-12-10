import { test } from "node:test";
import assert from "node:assert/strict";
import {
  drawOrder,
  dueDate,
  leavingSettlement,
  monthCount,
  monthlyPot,
  monthStatus,
  monthSummary,
  parseBackup,
  recordPayment,
  schedule,
  validateCommittee,
  type Committee,
  type Member,
} from "./committee.ts";

const rs = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

function office(): Committee {
  const members: Member[] = Array.from({ length: 10 }, (_, i) => ({ id: `m${i + 1}`, name: `Member ${i + 1}`, shares: 1 }));
  members[0].name = "Ayesha";
  return {
    name: "Office committee",
    amountPerShare: 10000,
    startMonth: "2027-01",
    collectionDay: 5,
    orderMode: "manual",
    seed: "",
    members,
    order: members.map((m) => m.id),
    paid: [],
    notes: {},
  };
}

test("10 members at Rs 10,000: Rs 1,00,000 a month for 10 months", () => {
  const c = office();
  assert.equal(monthlyPot(c), 100000);
  assert.equal(monthCount(c), 10);
  const plan = schedule(c);
  assert.equal(plan.length, 10);
  assert.deepEqual(plan[0].recipients, [{ memberId: "m1", amount: 100000 }]);
  assert.equal(plan[0].label, "Jan 2027");
  assert.equal(plan[9].label, "Oct 2027");
  assert.deepEqual(validateCommittee(c).errors, []);
});

test("this month summary counts who still has to pay", () => {
  let c = office();
  for (const id of ["m1", "m2", "m3", "m4", "m5", "m6"]) c = recordPayment(c, 0, id).committee;
  const st = monthStatus(c, 0);
  assert.equal(st.collected, 60000);
  assert.equal(st.outstanding, 40000);
  assert.equal(monthSummary(c, 0, rs), "Jan 2027: collect from 4 people, pay Rs 1,00,000 to Ayesha.");
});

test("paying twice is refused", () => {
  const c = recordPayment(office(), 0, "m1").committee;
  const again = recordPayment(c, 0, "m1");
  assert.ok(again.error);
  assert.equal(again.committee.paid.length, 1);
});

test("family BC of 20 with half shares pairs half shares in one month", () => {
  const members: Member[] = Array.from({ length: 20 }, (_, i) => ({ id: `f${i + 1}`, name: `F${i + 1}`, shares: i < 8 ? 0.5 : 1 }));
  const c: Committee = { ...office(), name: "Family BC", amountPerShare: 5000, members, order: members.map((m) => m.id) };
  // 8 half shares + 12 full shares = 16 shares -> 16 months, pot Rs 80,000
  assert.equal(monthCount(c), 16);
  assert.equal(monthlyPot(c), 80000);
  const plan = schedule(c);
  assert.equal(plan.length, 16);
  assert.deepEqual(plan[0].recipients, [
    { memberId: "f1", amount: 40000 },
    { memberId: "f2", amount: 40000 },
  ]);
  assert.deepEqual(plan[4].recipients, [{ memberId: "f9", amount: 80000 }]);
  // each month collects the pot in full
  assert.equal(monthStatus(c, 0).expected, 80000);
  assert.deepEqual(validateCommittee(c).errors, []);
});

test("an unpaired half share is an error", () => {
  const c = office();
  c.members[0].shares = 0.5;
  assert.ok(validateCommittee(c).errors.some((e) => e.includes("pairs")));
});

test("the draw is the same for the same seed and different for another", () => {
  const ids = office().members.map((m) => m.id);
  const a = drawOrder(ids, "4f2a9c1e");
  const b = drawOrder(ids, "4f2a9c1e");
  const other = drawOrder(ids, "00000001");
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, other);
  assert.deepEqual([...a].sort(), [...ids].sort());
});

test("member leaving mid-way: paid in minus received", () => {
  let c = office();
  // Ayesha (m1) got the January pot and paid months 0..2, then leaves.
  for (const m of [0, 1, 2]) c = recordPayment(c, m, "m1").committee;
  assert.deepEqual(leavingSettlement(c, "m1", 2), { paidIn: 30000, received: 100000, balance: -70000 });
  // Member 10 receives in October, paid 3 months, leaves after March: owed Rs 30,000.
  for (const m of [0, 1, 2]) c = recordPayment(c, m, "m10").committee;
  assert.deepEqual(leavingSettlement(c, "m10", 2), { paidIn: 30000, received: 0, balance: 30000 });
  // After leaving, they are no longer expected to pay.
  c = { ...c, members: c.members.map((m) => (m.id === "m10" ? { ...m, leftAtMonth: 3 } : m)) };
  assert.equal(monthStatus(c, 3).expected, 90000);
});

test("payout to someone who has not paid is flagged", () => {
  let c = office();
  for (const id of ["m2", "m3"]) c = recordPayment(c, 0, id).committee;
  assert.ok(validateCommittee(c).warnings.some((w) => w.startsWith("Ayesha")));
});

test("long committees and size limits", () => {
  const members: Member[] = Array.from({ length: 40 }, (_, i) => ({ id: `x${i}`, name: `X${i}`, shares: 1 }));
  const c: Committee = { ...office(), members, order: members.map((m) => m.id) };
  assert.ok(validateCommittee(c).warnings.some((w) => w.includes("40 months")));
  const one: Committee = { ...office(), members: [office().members[0]] };
  assert.ok(validateCommittee(one).errors.length > 0);
});

test("due dates clamp to the end of short months", () => {
  assert.equal(dueDate("2027-01", 1, 31), "2027-02-28");
  assert.equal(dueDate("2027-12", 1, 5), "2028-01-05");
});

test("backup round trip and bad files", () => {
  const c = recordPayment(office(), 0, "m1").committee;
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(c))), c);
  assert.equal(parseBackup({ hello: 1 }), null);
  assert.equal(parseBackup("x"), null);
});

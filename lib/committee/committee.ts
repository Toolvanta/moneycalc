// Committee (BC, rotating savings) arithmetic. No interest: every month each member pays
// amount per share x their shares, and the pot (amount per share x total shares) goes to the
// member or members whose turn it is.
//
// Half-share rule: a committee runs for as many months as there are total shares. A full-share
// member receives one whole month's pot. Half-share members are paired in payout order: the first
// half-share member waiting is paired with the next one, and the two receive half the pot each in
// the same month. Total shares must therefore be a whole number (half shares must come in pairs).

export type Shares = 0.5 | 1;

export type Member = {
  id: string;
  name: string;
  phone?: string;
  shares: Shares;
  /** Month index (0-based) from which the member stopped paying. Kept in history. */
  leftAtMonth?: number;
};

export type OrderMode = "manual" | "draw" | "request";

export type Committee = {
  name: string;
  amountPerShare: number;
  /** "YYYY-MM" */
  startMonth: string;
  collectionDay: number;
  orderMode: OrderMode;
  /** Seed used for the last draw, shown to members so anyone can repeat it. */
  seed: string;
  members: Member[];
  /** Member ids in payout order. */
  order: string[];
  /** Paid ticks as "monthIndex:memberId". */
  paid: string[];
  notes: Record<string, string>;
};

export type Recipient = { memberId: string; amount: number };
export type MonthPlan = { index: number; label: string; dueDate: string; recipients: Recipient[] };

export const MIN_MEMBERS = 2;
export const MAX_MEMBERS = 50;
export const LONG_COMMITTEE_MONTHS = 36;

export const paidKey = (month: number, memberId: string) => `${month}:${memberId}`;

export function totalShares(c: Pick<Committee, "members">): number {
  return c.members.reduce((s, m) => s + m.shares, 0);
}

/** Pot paid out each month: amount per share x total shares. */
export function monthlyPot(c: Pick<Committee, "members" | "amountPerShare">): number {
  return c.amountPerShare * totalShares(c);
}

/** Number of months: one per share, rounded up if half shares do not pair. */
export function monthCount(c: Pick<Committee, "members">): number {
  return Math.ceil(totalShares(c));
}

/** "2027-01" + 2 -> { year: 2027, month: 3 } (month 1-12). */
function addMonths(start: string, n: number): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(start);
  const y = m ? Number(m[1]) : 2000;
  const mo = m ? Number(m[2]) - 1 : 0;
  const total = y * 12 + mo + n;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthLabel(start: string, index: number): string {
  const { year, month } = addMonths(start, index);
  return `${MONTHS[month - 1]} ${year}`;
}

/** Collection date for a month, with the day clamped to the month's length. */
export function dueDate(start: string, index: number, day: number): string {
  const { year, month } = addMonths(start, index);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const d = Math.min(Math.max(1, Math.round(day) || 1), last);
  return `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Payout plan for every month, following the order and the half-share pairing rule. */
export function schedule(c: Committee): MonthPlan[] {
  const pot = monthlyPot(c);
  const byId = new Map(c.members.map((m) => [m.id, m]));
  const ordered = [...c.order.filter((id) => byId.has(id)), ...c.members.map((m) => m.id).filter((id) => !c.order.includes(id))];
  const months: Recipient[][] = [];
  let openHalf: number | null = null;
  for (const id of ordered) {
    const m = byId.get(id);
    if (!m) continue;
    if (m.shares === 1) {
      months.push([{ memberId: id, amount: pot }]);
    } else if (openHalf !== null) {
      months[openHalf].push({ memberId: id, amount: pot / 2 });
      openHalf = null;
    } else {
      months.push([{ memberId: id, amount: pot / 2 }]);
      openHalf = months.length - 1;
    }
  }
  return months.map((recipients, index) => ({
    index,
    label: monthLabel(c.startMonth, index),
    dueDate: dueDate(c.startMonth, index, c.collectionDay),
    recipients,
  }));
}

/** Members expected to pay in a month (those who had not left by then). */
export function payersInMonth(c: Committee, month: number): Member[] {
  return c.members.filter((m) => m.leftAtMonth === undefined || month < m.leftAtMonth);
}

export type MonthStatus = {
  index: number;
  expected: number;
  collected: number;
  outstanding: number;
  unpaid: Member[];
  recipients: Recipient[];
};

export function monthStatus(c: Committee, month: number): MonthStatus {
  const plan = schedule(c)[month];
  const payers = payersInMonth(c, month);
  const paid = new Set(c.paid);
  let expected = 0;
  let collected = 0;
  const unpaid: Member[] = [];
  for (const m of payers) {
    const due = c.amountPerShare * m.shares;
    expected += due;
    if (paid.has(paidKey(month, m.id))) collected += due;
    else unpaid.push(m);
  }
  return { index: month, expected, collected, outstanding: expected - collected, unpaid, recipients: plan?.recipients ?? [] };
}

/** "This month: collect from 4 people, pay Rs 1,00,000 to Ayesha." */
export function monthSummary(c: Committee, month: number, money: (n: number) => string): string {
  const st = monthStatus(c, month);
  const names = new Map(c.members.map((m) => [m.id, m.name]));
  const pay = st.recipients.map((r) => `${money(r.amount)} to ${names.get(r.memberId) ?? "?"}`).join(" and ");
  const collect =
    st.unpaid.length === 0 ? "everyone has paid" : `collect from ${st.unpaid.length} ${st.unpaid.length === 1 ? "person" : "people"}`;
  return `${monthLabel(c.startMonth, month)}: ${collect}, pay ${pay || "nobody (no payout set)"}.`;
}

/** Marks a payment. Refuses a second payment for the same member and month. */
export function recordPayment(c: Committee, month: number, memberId: string): { committee: Committee; error?: string } {
  const key = paidKey(month, memberId);
  if (c.paid.includes(key)) return { committee: c, error: "This member has already paid for that month." };
  return { committee: { ...c, paid: [...c.paid, key] } };
}

export function removePayment(c: Committee, month: number, memberId: string): Committee {
  const key = paidKey(month, memberId);
  return { ...c, paid: c.paid.filter((k) => k !== key) };
}

export type Settlement = { paidIn: number; received: number; balance: number };

/**
 * Settlement for a member leaving after `throughMonth` (inclusive): what they paid in minus what they
 * received. A positive balance is owed to the member; a negative balance is owed by the member.
 */
export function leavingSettlement(c: Committee, memberId: string, throughMonth: number): Settlement {
  const m = c.members.find((x) => x.id === memberId);
  if (!m) return { paidIn: 0, received: 0, balance: 0 };
  const paid = new Set(c.paid);
  let paidIn = 0;
  for (let i = 0; i <= throughMonth; i++) if (paid.has(paidKey(i, memberId))) paidIn += c.amountPerShare * m.shares;
  const received = schedule(c)
    .filter((p) => p.index <= throughMonth)
    .flatMap((p) => p.recipients)
    .filter((r) => r.memberId === memberId)
    .reduce((s, r) => s + r.amount, 0);
  return { paidIn, received, balance: paidIn - received };
}

/** Problems and cautions with the committee as set up. */
export function validateCommittee(c: Committee): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const n = c.members.length;
  if (n < MIN_MEMBERS) errors.push(`A committee needs at least ${MIN_MEMBERS} members.`);
  if (n > MAX_MEMBERS) errors.push(`This tracker supports up to ${MAX_MEMBERS} members.`);
  if (!(c.amountPerShare > 0)) errors.push("Enter the monthly amount per share.");
  const total = totalShares(c);
  if (!Number.isInteger(total)) errors.push("Half shares must come in pairs: there is one half share without a partner.");
  if (monthCount(c) > LONG_COMMITTEE_MONTHS)
    warnings.push(`This committee runs ${monthCount(c)} months. Long committees carry more risk of someone dropping out.`);
  const names = c.members.map((m) => m.name.trim().toLowerCase()).filter(Boolean);
  if (new Set(names).size !== names.length) warnings.push("Two members have the same name. Add a surname or note to tell them apart.");
  if (c.members.some((m) => !m.name.trim())) errors.push("Every member needs a name.");
  // Payout to someone who has not paid every month up to and including their payout month.
  const paid = new Set(c.paid);
  for (const plan of schedule(c)) {
    for (const r of plan.recipients) {
      const m = c.members.find((x) => x.id === r.memberId);
      if (!m) continue;
      const missing: number[] = [];
      for (let i = 0; i <= plan.index; i++) {
        if (payersInMonth(c, i).some((p) => p.id === m.id) && !paid.has(paidKey(i, m.id))) missing.push(i);
      }
      const isPastOrNow = c.paid.some((k) => Number(k.split(":")[0]) >= plan.index);
      if (missing.length && isPastOrNow)
        warnings.push(`${m.name} receives in ${plan.label} but has not paid for ${missing.length} month(s) up to then.`);
    }
  }
  return { errors, warnings };
}

/** Small deterministic PRNG (mulberry32) so the same seed always gives the same draw. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Text seed to a 32-bit number (FNV-1a), so members can type the seed back in. */
export function seedToNumber(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Fair draw: Fisher-Yates shuffle of the member ids driven by the visible seed. */
export function drawOrder(memberIds: string[], seed: string): string[] {
  const rand = mulberry32(seedToNumber(seed));
  const out = [...memberIds];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Reads a backup file. Returns null when it is not a committee. */
export function parseBackup(raw: unknown): Committee | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Partial<Committee>;
  if (typeof c.name !== "string" || typeof c.amountPerShare !== "number" || !Array.isArray(c.members)) return null;
  const members: Member[] = [];
  for (const m of c.members as unknown[]) {
    if (!m || typeof m !== "object") return null;
    const mm = m as Partial<Member>;
    if (typeof mm.id !== "string" || typeof mm.name !== "string") return null;
    const member: Member = { id: mm.id, name: mm.name, shares: mm.shares === 0.5 ? 0.5 : 1 };
    if (typeof mm.phone === "string") member.phone = mm.phone;
    if (typeof mm.leftAtMonth === "number") member.leftAtMonth = mm.leftAtMonth;
    members.push(member);
  }
  return {
    name: c.name,
    amountPerShare: c.amountPerShare,
    startMonth: typeof c.startMonth === "string" ? c.startMonth : "2027-01",
    collectionDay: typeof c.collectionDay === "number" ? c.collectionDay : 1,
    orderMode: c.orderMode === "draw" || c.orderMode === "request" ? c.orderMode : "manual",
    seed: typeof c.seed === "string" ? c.seed : "",
    members,
    order: Array.isArray(c.order) ? c.order.filter((x): x is string => typeof x === "string") : members.map((m) => m.id),
    paid: Array.isArray(c.paid) ? c.paid.filter((x): x is string => typeof x === "string") : [],
    notes: c.notes && typeof c.notes === "object" ? (c.notes as Record<string, string>) : {},
  };
}

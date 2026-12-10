// Fair rent split by room size, room features and an equal part for shared space.
//
// Method (pure arithmetic, no outside rates):
//   size pool    = rent x size weight     -> shared between occupied rooms by floor area
//   feature pool = rent x feature weight  -> shared between occupied rooms by feature points
//   equal pool   = rent x equal weight    -> the same for every person (kitchen, lounge, stairs)
// A room's size and feature parts are divided equally among the people in that room.
// Feature points: attached bath, balcony and A/C each add points (default 1 each, editable).
// Move-in mid-month: a person pays (days stayed / days in month) of their share; the gap is
// covered by the others in proportion to their own shares so the full rent is still paid.

export const SQM_TO_SQFT = 10.7639104; // 1 m = 3.28084 ft, squared

export type SizeMode = "ft" | "m" | "sqft";

export type Room = {
  id: string;
  name: string;
  mode: SizeMode;
  length: number;
  width: number;
  /** Used when mode is "sqft". */
  area: number;
  bath: boolean;
  balcony: boolean;
  ac: boolean;
  /** Optional number of beds, for the "more people than beds" warning. */
  beds?: number;
};

export type Person = {
  id: string;
  name: string;
  roomId: string;
  /** Day of the month this person moved in (1 = full month). */
  moveInDay: number;
};

export type Bill = {
  id: string;
  name: string;
  amount: number;
  /** "all": equal among everyone; otherwise equal among the listed person ids. */
  split: "all" | "some";
  personIds: string[];
};

export type FeaturePoints = { bath: number; balcony: number; ac: number };
export const DEFAULT_POINTS: FeaturePoints = { bath: 1, balcony: 1, ac: 1 };

export type RentInput = {
  rent: number;
  /** Percent weights; must add up to 100. */
  sizeWeight: number;
  featureWeight: number;
  equalWeight: number;
  points: FeaturePoints;
  rooms: Room[];
  people: Person[];
  bills: Bill[];
  deposit: number;
  daysInMonth: number;
  /** Round each rent share to this many rupees (0 = no rounding). */
  roundTo: number;
  /** Person who absorbs the rounding remainder. */
  remainderTo: string;
};

export type PersonShare = {
  id: string;
  name: string;
  roomName: string;
  sizePart: number;
  featurePart: number;
  equalPart: number;
  /** Full-month rent share before move-in pro-rata and rounding. */
  fullShare: number;
  /** Change from move-in pro-rata (negative for a late mover, positive for those who cover). */
  proRata: number;
  rent: number;
  bills: number;
  total: number;
  deposit: number;
  why: string;
};

export type RentResult = { shares: PersonShare[]; errors: string[]; warnings: string[]; billsTotal: number };

const n0 = (n: number) => (Number.isFinite(n) ? n : 0);

export function roomArea(room: Room): number {
  if (room.mode === "sqft") return Math.max(0, n0(room.area));
  const a = Math.max(0, n0(room.length)) * Math.max(0, n0(room.width));
  return room.mode === "m" ? a * SQM_TO_SQFT : a;
}

export function roomPoints(room: Room, points: FeaturePoints): number {
  return (room.bath ? points.bath : 0) + (room.balcony ? points.balcony : 0) + (room.ac ? points.ac : 0);
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

function features(room: Room): string[] {
  const f: string[] = [];
  if (room.bath) f.push("an attached bath");
  if (room.balcony) f.push("a balcony");
  if (room.ac) f.push("an A/C");
  return f;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function splitRent(input: RentInput): RentResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rent = n0(input.rent);
  const ws = n0(input.sizeWeight);
  const wf = n0(input.featureWeight);
  const we = n0(input.equalWeight);

  if (rent < 0) errors.push("Rent cannot be negative.");
  if ([ws, wf, we].some((w) => w < 0 || w > 100)) errors.push("Each weight must be between 0% and 100%.");
  if (Math.abs(ws + wf + we - 100) > 1e-6) errors.push(`The weights add up to ${round2(ws + wf + we)}%. Make them total 100%.`);
  if (input.people.length === 0) errors.push("Add at least one person.");
  const pts = input.points;
  if ([pts.bath, pts.balcony, pts.ac].some((p) => !Number.isFinite(p) || p < 0)) errors.push("Feature points cannot be negative.");
  input.bills.forEach((b) => {
    if (n0(b.amount) < 0) errors.push(`${b.name || "A bill"} cannot be negative.`);
  });
  if (n0(input.deposit) < 0) errors.push("Deposit cannot be negative.");

  const roomById = new Map(input.rooms.map((r) => [r.id, r]));
  const occupants = new Map<string, Person[]>();
  for (const p of input.people) {
    if (!roomById.has(p.roomId)) {
      errors.push(`${p.name || "A person"} is not in a room.`);
      continue;
    }
    occupants.set(p.roomId, [...(occupants.get(p.roomId) ?? []), p]);
  }
  const occupied = input.rooms.filter((r) => (occupants.get(r.id)?.length ?? 0) > 0);
  for (const r of input.rooms) {
    if (!occupants.get(r.id)?.length) warnings.push(`${r.name} has nobody in it, so it is left out of the split.`);
    else if (roomArea(r) <= 0 && ws > 0) errors.push(`${r.name} has no floor area. Enter its size.`);
    const beds = r.beds ?? 0;
    if (beds > 0 && (occupants.get(r.id)?.length ?? 0) > beds)
      warnings.push(`${r.name} has more people than beds.`);
  }
  if (input.people.length === 1) warnings.push("Only one person: they pay the whole rent and every bill.");

  const days = Math.max(1, Math.round(n0(input.daysInMonth)) || 30);
  input.people.forEach((p) => {
    const d = Math.round(n0(p.moveInDay) || 1);
    if (d < 1 || d > days) errors.push(`${p.name || "A person"}: move-in day must be between 1 and ${days}.`);
  });

  if (errors.length) return { shares: [], errors, warnings, billsTotal: 0 };

  const totalArea = occupied.reduce((s, r) => s + roomArea(r), 0);
  const totalPoints = occupied.reduce((s, r) => s + roomPoints(r, pts), 0);
  const count = input.people.length;
  const sizePool = (rent * ws) / 100;
  let featurePool = (rent * wf) / 100;
  let equalPool = (rent * we) / 100;
  if (totalPoints === 0 && featurePool > 0) {
    // No room has a listed feature: the feature part is shared equally instead.
    equalPool += featurePool;
    featurePool = 0;
    warnings.push("No room has a listed feature, so the feature weight is shared equally.");
  }

  const base = input.people.map((p) => {
    const room = roomById.get(p.roomId) as Room;
    const k = occupants.get(room.id)?.length ?? 1;
    const sizePart = totalArea > 0 ? (sizePool * roomArea(room)) / totalArea / k : sizePool / count;
    const featurePart = totalPoints > 0 ? (featurePool * roomPoints(room, pts)) / totalPoints / k : 0;
    const equalPart = equalPool / count;
    const stayed = (days - Math.round(n0(p.moveInDay) || 1) + 1) / days;
    return { p, room, k, sizePart, featurePart, equalPart, full: sizePart + featurePart + equalPart, stayed };
  });

  // Move-in pro-rata: late movers pay their fraction; full-month people cover the gap by share.
  const gap = base.reduce((s, b) => s + b.full * (1 - b.stayed), 0);
  const coverers = base.filter((b) => b.stayed === 1);
  const coverBase = coverers.reduce((s, b) => s + b.full, 0);
  const adjusted = base.map((b) => {
    let rentShare = b.full * b.stayed;
    if (gap > 0) {
      if (coverBase > 0) rentShare += b.stayed === 1 ? (gap * b.full) / coverBase : 0;
      else rentShare = b.full; // everyone moved in late: nobody can cover, so pro-rata is not applied
    }
    return rentShare;
  });
  if (gap > 0 && coverBase === 0) warnings.push("Everyone moved in mid-month, so the rent is split on full-month shares.");

  // Rounding to the nearest roundTo, remainder to the chosen person.
  const roundTo = Math.max(0, n0(input.roundTo));
  let finalRent = adjusted.map((r) => round2(r));
  if (roundTo > 0) {
    finalRent = adjusted.map((r) => Math.round(r / roundTo) * roundTo);
  }
  const diff = round2(rent - finalRent.reduce((s, r) => s + r, 0));
  if (Math.abs(diff) > 0) {
    const idx = Math.max(0, input.people.findIndex((p) => p.id === input.remainderTo));
    finalRent[idx] = round2(finalRent[idx] + diff);
  }

  // Bills: equal among everyone, or equal among the people ticked for that bill.
  const billShare = new Map<string, number>(input.people.map((p) => [p.id, 0]));
  let billsTotal = 0;
  for (const b of input.bills) {
    const amt = n0(b.amount);
    if (amt <= 0) continue;
    billsTotal += amt;
    const ids = b.split === "all" ? input.people.map((p) => p.id) : b.personIds.filter((id) => billShare.has(id));
    if (ids.length === 0) {
      warnings.push(`${b.name || "A bill"} has nobody to pay it, so it is shared by everyone.`);
      ids.push(...input.people.map((p) => p.id));
    }
    for (const id of ids) billShare.set(id, (billShare.get(id) ?? 0) + amt / ids.length);
  }

  const deposit = n0(input.deposit);
  const fullTotal = base.reduce((s, b) => s + b.full, 0);
  const avgArea = count > 0 ? totalArea / count : 0;

  const shares: PersonShare[] = base.map((b, i) => {
    const bills = round2(billShare.get(b.p.id) ?? 0);
    const myArea = roomArea(b.room) / b.k;
    const avg = fullTotal / count;
    const pct = avgArea > 0 ? Math.round(((myArea - avgArea) / avgArea) * 100) : 0;
    const feats = features(b.room);
    let why: string;
    if (count === 1) why = `${b.p.name} is the only person, so pays the full rent.`;
    else if (Math.abs(b.full - avg) < 0.5) why = `${b.p.name} pays about an equal share.`;
    else {
      const more = b.full > avg;
      const reasons: string[] = [];
      if (pct !== 0 && ws > 0) reasons.push(`their space is ${Math.abs(pct)}% ${pct > 0 ? "larger" : "smaller"} than the average per person`);
      if (b.k > 1) reasons.push(`the room is shared by ${b.k} people`);
      if (feats.length && more && wf > 0) reasons.push(`the room has ${joinList(feats)}`);
      if (!feats.length && !more && wf > 0 && totalPoints > 0) reasons.push("the room has none of the listed features");
      why = `${b.p.name} pays ${more ? "more" : "less"} than an equal share${reasons.length ? ` because ${joinList(reasons)}` : ""}.`;
    }
    if (b.stayed < 1) why += ` Moved in on day ${Math.round(n0(b.p.moveInDay))}, so pays for ${Math.round(b.stayed * days)} of ${days} days.`;
    return {
      id: b.p.id,
      name: b.p.name,
      roomName: b.room.name,
      sizePart: round2(b.sizePart),
      featurePart: round2(b.featurePart),
      equalPart: round2(b.equalPart),
      fullShare: round2(b.full),
      proRata: round2(finalRent[i] - b.full),
      rent: finalRent[i],
      bills,
      total: round2(finalRent[i] + bills),
      deposit: fullTotal > 0 ? round2((deposit * b.full) / fullTotal) : round2(deposit / count),
      why,
    };
  });

  return { shares, errors, warnings, billsTotal: round2(billsTotal) };
}

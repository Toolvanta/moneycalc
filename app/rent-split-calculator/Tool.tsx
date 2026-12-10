"use client";

import { useEffect, useMemo } from "react";
import { Field } from "#shared/ui";
import { formatRs, parseAmount } from "../../lib/common/numbers";
import { roomArea, splitRent, type SizeMode } from "../../lib/rent-split/rent";
import { ExampleBanner, ExportBar, Headline, readQuery, shareUrlFor, useStored } from "../_components/mp/ui";

type RoomT = { id: string; name: string; mode: SizeMode; length: string; width: string; area: string; bath: boolean; balcony: boolean; ac: boolean; beds: string };
type PersonT = { id: string; name: string; roomId: string; moveInDay: string };
type BillT = { id: string; name: string; amount: string; split: "all" | "some"; personIds: string[] };
type State = {
  rent: string;
  ws: string;
  wf: string;
  we: string;
  pBath: string;
  pBalcony: string;
  pAc: string;
  rooms: RoomT[];
  people: PersonT[];
  bills: BillT[];
  deposit: string;
  days: string;
  roundTo: string;
  remainderTo: string;
  example: string;
};

const room = (id: string, name: string, length: string, width: string, f: Partial<RoomT> = {}): RoomT => ({
  id,
  name,
  mode: "ft",
  length,
  width,
  area: "",
  bath: false,
  balcony: false,
  ac: false,
  beds: "",
  ...f,
});
const person = (id: string, name: string, roomId: string): PersonT => ({ id, name, roomId, moveInDay: "1" });
const bill = (id: string, name: string, amount: string): BillT => ({ id, name, amount, split: "all", personIds: [] });

const BASE = { ws: "60", wf: "20", we: "20", pBath: "1", pBalcony: "1", pAc: "1", deposit: "", days: "30", roundTo: "0" };

// Example rents and bills are round illustration figures, not market rates.
const PRESETS: { id: string; label: string; make: () => State }[] = [
  {
    id: "dha",
    label: "3-bed flat in DHA Lahore shared by 4 students",
    make: () => ({
      ...BASE,
      rent: "90000",
      deposit: "180000",
      example: "dha",
      rooms: [
        room("r1", "Master bedroom", "16", "14", { bath: true, ac: true, beds: "2" }),
        room("r2", "Second bedroom", "12", "12", { bath: true }),
        room("r3", "Third bedroom", "11", "10"),
      ],
      people: [person("p1", "Ali", "r1"), person("p2", "Hamza", "r1"), person("p3", "Usman", "r2"), person("p4", "Bilal", "r3")],
      bills: [bill("b1", "Electricity", "16000"), bill("b2", "Gas", "3000"), bill("b3", "Internet", "4000"), bill("b4", "Maid", "8000")],
      remainderTo: "p1",
    }),
  },
  {
    id: "g9",
    label: "Hostel room for 2 in Islamabad G-9",
    make: () => ({
      ...BASE,
      rent: "30000",
      example: "g9",
      rooms: [room("r1", "Room", "14", "12", { beds: "2" })],
      people: [person("p1", "Ayesha", "r1"), person("p2", "Fatima", "r1")],
      bills: [bill("b1", "Electricity", "5000")],
      remainderTo: "p1",
    }),
  },
  {
    id: "khi",
    label: "Karachi portion with one master bedroom",
    make: () => ({
      ...BASE,
      rent: "75000",
      example: "khi",
      rooms: [
        room("r1", "Master bedroom", "18", "15", { bath: true, balcony: true, ac: true }),
        room("r2", "Bedroom 2", "12", "11"),
        room("r3", "Bedroom 3", "11", "10"),
      ],
      people: [person("p1", "Sana", "r1"), person("p2", "Zainab", "r2"), person("p3", "Maryam", "r3")],
      bills: [bill("b1", "K-Electric bill", "18000"), bill("b2", "Water tanker", "4000")],
      remainderTo: "p1",
    }),
  },
];

const EMPTY: State = {
  ...BASE,
  rent: "60000",
  example: "",
  rooms: [room("r1", "Room 1", "", ""), room("r2", "Room 2", "", "")],
  people: [person("p1", "Person 1", "r1"), person("p2", "Person 2", "r2")],
  bills: [],
  remainderTo: "p1",
};

const v = parseAmount;
let seq = 1000;
const uid = (p: string) => `${p}${seq++}`;

export function Tool() {
  const { state: s, setState, reset } = useStored<State>("moneycalc:rent-split:v1", PRESETS[0].make());

  useEffect(() => {
    const d = readQuery().get("d");
    if (!d) return;
    try {
      const parsed = JSON.parse(d) as State;
      // Share links are read once after mount so the static HTML is the same for everyone.
      if (Array.isArray(parsed.rooms) && Array.isArray(parsed.people)) setState({ ...parsed, example: "" });
    } catch {
      /* a broken link just opens the saved plan */
    }
  }, [setState]);

  const set = (patch: Partial<State>) => setState((p) => ({ ...p, ...patch, example: "" }));
  const editRoom = (id: string, patch: Partial<RoomT>) => set({ rooms: s.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const editPerson = (id: string, patch: Partial<PersonT>) => set({ people: s.people.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const editBill = (id: string, patch: Partial<BillT>) => set({ bills: s.bills.map((b) => (b.id === id ? { ...b, ...patch } : b)) });

  const result = useMemo(
    () =>
      splitRent({
        rent: v(s.rent),
        sizeWeight: v(s.ws),
        featureWeight: v(s.wf),
        equalWeight: v(s.we),
        points: { bath: v(s.pBath), balcony: v(s.pBalcony), ac: v(s.pAc) },
        rooms: s.rooms.map((r) => ({
          id: r.id,
          name: r.name || "Room",
          mode: r.mode,
          length: v(r.length),
          width: v(r.width),
          area: v(r.area),
          bath: r.bath,
          balcony: r.balcony,
          ac: r.ac,
          beds: Number.isFinite(v(r.beds)) ? v(r.beds) : undefined,
        })),
        people: s.people.map((p) => ({ id: p.id, name: p.name || "Person", roomId: p.roomId, moveInDay: v(p.moveInDay) })),
        bills: s.bills.map((b) => ({ id: b.id, name: b.name, amount: v(b.amount), split: b.split, personIds: b.personIds })),
        deposit: v(s.deposit),
        daysInMonth: v(s.days),
        roundTo: v(s.roundTo),
        remainderTo: s.remainderTo,
      }),
    [s],
  );
  const ok = result.errors.length === 0 && result.shares.length > 0;
  const grand = result.shares.reduce((t, p) => t + p.total, 0);

  const text = () =>
    [
      `Rent split: ${formatRs(v(s.rent))} rent${result.billsTotal ? ` + ${formatRs(result.billsTotal)} bills` : ""}`,
      ...result.shares.map((p) => `${p.name} (${p.roomName}): rent ${formatRs(p.rent)}, bills ${formatRs(p.bills)}, total ${formatRs(p.total)}`),
      ...result.shares.map((p) => p.why),
      "Worked out with Money Planner (toolvanta-moneycalc.netlify.app)",
    ].join("\n");

  const num = (label: string, key: keyof State, unit?: string, hint?: string) => (
    <Field label={label} unit={unit} hint={hint}>
      <input type="text" inputMode="decimal" value={s[key] as string} onChange={(e) => set({ [key]: e.target.value } as Partial<State>)} />
    </Field>
  );

  return (
    <div className="mp-tool">
      {s.example && (
        <ExampleBanner
          label="Example loaded. Rent and bills are round example figures."
          onClear={() => reset({ ...EMPTY, rooms: EMPTY.rooms.map((r) => ({ ...r })), people: EMPTY.people.map((p) => ({ ...p })) })}
        />
      )}

      <section className="mp-panel" aria-labelledby="rs-rent">
        <h2 id="rs-rent">Rent and weights</h2>
        <div className="mp-grid">
          {num("Monthly rent", "rent", "Rs")}
          {num("Room size weight", "ws", "%")}
          {num("Features weight", "wf", "%")}
          {num("Equal share weight", "we", "%", "Kitchen, lounge and other shared space")}
        </div>
        <details className="mp-adv" style={{ marginTop: 8 }}>
          <summary>Feature points</summary>
          <div className="mp-grid">
            {num("Attached bath", "pBath", "points")}
            {num("Balcony", "pBalcony", "points")}
            {num("A/C", "pAc", "points")}
          </div>
          <p className="tk-muted">Each room gets the points of its features. The features weight is shared by points.</p>
        </details>
      </section>

      <section className="mp-panel" aria-labelledby="rs-rooms">
        <h2 id="rs-rooms">Rooms</h2>
        <div className="mp-list">
          {s.rooms.map((r) => (
            <div className="mp-item" key={r.id}>
              <Field label="Room">
                <input value={r.name} onChange={(e) => editRoom(r.id, { name: e.target.value })} />
              </Field>
              <Field label="Size given as">
                <select value={r.mode} onChange={(e) => editRoom(r.id, { mode: e.target.value as SizeMode })}>
                  <option value="ft">Length x width, feet</option>
                  <option value="m">Length x width, metres</option>
                  <option value="sqft">Area, sq ft</option>
                </select>
              </Field>
              {r.mode === "sqft" ? (
                <Field label="Area" unit="sq ft">
                  <input type="text" inputMode="decimal" value={r.area} onChange={(e) => editRoom(r.id, { area: e.target.value })} />
                </Field>
              ) : (
                <>
                  <Field label="Length" unit={r.mode}>
                    <input type="text" inputMode="decimal" value={r.length} onChange={(e) => editRoom(r.id, { length: e.target.value })} />
                  </Field>
                  <Field label="Width" unit={r.mode}>
                    <input type="text" inputMode="decimal" value={r.width} onChange={(e) => editRoom(r.id, { width: e.target.value })} />
                  </Field>
                </>
              )}
              <Field label="Beds (optional)">
                <input type="text" inputMode="numeric" value={r.beds} onChange={(e) => editRoom(r.id, { beds: e.target.value })} />
              </Field>
              <label className="mp-check">
                <input type="checkbox" checked={r.bath} onChange={(e) => editRoom(r.id, { bath: e.target.checked })} /> Attached bath
              </label>
              <label className="mp-check">
                <input type="checkbox" checked={r.balcony} onChange={(e) => editRoom(r.id, { balcony: e.target.checked })} /> Balcony
              </label>
              <label className="mp-check">
                <input type="checkbox" checked={r.ac} onChange={(e) => editRoom(r.id, { ac: e.target.checked })} /> A/C
              </label>
              <span className="tk-muted">{Math.round(roomArea({ ...r, length: v(r.length), width: v(r.width), area: v(r.area), beds: undefined }) || 0)} sq ft</span>
              {s.rooms.length > 1 && (
                <button
                  type="button"
                  className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint"
                  onClick={() => {
                    const other = s.rooms.find((x) => x.id !== r.id)?.id ?? "";
                    set({ rooms: s.rooms.filter((x) => x.id !== r.id), people: s.people.map((p) => (p.roomId === r.id ? { ...p, roomId: other } : p)) });
                  }}
                >
                  Remove room
                </button>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint" style={{ marginTop: 8 }} onClick={() => set({ rooms: [...s.rooms, room(uid("r"), `Room ${s.rooms.length + 1}`, "", "")] })}>
          Add room
        </button>
      </section>

      <section className="mp-panel" aria-labelledby="rs-people">
        <h2 id="rs-people">People</h2>
        <div className="mp-list">
          {s.people.map((p) => (
            <div className="mp-item" key={p.id}>
              <Field label="Name">
                <input value={p.name} onChange={(e) => editPerson(p.id, { name: e.target.value })} />
              </Field>
              <Field label="Room">
                <select value={p.roomId} onChange={(e) => editPerson(p.id, { roomId: e.target.value })}>
                  {s.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name || "Room"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Moved in on day" hint="1 for the whole month">
                <input type="text" inputMode="numeric" value={p.moveInDay} onChange={(e) => editPerson(p.id, { moveInDay: e.target.value })} />
              </Field>
              {s.people.length > 1 && (
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint" onClick={() => set({ people: s.people.filter((x) => x.id !== p.id) })}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint"
          style={{ marginTop: 8 }}
          onClick={() => set({ people: [...s.people, person(uid("p"), `Person ${s.people.length + 1}`, s.rooms[0]?.id ?? "")] })}
        >
          Add person
        </button>
      </section>

      <section className="mp-panel" aria-labelledby="rs-bills">
        <h2 id="rs-bills">Shared bills</h2>
        <div className="mp-list">
          {s.bills.map((b) => (
            <div className="mp-item" key={b.id}>
              <Field label="Bill">
                <input value={b.name} onChange={(e) => editBill(b.id, { name: e.target.value })} />
              </Field>
              <Field label="Amount" unit="Rs">
                <input type="text" inputMode="decimal" value={b.amount} onChange={(e) => editBill(b.id, { amount: e.target.value })} />
              </Field>
              <Field label="Split">
                <select value={b.split} onChange={(e) => editBill(b.id, { split: e.target.value as BillT["split"] })}>
                  <option value="all">Equally among everyone</option>
                  <option value="some">Only the people ticked</option>
                </select>
              </Field>
              {b.split === "some" &&
                s.people.map((p) => (
                  <label className="mp-check" key={p.id}>
                    <input
                      type="checkbox"
                      checked={b.personIds.includes(p.id)}
                      onChange={(e) => editBill(b.id, { personIds: e.target.checked ? [...b.personIds, p.id] : b.personIds.filter((x) => x !== p.id) })}
                    />
                    {p.name}
                  </label>
                ))}
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint" onClick={() => set({ bills: s.bills.filter((x) => x.id !== b.id) })}>
                Remove
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint" style={{ marginTop: 8 }} onClick={() => set({ bills: [...s.bills, bill(uid("b"), "Bill", "")] })}>
          Add bill
        </button>
        <details className="mp-adv" style={{ marginTop: 8 }}>
          <summary>Deposit, days in month and rounding</summary>
          <div className="mp-grid">
            {num("Security deposit", "deposit", "Rs", "Split by the same shares as rent")}
            {num("Days in this month", "days")}
            {num("Round rent to nearest", "roundTo", "Rs", "0 for no rounding, 100 for Rs 100")}
            <Field label="Remainder goes to">
              <select value={s.remainderTo} onChange={(e) => set({ remainderTo: e.target.value })}>
                {s.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </details>
      </section>

      <section className="mp-panel is-result" aria-labelledby="rs-result">
        <h2 id="rs-result" className="tk-sr-only">
          Each person&apos;s share
        </h2>
        {ok ? (
          <Headline
            label={`${result.shares.length} people, rent and bills`}
            value={formatRs(grand)}
            sub={result.shares.map((p) => `${p.name} ${formatRs(p.total)}`).join(", ")}
          />
        ) : (
          <Headline label="Fix the inputs to see the split" value="-" tone="bad" />
        )}
        {result.errors.map((e) => (
          <p key={e} className="mp-err">
            {e}
          </p>
        ))}
        {result.warnings.map((w) => (
          <p key={w} className="mp-note is-warn">
            {w}
          </p>
        ))}
        {ok && (
          <>
            <ul style={{ margin: "8px 0", paddingInlineStart: 20 }}>
              {result.shares.map((p) => (
                <li key={p.id}>{p.why}</li>
              ))}
            </ul>
            <div className="mp-table-wrap">
              <table className="mp-table">
                <thead>
                  <tr>
                    <th scope="col">Person</th>
                    <th scope="col" className="num">Room size</th>
                    <th scope="col" className="num">Features</th>
                    <th scope="col" className="num">Equal part</th>
                    <th scope="col" className="num">Move-in and rounding</th>
                    <th scope="col" className="num">Rent</th>
                    <th scope="col" className="num">Bills</th>
                    <th scope="col" className="num">Total</th>
                    <th scope="col" className="num">Deposit</th>
                  </tr>
                </thead>
                <tbody>
                  {result.shares.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td className="num">{formatRs(p.sizePart)}</td>
                      <td className="num">{formatRs(p.featurePart)}</td>
                      <td className="num">{formatRs(p.equalPart)}</td>
                      <td className="num">{p.proRata === 0 ? "-" : formatRs(p.proRata)}</td>
                      <td className="num">{formatRs(p.rent)}</td>
                      <td className="num">{formatRs(p.bills)}</td>
                      <td className="num">{formatRs(p.total)}</td>
                      <td className="num">{formatRs(p.deposit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div style={{ marginTop: 16 }}>
          <ExportBar
            text={text}
            csvName="rent-split.csv"
            csvRows={() => [
              ["Person", "Room", "Size part", "Feature part", "Equal part", "Move-in and rounding", "Rent", "Bills", "Total", "Deposit"],
              ...result.shares.map((p) => [p.name, p.roomName, p.sizePart, p.featurePart, p.equalPart, p.proRata, p.rent, p.bills, p.total, p.deposit]),
            ]}
            shareUrl={() => shareUrlFor({ d: JSON.stringify({ ...s, example: "" }) })}
          />
        </div>
      </section>

      <div className="mp-panel mp-noprint">
        <p className="mp-row" style={{ margin: 0 }}>
          <strong>Examples:</strong>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setState(p.make())}>
              {p.label}
            </button>
          ))}
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => reset(PRESETS[0].make())}>
            Reset this tool
          </button>
        </p>
      </div>
    </div>
  );
}

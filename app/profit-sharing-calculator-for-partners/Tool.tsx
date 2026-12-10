"use client";

import { useMemo } from "react";
import { Field } from "#shared/ui";
import { formatRs, parseAmount } from "../../lib/common/numbers";
import { calculatePartners, type Ratio, type Structure } from "../../lib/partners/partners";
import { ExampleBanner, ExportBar, Headline, useOptInStore } from "../_components/mp/ui";

type Row = {
  id: number;
  name: string;
  capital: string;
  months: string;
  working: boolean;
  drawing: string;
  salary: string;
  loan: string;
  percent: string;
};
type State = {
  partners: Row[];
  result: string;
  isLoss: boolean;
  period: string;
  structure: Structure;
  ratio: Ratio;
  workPercent: string;
  weightByMonths: boolean;
  example: string;
};

let nextId = 100;
const row = (p: Partial<Row>): Row => ({
  id: nextId++,
  name: "",
  capital: "",
  months: "12",
  working: false,
  drawing: "",
  salary: "",
  loan: "",
  percent: "",
  ...p,
});

const EMPTY = (): State => ({
  partners: [row({ name: "Partner 1" }), row({ name: "Partner 2" })],
  result: "",
  isLoss: false,
  period: "12",
  structure: "musharakah",
  ratio: "capital",
  workPercent: "20",
  weightByMonths: false,
  example: "",
});

const PRESETS: { id: string; label: string; make: () => State }[] = [
  {
    id: "brothers",
    label: "Two brothers, one runs the shop in Anarkali",
    make: () => ({
      ...EMPTY(),
      partners: [
        row({ name: "Imran", capital: "1000000" }),
        row({ name: "Kamran", capital: "500000", working: true, drawing: "20000" }),
      ],
      result: "600000",
      ratio: "capital-plus-work",
      workPercent: "20",
      example: "brothers",
    }),
  },
  {
    id: "bakery",
    label: "Three friends in a home bakery, equal capital, one works",
    make: () => ({
      ...EMPTY(),
      partners: [
        row({ name: "Sana", capital: "150000" }),
        row({ name: "Hira", capital: "150000" }),
        row({ name: "Amna", capital: "150000", working: true, salary: "15000" }),
      ],
      result: "480000",
      example: "bakery",
    }),
  },
  {
    id: "mudarabah",
    label: "Mudarabah: investor and trader",
    make: () => ({
      ...EMPTY(),
      partners: [row({ name: "Investor", capital: "2000000" }), row({ name: "Trader", working: true })],
      result: "500000",
      structure: "mudarabah",
      workPercent: "40",
      example: "mudarabah",
    }),
  },
];

const n = (s: string) => {
  const v = parseAmount(s);
  return Number.isFinite(v) ? v : 0;
};

export function Tool() {
  const { state: s, setState, remember, setRemember } = useOptInStore<State>("moneycalc:partners:v1", PRESETS[0].make());
  const set = (patch: Partial<State>) => setState((p) => ({ ...p, ...patch, example: "" }));
  const setRow = (id: number, patch: Partial<Row>) => set({ partners: s.partners.map((r) => (r.id === id ? { ...r, ...patch } : r)) });

  const amount = parseAmount(s.result);
  const r = useMemo(
    () =>
      calculatePartners({
        partners: s.partners.map((p) => ({
          name: p.name,
          capital: parseAmount(p.capital) || 0,
          months: n(p.months),
          working: p.working,
          monthlyDrawing: n(p.drawing),
          monthlySalary: n(p.salary),
          loan: n(p.loan),
          customPercent: n(p.percent),
        })),
        result: Number.isFinite(amount) ? (s.isLoss ? -Math.abs(amount) : amount) : NaN,
        periodMonths: n(s.period),
        structure: s.structure,
        ratio: s.ratio,
        workPercent: n(s.workPercent),
        weightByMonths: s.weightByMonths,
      }),
    [s, amount],
  );

  const mud = s.structure === "mudarabah";
  const ok = r.errors.length === 0 && r.lines.length > 0;

  const text = () =>
    [
      `Partnership ${s.isLoss ? "loss" : "profit"} for ${s.period} months: ${formatRs(Number.isFinite(amount) ? amount : 0)}`,
      ...r.lines.map(
        (l) =>
          `${l.name}: ${s.isLoss ? `loss ${formatRs(l.lossShare)}` : `profit ${formatRs(l.profitShare)}`}${l.salary ? `, salary ${formatRs(l.salary)}` : ""}, drawings ${formatRs(l.drawings)}, net payable ${formatRs(l.netPayable)}, closing capital ${formatRs(l.closingCapital)}`,
      ),
      "Worked out with Money Planner (toolvanta-moneycalc.netlify.app).",
    ].join("\n");

  const csvRows = () => [
    ["Partner", "Capital share %", "Profit share %", "Salary", "Profit", "Loss", "Drawings", "Net payable", "Closing capital", "Loan to business"],
    ...r.lines.map((l) => [l.name, l.capitalPercent, l.profitPercent, l.salary, l.profitShare, l.lossShare, l.drawings, l.netPayable, l.closingCapital, l.loan]),
  ];

  return (
    <div className="mp-tool">
      {s.example && <ExampleBanner onClear={() => setState(EMPTY())} />}

      <section className="mp-panel" aria-labelledby="ps-setup">
        <h2 id="ps-setup">Agreement and result</h2>
        <div className="mp-grid">
          <Field label="Partnership type">
            <select value={s.structure} onChange={(e) => set({ structure: e.target.value as Structure })}>
              <option value="musharakah">Musharakah (all put in capital)</option>
              <option value="mudarabah">Mudarabah (one invests, one works)</option>
            </select>
          </Field>
          {!mud && (
            <Field label="Profit ratio">
              <select value={s.ratio} onChange={(e) => set({ ratio: e.target.value as Ratio })}>
                <option value="capital">By capital</option>
                <option value="custom">Custom percent</option>
                <option value="capital-plus-work">Capital plus a working share</option>
              </select>
            </Field>
          )}
          {(mud || s.ratio === "capital-plus-work") && (
            <Field label={mud ? "Working partner's profit share" : "Share set aside for working partners"} unit="%">
              <input type="text" inputMode="decimal" value={s.workPercent} onChange={(e) => set({ workPercent: e.target.value })} />
            </Field>
          )}
          <Field label="Period" unit="months">
            <input type="text" inputMode="numeric" value={s.period} onChange={(e) => set({ period: e.target.value })} />
          </Field>
          <Field label={s.isLoss ? "Loss for the period" : "Profit for the period"} unit="Rs" hint="Before management salaries">
            <input type="text" inputMode="decimal" value={s.result} onChange={(e) => set({ result: e.target.value })} />
          </Field>
          <Field label="Result was">
            <select value={s.isLoss ? "loss" : "profit"} onChange={(e) => set({ isLoss: e.target.value === "loss" })}>
              <option value="profit">A profit</option>
              <option value="loss">A loss</option>
            </select>
          </Field>
        </div>
        <label className="mp-check" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={s.weightByMonths} onChange={(e) => set({ weightByMonths: e.target.checked })} />
          Weight capital by months invested (capital x months)
        </label>
      </section>

      <section className="mp-panel" aria-labelledby="ps-partners">
        <h2 id="ps-partners">Partners</h2>
        <div className="mp-list">
          {s.partners.map((p, i) => (
            <div className="mp-item" key={p.id}>
              <Field label={`Partner ${i + 1}`}>
                <input value={p.name} onChange={(e) => setRow(p.id, { name: e.target.value })} />
              </Field>
              <Field label="Capital" unit="Rs">
                <input type="text" inputMode="decimal" value={p.capital} onChange={(e) => setRow(p.id, { capital: e.target.value })} />
              </Field>
              {s.weightByMonths && (
                <Field label="Months invested">
                  <input type="text" inputMode="numeric" value={p.months} onChange={(e) => setRow(p.id, { months: e.target.value })} />
                </Field>
              )}
              {!mud && s.ratio === "custom" && (
                <Field label="Profit share" unit="%">
                  <input type="text" inputMode="decimal" value={p.percent} onChange={(e) => setRow(p.id, { percent: e.target.value })} />
                </Field>
              )}
              <Field label="Drawing per month" unit="Rs">
                <input type="text" inputMode="decimal" value={p.drawing} onChange={(e) => setRow(p.id, { drawing: e.target.value })} />
              </Field>
              {!mud && p.working && (
                <Field label="Salary per month" unit="Rs">
                  <input type="text" inputMode="decimal" value={p.salary} onChange={(e) => setRow(p.id, { salary: e.target.value })} />
                </Field>
              )}
              <Field label="Loan to business" unit="Rs" hint="Interest free, not capital">
                <input type="text" inputMode="decimal" value={p.loan} onChange={(e) => setRow(p.id, { loan: e.target.value })} />
              </Field>
              <label className="mp-check">
                <input type="checkbox" checked={p.working} onChange={(e) => setRow(p.id, { working: e.target.checked })} />
                Works in the business
              </label>
              {s.partners.length > 2 && (
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ partners: s.partners.filter((x) => x.id !== p.id) })}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        {s.partners.length < 10 && (
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            style={{ marginTop: 8 }}
            onClick={() => set({ partners: [...s.partners, row({ name: `Partner ${s.partners.length + 1}`, months: s.period })] })}
          >
            Add partner
          </button>
        )}
      </section>

      <section className="mp-panel is-result" aria-labelledby="ps-result">
        <h2 id="ps-result" className="tk-sr-only">
          Partner statements
        </h2>
        {ok ? (
          <Headline
            label={s.isLoss || r.totalLoss > 0 ? "Loss shared by capital" : "Profit to share"}
            value={formatRs(s.isLoss || r.totalLoss > 0 ? r.totalLoss : r.distributable)}
            tone={s.isLoss || r.totalLoss > 0 ? "bad" : undefined}
            sub={r.salaries > 0 ? `After management salaries of ${formatRs(r.salaries)}.` : undefined}
          />
        ) : (
          <Headline label="Waiting for figures" value="-" />
        )}
        {r.errors.map((e) => (
          <p key={e} className="mp-err">
            {e}
          </p>
        ))}
        {r.warnings.map((w) => (
          <p key={w} className="mp-note is-warn">
            {w}
          </p>
        ))}
        {ok && (
          <div className="mp-table-wrap" style={{ marginTop: 16 }}>
            <table className="mp-table">
              <caption className="tk-sr-only">Statement per partner</caption>
              <thead>
                <tr>
                  <th scope="col">Partner</th>
                  <th scope="col" className="num">Profit %</th>
                  <th scope="col" className="num">Salary</th>
                  <th scope="col" className="num">Profit</th>
                  <th scope="col" className="num">Loss</th>
                  <th scope="col" className="num">Drawings</th>
                  <th scope="col" className="num">Net payable</th>
                  <th scope="col" className="num">Closing capital</th>
                  <th scope="col" className="num">Loan</th>
                </tr>
              </thead>
              <tbody>
                {r.lines.map((l) => (
                  <tr key={l.name}>
                    <td>{l.name}</td>
                    <td className="num">{l.profitPercent}%</td>
                    <td className="num">{formatRs(l.salary)}</td>
                    <td className="num">{formatRs(l.profitShare)}</td>
                    <td className="num">{formatRs(l.lossShare)}</td>
                    <td className="num">{formatRs(l.drawings)}</td>
                    <td className="num">{formatRs(l.netPayable)}</td>
                    <td className="num">{formatRs(l.closingCapital)}</td>
                    <td className="num">{formatRs(l.loan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {r.notes.map((t) => (
          <p key={t} className="mp-note">
            {t}
          </p>
        ))}
        <p className="tk-muted">
          Loss is shared by capital ratio, the rule commonly taught for Islamic partnership. Net payable is salary plus profit minus
          drawings; a negative figure means the partner drew more than they earned, and the excess comes off their capital.
        </p>
        <div style={{ marginTop: 16 }}>
          <ExportBar text={text} csvName="partner-statements.csv" csvRows={csvRows} />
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
        </p>
        <label className="mp-check" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember on this device
        </label>
        <p className="tk-muted" style={{ margin: "4px 0 0" }}>
          Off by default. When ticked, partner figures are saved in this browser only. Untick to delete them.
        </p>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { safeStorage } from "#shared/core";
import { Field } from "#shared/ui";
import { formatRs, parseAmount } from "../../lib/common/numbers";
import { ZAKAT_DATA } from "../../lib/data/rates";
import { calculateZakat, KARATS, type Karat, type WeightUnit } from "../../lib/zakat/zakat";
import { ExampleBanner, ExportBar, Headline, useOptInStore } from "../_components/mp/ui";

type GoldRow = { id: number; label: string; weight: string; unit: WeightUnit; karat: Karat };
type ForeignRow = { id: number; code: string; amount: string; rate: string };
type PaidRow = { id: number; date: string; amount: string; note: string };

type State = {
  gold: GoldRow[];
  silverWeight: string;
  silverUnit: WeightUnit;
  cashHome: string;
  cashBank: string;
  foreign: ForeignRow[];
  receivables: string;
  stock: string;
  investments: string;
  liabilities: string;
  goldRate: string;
  silverRate: string;
  rateDate: string;
  basis: "silver" | "gold";
  nisabGoldTola: string;
  nisabSilverTola: string;
  hawlStart: string;
  paid: PaidRow[];
  example: string;
};

const EMPTY: State = {
  gold: [{ id: 1, label: "Jewellery", weight: "", unit: "tola", karat: 22 }],
  silverWeight: "",
  silverUnit: "tola",
  cashHome: "",
  cashBank: "",
  foreign: [],
  receivables: "",
  stock: "",
  investments: "",
  liabilities: "",
  goldRate: "",
  silverRate: "",
  rateDate: "",
  basis: "silver",
  nisabGoldTola: String(ZAKAT_DATA.nisabGoldTola.value),
  nisabSilverTola: String(ZAKAT_DATA.nisabSilverTola.value),
  hawlStart: "",
  paid: [],
  example: "",
};

// Example rates are round illustration figures, not market prices. The banner says so.
const EXAMPLE_RATES = { goldRate: "250000", silverRate: "2800" };

const PRESETS: { id: string; label: string; make: () => State }[] = [
  {
    id: "family",
    label: "Salaried family with 5 tola jewellery and savings",
    make: () => ({
      ...EMPTY,
      ...EXAMPLE_RATES,
      gold: [{ id: 1, label: "Wedding jewellery", weight: "5", unit: "tola", karat: 22 }],
      cashHome: "25000",
      cashBank: "350000",
      liabilities: "40000",
      example: "family",
    }),
  },
  {
    id: "shop",
    label: "Shopkeeper with stock in Hall Road",
    make: () => ({
      ...EMPTY,
      ...EXAMPLE_RATES,
      gold: [{ id: 1, label: "Jewellery", weight: "2", unit: "tola", karat: 21 }],
      cashBank: "600000",
      stock: "2500000",
      receivables: "150000",
      liabilities: "900000",
      example: "shop",
    }),
  },
  {
    id: "student",
    label: "Student with only cash",
    make: () => ({ ...EMPTY, ...EXAMPLE_RATES, gold: [], cashHome: "15000", cashBank: "70000", example: "student" }),
  },
];

const GOLD_LIST_KEY = "moneycalc:gold-items:v1";
const LUNAR_YEAR_DAYS = 354; // the Islamic (lunar) year is 354 or 355 days

const v = (s: string) => parseAmount(s);
let nextId = 100;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function Tool() {
  const { state: s, setState, remember, setRemember } = useOptInStore<State>("moneycalc:zakat:v1", PRESETS[0].make());
  const [importMsg, setImportMsg] = useState("");
  const set = (patch: Partial<State>) => setState((p) => ({ ...p, ...patch }));

  const result = useMemo(
    () =>
      calculateZakat({
        gold: s.gold.map((g) => ({ label: g.label, weight: v(g.weight), unit: g.unit, karat: g.karat })),
        silverWeight: v(s.silverWeight),
        silverUnit: s.silverUnit,
        cashHome: v(s.cashHome),
        cashBank: v(s.cashBank),
        foreign: s.foreign.map((f) => ({ code: f.code, amount: v(f.amount), rate: v(f.rate) })),
        receivables: v(s.receivables),
        businessStock: v(s.stock),
        investments: v(s.investments),
        liabilities: v(s.liabilities),
        goldRatePerTola: v(s.goldRate),
        silverRatePerTola: v(s.silverRate),
        basis: s.basis,
        nisabGoldTola: v(s.nisabGoldTola),
        nisabSilverTola: v(s.nisabSilverTola),
        zakatRate: ZAKAT_DATA.rate.value,
      }),
    [s],
  );

  const paidTotal = s.paid.reduce((t, p) => t + (Number.isFinite(v(p.amount)) ? v(p.amount) : 0), 0);
  const today = new Date().toISOString().slice(0, 10);
  const hawlDue = s.hawlStart ? addDays(s.hawlStart, LUNAR_YEAR_DAYS) : "";

  const importGold = () => {
    const raw = safeStorage.get(GOLD_LIST_KEY);
    try {
      const items = raw ? (JSON.parse(raw) as { name: string; grams: number; karat: number; metal?: string }[]) : [];
      const gold = items.filter((i) => (i.metal ?? "gold") === "gold" && i.grams > 0);
      if (!gold.length) {
        setImportMsg("No saved gold list found. Add items in the Gold price per tola calculator first.");
        return;
      }
      set({
        gold: gold.map((i) => ({
          id: nextId++,
          label: i.name,
          weight: String(Math.round(i.grams * 1000) / 1000),
          unit: "g",
          karat: (KARATS as number[]).includes(i.karat) ? (i.karat as Karat) : 22,
        })),
        example: "",
      });
      setImportMsg(`Imported ${gold.length} item(s) from the gold calculator.`);
    } catch {
      setImportMsg("The saved gold list could not be read.");
    }
  };

  const text = () =>
    [
      `Zakat record (${s.rateDate || today})`,
      ...result.lines.filter((l) => l.amount > 0).map((l) => `${l.label}: ${formatRs(l.amount)}`),
      `Debts due now: ${formatRs(result.liabilities)}`,
      `Net zakatable wealth: ${formatRs(result.net)}`,
      `Nisab (${s.basis}, ${s.basis === "silver" ? s.nisabSilverTola : s.nisabGoldTola} tola): ${formatRs(result.nisab)}`,
      `Gold rate 24K per tola: ${s.goldRate || "-"}; silver per tola: ${s.silverRate || "-"}`,
      result.nisabMet ? `Zakat due: ${formatRs(result.zakatDue, 2)}` : "Below nisab: no Zakat due on these figures",
      "Worked out with Money Planner (toolvanta-moneycalc.netlify.app). Confirm your case with a scholar.",
    ].join("\n");

  const amountField = (label: string, key: keyof State, hint?: string) => (
    <Field label={label} unit="Rs" hint={hint}>
      <input
        type="text"
        inputMode="decimal"
        value={s[key] as string}
        onChange={(e) => set({ [key]: e.target.value, example: "" } as Partial<State>)}
      />
    </Field>
  );

  const ready = result.errors.length === 0 && Number.isFinite(result.nisab);

  return (
    <div className="mp-tool">
      {s.example && (
        <ExampleBanner
          label="Example loaded. The gold and silver rates are round example figures, not today's prices."
          onClear={() => setState({ ...EMPTY })}
        />
      )}

      <section className="mp-panel" aria-labelledby="zk-gold">
        <h2 id="zk-gold">Gold and silver</h2>
        <div className="mp-list">
          {s.gold.map((g, i) => (
            <div className="mp-item" key={g.id}>
              <Field label={`Item ${i + 1}`}>
                <input value={g.label} onChange={(e) => set({ gold: s.gold.map((x) => (x.id === g.id ? { ...x, label: e.target.value } : x)) })} />
              </Field>
              <Field label="Weight" unit={g.unit === "tola" ? "tola" : "g"}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={g.weight}
                  onChange={(e) => set({ example: "", gold: s.gold.map((x) => (x.id === g.id ? { ...x, weight: e.target.value } : x)) })}
                />
              </Field>
              <Field label="Unit">
                <select value={g.unit} onChange={(e) => set({ gold: s.gold.map((x) => (x.id === g.id ? { ...x, unit: e.target.value as WeightUnit } : x)) })}>
                  <option value="tola">Tola</option>
                  <option value="g">Grams</option>
                </select>
              </Field>
              <Field label="Karat">
                <select
                  value={g.karat}
                  onChange={(e) => set({ gold: s.gold.map((x) => (x.id === g.id ? { ...x, karat: Number(e.target.value) as Karat } : x)) })}
                >
                  {KARATS.map((k) => (
                    <option key={k} value={k}>
                      {k}K
                    </option>
                  ))}
                </select>
              </Field>
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ gold: s.gold.filter((x) => x.id !== g.id) })}>
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="mp-row" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => set({ gold: [...s.gold, { id: nextId++, label: "Gold item", weight: "", unit: "tola", karat: 22 }] })}
          >
            Add gold item
          </button>
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={importGold}>
            Import from gold calculator
          </button>
          {importMsg && <span className="tk-muted">{importMsg}</span>}
        </div>
        <div className="mp-grid" style={{ marginTop: 8 }}>
          <Field label="Silver weight" unit={s.silverUnit === "tola" ? "tola" : "g"}>
            <input type="text" inputMode="decimal" value={s.silverWeight} onChange={(e) => set({ silverWeight: e.target.value, example: "" })} />
          </Field>
          <Field label="Silver unit">
            <select value={s.silverUnit} onChange={(e) => set({ silverUnit: e.target.value as WeightUnit })}>
              <option value="tola">Tola</option>
              <option value="g">Grams</option>
            </select>
          </Field>
        </div>
      </section>

      <section className="mp-panel" aria-labelledby="zk-cash">
        <h2 id="zk-cash">Cash, savings and business</h2>
        <div className="mp-grid">
          {amountField("Cash at home", "cashHome")}
          {amountField("Bank balances", "cashBank", "All accounts, current and savings")}
          {amountField("Money lent to others", "receivables", "Only what is likely to come back")}
          {amountField("Business stock", "stock", "At today's sale value")}
          {amountField("Shares and funds", "investments", "At market value")}
          {amountField("Debts due now", "liabilities", "Loans, unpaid bills, instalments due")}
        </div>
        <details className="mp-adv" style={{ marginTop: 8 }}>
          <summary>Foreign currency</summary>
          {s.foreign.map((f) => (
            <div className="mp-item" key={f.id}>
              <Field label="Currency">
                <input maxLength={6} value={f.code} onChange={(e) => set({ foreign: s.foreign.map((x) => (x.id === f.id ? { ...x, code: e.target.value.toUpperCase() } : x)) })} />
              </Field>
              <Field label="Amount">
                <input type="text" inputMode="decimal" value={f.amount} onChange={(e) => set({ foreign: s.foreign.map((x) => (x.id === f.id ? { ...x, amount: e.target.value } : x)) })} />
              </Field>
              <Field label="Rate in rupees" unit="Rs">
                <input type="text" inputMode="decimal" value={f.rate} onChange={(e) => set({ foreign: s.foreign.map((x) => (x.id === f.id ? { ...x, rate: e.target.value } : x)) })} />
              </Field>
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ foreign: s.foreign.filter((x) => x.id !== f.id) })}>
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => set({ foreign: [...s.foreign, { id: nextId++, code: "SAR", amount: "", rate: "" }] })}
          >
            Add currency
          </button>
        </details>
      </section>

      <section className="mp-panel" aria-labelledby="zk-rates">
        <h2 id="zk-rates">Today&apos;s rates and nisab</h2>
        <div className="mp-grid">
          <Field label="Gold rate, 24K per tola" unit="Rs">
            <input type="text" inputMode="decimal" value={s.goldRate} onChange={(e) => set({ goldRate: e.target.value, example: "" })} />
          </Field>
          <Field label="Silver rate per tola" unit="Rs">
            <input type="text" inputMode="decimal" value={s.silverRate} onChange={(e) => set({ silverRate: e.target.value, example: "" })} />
          </Field>
          <Field label="Rates taken on">
            <input type="date" value={s.rateDate} onChange={(e) => set({ rateDate: e.target.value })} />
          </Field>
          <Field label="Nisab basis">
            <select value={s.basis} onChange={(e) => set({ basis: e.target.value as State["basis"] })}>
              <option value="silver">Silver</option>
              <option value="gold">Gold</option>
            </select>
          </Field>
        </div>
        <details className="mp-adv" style={{ marginTop: 8 }}>
          <summary>Nisab weights</summary>
          <div className="mp-grid">
            <Field label="Gold nisab" unit="tola">
              <input type="text" inputMode="decimal" value={s.nisabGoldTola} onChange={(e) => set({ nisabGoldTola: e.target.value })} />
            </Field>
            <Field label="Silver nisab" unit="tola">
              <input type="text" inputMode="decimal" value={s.nisabSilverTola} onChange={(e) => set({ nisabSilverTola: e.target.value })} />
            </Field>
          </div>
          <p className="mp-note is-warn">
            The defaults ({ZAKAT_DATA.nisabGoldTola.value} tola gold, {ZAKAT_DATA.nisabSilverTola.value} tola silver) are the weights
            commonly cited in Pakistan. Source: {ZAKAT_DATA.nisabSilverTola.source}. Status: not yet verified by the site owner. Change
            them if your scholar gives different weights.
          </p>
        </details>
      </section>

      <section className="mp-panel is-result" aria-labelledby="zk-result">
        <h2 id="zk-result" className="tk-sr-only">
          Result
        </h2>
        {ready ? (
          <Headline
            label={result.nisabMet ? "Zakat is due" : "Below nisab"}
            value={result.nisabMet ? formatRs(result.zakatDue, 2) : "Rs 0"}
            tone={result.nisabMet ? undefined : "ok"}
            sub={
              <>
                Net zakatable wealth {formatRs(result.net)} against a nisab of {formatRs(result.nisab)} on the {s.basis} basis.
              </>
            }
          />
        ) : (
          <Headline label="Waiting for rates" value="-" />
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
        {result.onlyGold && s.basis === "silver" && (
          <p className="mp-note">
            You entered gold and nothing else. Many scholars apply the gold nisab by weight when gold is the only zakatable asset. Ask
            your scholar which basis applies and switch the basis above if needed.
          </p>
        )}
        <div className="mp-table-wrap" style={{ marginTop: 16 }}>
          <table className="mp-table">
            <caption className="tk-sr-only">Breakdown by asset</caption>
            <thead>
              <tr>
                <th scope="col">Asset</th>
                <th scope="col" className="num">
                  Value
                </th>
                <th scope="col" className="num">
                  2.5% share
                </th>
              </tr>
            </thead>
            <tbody>
              {result.lines
                .filter((l) => l.amount > 0)
                .map((l) => (
                  <tr key={l.id}>
                    <td>{l.label}</td>
                    <td className="num">{formatRs(l.amount)}</td>
                    <td className="num">{formatRs(l.amount / 40, 2)}</td>
                  </tr>
                ))}
              <tr>
                <td>Debts due now</td>
                <td className="num">-{formatRs(result.liabilities)}</td>
                <td className="num" />
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td>Net zakatable wealth</td>
                <td className="num">{formatRs(result.net)}</td>
                <td className="num">{result.nisabMet ? formatRs(result.zakatDue, 2) : "-"}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div style={{ marginTop: 16 }}>
          <ExportBar
            text={text}
            csvName="zakat-record.csv"
            csvRows={() => [
              ["Item", "Amount (Rs)"],
              ...result.lines.map((l) => [l.label, l.amount]),
              ["Debts due now", -result.liabilities],
              ["Net zakatable wealth", result.net],
              ["Nisab", Number.isFinite(result.nisab) ? result.nisab : ""],
              ["Zakat due", result.zakatDue],
              ["Rates date", s.rateDate],
            ]}
          />
        </div>
      </section>

      <details className="mp-panel mp-adv">
        <summary>Hawl date and payments made this year</summary>
        <div className="mp-grid">
          <Field label="Date you first held nisab" hint="Your Zakat year starts here">
            <input type="date" value={s.hawlStart} onChange={(e) => set({ hawlStart: e.target.value })} />
          </Field>
        </div>
        {hawlDue && (
          <p className="mp-note">
            One lunar year (about {LUNAR_YEAR_DAYS} days) from {s.hawlStart} falls on or near {hawlDue}. Check the exact Islamic date
            with a calendar. {hawlDue <= today ? "That date has passed." : ""}
          </p>
        )}
        <h3>Paid so far</h3>
        {s.paid.map((p) => (
          <div className="mp-item" key={p.id}>
            <Field label="Date">
              <input type="date" value={p.date} onChange={(e) => set({ paid: s.paid.map((x) => (x.id === p.id ? { ...x, date: e.target.value } : x)) })} />
            </Field>
            <Field label="Amount" unit="Rs">
              <input type="text" inputMode="decimal" value={p.amount} onChange={(e) => set({ paid: s.paid.map((x) => (x.id === p.id ? { ...x, amount: e.target.value } : x)) })} />
            </Field>
            <Field label="Note">
              <input value={p.note} onChange={(e) => set({ paid: s.paid.map((x) => (x.id === p.id ? { ...x, note: e.target.value } : x)) })} />
            </Field>
            <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ paid: s.paid.filter((x) => x.id !== p.id) })}>
              Remove
            </button>
          </div>
        ))}
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ paid: [...s.paid, { id: nextId++, date: today, amount: "", note: "" }] })}>
          Add payment
        </button>
        {s.paid.length > 0 && (
          <p>
            Paid {formatRs(paidTotal)}. {result.nisabMet ? `Remaining: ${formatRs(Math.max(0, result.zakatDue - paidTotal), 2)}.` : ""}
          </p>
        )}
      </details>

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
          Remember my holdings on this device
        </label>
        <p className="tk-muted" style={{ margin: "4px 0 0" }}>
          Off by default. When ticked, your figures are saved in this browser only. Untick to delete them.
        </p>
      </div>
    </div>
  );
}

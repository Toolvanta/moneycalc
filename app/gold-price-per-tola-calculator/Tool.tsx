"use client";

import { useEffect, useState } from "react";
import { safeStorage } from "#shared/core";
import { Field, Results } from "#shared/ui";
import { formatLakh, formatRs, parseAmount } from "../../lib/common/numbers";
import {
  buySell,
  fromStored,
  KARATS,
  listTotals,
  shortDate,
  toStored,
  type ItemRow,
  type Karat,
  type Metal,
  type RatePer,
} from "../../lib/gold/gold";
import { goldUnits, tolaMashaRatti, TOLA_G } from "../../lib/unitdesk/local";
import { UnitConverter } from "../_components/UnitConverter";

const ITEMS_KEY = "moneycalc:gold-items:v1";
const RATE_KEY = "moneycalc:gold-rate:v1";

type SavedRate = { rate: string; per: RatePer; date: string };
type SavedRates = Partial<Record<Metal, SavedRate>>;

const today = () => new Date().toISOString().slice(0, 10);
const num = (s: string) => parseAmount(s);
const metalName = (m: Metal) => (m === "gold" ? "Gold" : "Silver");

function readJson(key: string): unknown {
  try {
    const raw = safeStorage.get(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function Value({ grams, metal, rates, setRate }: { grams: number; metal: Metal; rates: SavedRates; setRate: (m: Metal, r: SavedRate) => void }) {
  const saved = rates[metal] ?? { rate: "", per: "tola" as RatePer, date: "" };
  const [karat, setKarat] = useState<Karat>(22);
  const [makingMode, setMakingMode] = useState<"perTola" | "percent">("perTola");
  const [making, setMaking] = useState("");
  const [deduction, setDeduction] = useState("");
  const tmr = tolaMashaRatti(grams);
  const rate = num(saved.rate);
  const k = metal === "gold" ? karat : 24;
  const r = rate > 0 ? buySell(grams, rate, saved.per, metal, k, { mode: makingMode, amount: num(making) }, num(deduction)) : null;

  return (
    <div className="mp-panel" style={{ marginTop: 16 }}>
      <Results items={[{ label: "Tola, masha, ratti", value: `${tmr.tola} tola ${tmr.masha} masha ${formatLakh(tmr.ratti, 2)} ratti` }]} />
      <div className="mp-grid">
        <Field label={`${metalName(metal)} rate${metal === "gold" ? " (24K)" : ""}`} unit="Rs">
          <input
            type="text"
            inputMode="decimal"
            value={saved.rate}
            onChange={(e) => setRate(metal, { rate: e.target.value, per: saved.per, date: today() })}
          />
        </Field>
        <Field label="Rate per">
          <select value={saved.per} onChange={(e) => setRate(metal, { ...saved, per: e.target.value as RatePer, date: today() })}>
            <option value="tola">Tola</option>
            <option value="10g">10 grams</option>
          </select>
        </Field>
        {metal === "gold" && (
          <Field label="Karat">
            <select value={karat} onChange={(e) => setKarat(Number(e.target.value) as Karat)}>
              {KARATS.map((x) => (
                <option key={x} value={x}>
                  {x}K ({x}/24 pure)
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Making charges" unit={makingMode === "percent" ? "%" : "Rs/tola"}>
          <input type="text" inputMode="decimal" value={making} onChange={(e) => setMaking(e.target.value)} />
        </Field>
        <Field label="Making charged">
          <select value={makingMode} onChange={(e) => setMakingMode(e.target.value as typeof makingMode)}>
            <option value="perTola">Per tola</option>
            <option value="percent">Percent of value</option>
          </select>
        </Field>
        <Field label="Deduction on resale" unit="%" hint="What your jeweller cuts when buying back">
          <input type="text" inputMode="decimal" value={deduction} onChange={(e) => setDeduction(e.target.value)} />
        </Field>
      </div>
      {saved.date && saved.rate && (
        <p className="tk-muted" style={{ margin: "8px 0 0" }}>
          Rate you entered on {shortDate(saved.date)}. Check today&apos;s rate with your jeweller before you buy or sell.
        </p>
      )}
      <p className="mp-note">
        Formula: value = grams / {saved.per === "tola" ? "11.6638" : "10"} x rate
        {metal === "gold" ? ` x ${k}/24` : ""}. Buy value adds making charges; sell value takes off the resale deduction. Taxes are not
        included.
      </p>
      {r && (
        <Results
          items={[
            { label: `${metalName(metal)} value`, value: formatRs(r.value), main: true },
            { label: "Making charges", value: formatRs(r.making) },
            { label: "Buy value (with making)", value: formatRs(r.buy), main: true },
            { label: "Sell value (after deduction)", value: formatRs(r.sell) },
          ]}
        />
      )}
    </div>
  );
}

let nextId = 1;
type Row = ItemRow & { id: number; text: string };

export function Tool() {
  const [metal, setMetal] = useState<Metal>("gold");
  const [rates, setRates] = useState<SavedRates>({});
  const [rows, setRows] = useState<Row[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const savedRates = readJson(RATE_KEY);
    const items = fromStored(readJson(ITEMS_KEY)).map((r) => ({ ...r, id: nextId++, text: String(r.weight) }));
    // Saved data is read once after mount so the server HTML matches the first client render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (savedRates && typeof savedRates === "object") setRates(savedRates as SavedRates);
    setRows(items);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) safeStorage.set(ITEMS_KEY, JSON.stringify(toStored(rows)));
  }, [loaded, rows]);

  const setRate = (m: Metal, r: SavedRate) => {
    setRates((prev) => {
      const next = { ...prev, [m]: r };
      safeStorage.set(RATE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const update = (id: number, patch: Partial<Row>) => setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const priceFor = (m: Metal) => {
    const s = rates[m];
    const n = s ? num(s.rate) : NaN;
    return s && n > 0 ? { rate: n, per: s.per } : undefined;
  };
  const totals = listTotals(rows, { gold: priceFor("gold"), silver: priceFor("silver") });

  return (
    <div className="mp-tool">
      <div className="mp-row" role="radiogroup" aria-label="Metal">
        {(["gold", "silver"] as Metal[]).map((m) => (
          <label key={m} className="mp-check">
            <input type="radio" name="metal" checked={metal === m} onChange={() => setMetal(m)} />
            {metalName(m)}
          </label>
        ))}
      </div>

      <UnitConverter units={goldUnits} from="tola" to="g">
        {(grams) => <Value grams={grams} metal={metal} rates={rates} setRate={setRate} />}
      </UnitConverter>

      <section className="mp-panel" aria-labelledby="gold-list">
        <h2 id="gold-list">My jewellery list</h2>
        <p className="tk-muted" style={{ marginTop: 0 }}>
          Add each piece (bangles, ring, set). The list is saved in this browser only and the Zakat calculator can import it.
        </p>
        <div className="mp-list">
          {rows.map((r) => (
            <div className="mp-item" key={r.id}>
              <Field label="Item">
                <input value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} />
              </Field>
              <Field label="Weight" unit={r.unit === "tola" ? "tola" : "g"}>
                <input type="text" inputMode="decimal" value={r.text} onChange={(e) => update(r.id, { text: e.target.value, weight: num(e.target.value) })} />
              </Field>
              <Field label="Unit">
                <select value={r.unit} onChange={(e) => update(r.id, { unit: e.target.value as Row["unit"] })}>
                  <option value="tola">Tola</option>
                  <option value="g">Grams</option>
                </select>
              </Field>
              <Field label="Metal">
                <select value={r.metal} onChange={(e) => update(r.id, { metal: e.target.value as Metal })}>
                  <option value="gold">Gold</option>
                  <option value="silver">Silver</option>
                </select>
              </Field>
              {r.metal === "gold" && (
                <Field label="Karat">
                  <select value={r.karat} onChange={(e) => update(r.id, { karat: Number(e.target.value) as Karat })}>
                    {KARATS.map((x) => (
                      <option key={x} value={x}>
                        {x}K
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setRows((p) => p.filter((x) => x.id !== r.id))}>
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="mp-row" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => setRows((p) => [...p, { id: nextId++, name: "Bangles", weight: NaN, text: "", unit: "tola", karat: 22, metal }])}
          >
            Add item
          </button>
          {rows.length > 0 && (
            <a className="tk-btn tk-btn-sm" href="/zakat-calculator/">
              Send to Zakat calculator
            </a>
          )}
        </div>
        {rows.length > 0 && (
          <div className="mp-table-wrap" style={{ marginTop: 16 }}>
            <table className="mp-table">
              <caption className="tk-sr-only">Totals by metal</caption>
              <thead>
                <tr>
                  <th scope="col">Metal</th>
                  <th scope="col" className="num">Weight (tola)</th>
                  <th scope="col" className="num">Weight (g)</th>
                  <th scope="col" className="num">Pure content (g)</th>
                  <th scope="col" className="num">Value at your rate</th>
                </tr>
              </thead>
              <tbody>
                {(["gold", "silver"] as Metal[])
                  .filter((m) => totals[m].grams > 0)
                  .map((m) => (
                    <tr key={m}>
                      <td>{metalName(m)}</td>
                      <td className="num">{formatLakh(totals[m].grams / TOLA_G, 3)}</td>
                      <td className="num">{formatLakh(totals[m].grams, 2)}</td>
                      <td className="num">{formatLakh(totals[m].pureGrams, 2)}</td>
                      <td className="num">{totals[m].priced ? formatRs(totals[m].value) : `Enter a ${m} rate above`}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <p className="tk-muted">
            On the Zakat calculator, press &quot;Import from gold calculator&quot; to bring this list in.
          </p>
        )}
      </section>
    </div>
  );
}

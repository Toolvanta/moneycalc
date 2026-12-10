"use client";

import { useMemo } from "react";
import { Field } from "#shared/ui";
import { formatRs, parseAmount } from "../../lib/common/numbers";
import { INHERITANCE_DATA } from "../../lib/data/rates";
import {
  amountsFor,
  calculateShares,
  distributableEstate,
  fracText,
  HEIRS,
  toNumber,
  type Gender,
  type HeirCounts,
  type HeirId,
} from "../../lib/inheritance/inheritance";
import { ExampleBanner, ExportBar, Headline, useOptInStore } from "../_components/mp/ui";

type Asset = { id: number; name: string; value: string };
type State = {
  estate: string;
  funeral: string;
  debts: string;
  bequest: string;
  deceased: Gender;
  heirs: HeirCounts;
  otherAgnates: boolean;
  assets: Asset[];
  example: string;
};

const EMPTY: State = {
  estate: "",
  funeral: "",
  debts: "",
  bequest: "",
  deceased: "male",
  heirs: {},
  otherAgnates: false,
  assets: [],
  example: "",
};

const PRESETS: { id: string; label: string; make: () => State }[] = [
  {
    id: "wife-sons",
    label: "Wife, 2 sons, 1 daughter",
    make: () => ({
      ...EMPTY,
      estate: "8500000",
      funeral: "100000",
      debts: "400000",
      deceased: "male",
      heirs: { wife: 1, son: 2, daughter: 1 },
      assets: [
        { id: 1, name: "House in Gulberg", value: "6000000" },
        { id: 2, name: "Gold jewellery", value: "2000000" },
      ],
      example: "wife-sons",
    }),
  },
  {
    id: "husband-mother",
    label: "Husband, mother, 1 daughter",
    make: () => ({ ...EMPTY, estate: "3200000", deceased: "female", heirs: { husband: 1, mother: 1, daughter: 1 }, example: "husband-mother" }),
  },
  {
    id: "parents-daughters",
    label: "Parents and 3 daughters",
    make: () => ({ ...EMPTY, estate: "6000000", deceased: "male", heirs: { father: 1, mother: 1, daughter: 3 }, example: "parents-daughters" }),
  },
];

const SINGLE: HeirId[] = ["husband", "father", "mother", "grandfather", "paternalGrandmother", "maternalGrandmother"];
let nextId = 100;
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

export function Tool() {
  const { state: s, setState, remember, setRemember } = useOptInStore<State>("moneycalc:inheritance:v1", PRESETS[0].make());
  const set = (patch: Partial<State>) => setState((p) => ({ ...p, ...patch, example: "" }));
  const setHeir = (id: HeirId, count: number) => set({ heirs: { ...s.heirs, [id]: count } });

  const estate = useMemo(
    () =>
      distributableEstate({
        estate: parseAmount(s.estate),
        funeral: parseAmount(s.funeral),
        debts: parseAmount(s.debts),
        bequest: parseAmount(s.bequest),
        bequestCap: INHERITANCE_DATA.bequestCap.value,
      }),
    [s.estate, s.funeral, s.debts, s.bequest],
  );
  const outcome = useMemo(
    () => calculateShares({ deceased: s.deceased, heirs: s.heirs, otherAgnates: s.otherAgnates }),
    [s.deceased, s.heirs, s.otherAgnates],
  );
  const ok = outcome.kind === "ok" && estate.errors.length === 0;
  const money = ok && outcome.kind === "ok" ? amountsFor(outcome.heirs, estate.net) : null;
  const assets = s.assets.map((a) => ({ name: a.name || "Asset", value: parseAmount(a.value) })).filter((a) => a.value > 0);

  const visibleHeirs = HEIRS.filter((h) => (s.deceased === "male" ? h.id !== "husband" : h.id !== "wife"));

  const text = () => {
    if (outcome.kind !== "ok" || !money) return "";
    return [
      `Inheritance shares (Hanafi, arithmetic only, not a fatwa)`,
      `Estate to distribute: ${formatRs(estate.net)}`,
      ...outcome.heirs.map((h) => {
        if (h.status === "blocked") return `${h.label}: blocked by ${h.blockedBy}`;
        const m = money.rows.find((r) => r.id === h.id);
        return `${h.label}${h.count > 1 ? ` x${h.count}` : ""}: ${fracText(h.share)} (${pct(toNumber(h.share))}) = ${formatRs(m?.total ?? 0)}${h.count > 1 ? `, ${formatRs(m?.perPerson ?? 0)} each` : ""}`;
      }),
      money.remainder !== 0 ? `Rounding remainder: ${formatRs(money.remainder, 2)}` : "",
      "Worked out with Money Planner (toolvanta-moneycalc.netlify.app). Please confirm with a mufti.",
    ]
      .filter(Boolean)
      .join("\n");
  };

  const csvRows = () => {
    if (outcome.kind !== "ok" || !money) return [["No result"]];
    return [
      ["Heir", "Count", "Share", "Percent", "Per person (Rs)", "Total (Rs)", "Rule"],
      ...outcome.heirs.map((h) => {
        const m = money.rows.find((r) => r.id === h.id);
        return [h.label, h.count, fracText(h.share), pct(toNumber(h.share)), m?.perPerson ?? 0, m?.total ?? 0, h.blockedBy ? `Blocked by ${h.blockedBy}` : h.rule];
      }),
      ["Rounding remainder", "", "", "", "", money.remainder, ""],
    ];
  };

  const amt = (label: string, key: "estate" | "funeral" | "debts" | "bequest", hint?: string) => (
    <Field label={label} unit="Rs" hint={hint}>
      <input type="text" inputMode="decimal" value={s[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<State>)} />
    </Field>
  );

  return (
    <div className="mp-tool">
      <p className="mp-note is-warn" role="note">
        <strong>Arithmetic help, not a fatwa.</strong> These Hanafi rules follow standard fiqh texts and have not yet been checked by a
        scholar for this site. Take the result to a mufti or a recognised Darul Ifta. In Pakistan, succession certificates go through the
        courts or NADRA succession facilitation units.
      </p>
      {s.example && <ExampleBanner onClear={() => setState({ ...EMPTY })} />}

      <section className="mp-panel" aria-labelledby="ih-estate">
        <h2 id="ih-estate">Estate</h2>
        <div className="mp-grid">
          {amt("Estate value", "estate", "Everything the deceased owned")}
          {amt("Funeral costs", "funeral")}
          {amt("Debts", "debts", "Paid before any share")}
          {amt("Bequest (wasiyyah)", "bequest", "To non-heirs, up to one third")}
        </div>
        {[...estate.errors, ...estate.warnings].map((m) => (
          <p key={m} className={estate.errors.includes(m) ? "mp-err" : "mp-note is-warn"}>
            {m}
          </p>
        ))}
      </section>

      <section className="mp-panel" aria-labelledby="ih-heirs">
        <h2 id="ih-heirs">Deceased and surviving relatives</h2>
        <div className="mp-grid">
          <Field label="The deceased was">
            <select
              value={s.deceased}
              onChange={(e) => {
                const g = e.target.value as Gender;
                set({ deceased: g, heirs: { ...s.heirs, husband: 0, wife: 0 } });
              }}
            >
              <option value="male">A man</option>
              <option value="female">A woman</option>
            </select>
          </Field>
          <Field label="School of thought">
            <select value="hanafi" onChange={() => undefined}>
              <option value="hanafi">Hanafi</option>
              <option value="shafii" disabled>
                Shafi&apos;i (not yet verified)
              </option>
              <option value="maliki" disabled>
                Maliki (not yet verified)
              </option>
              <option value="hanbali" disabled>
                Hanbali (not yet verified)
              </option>
              <option value="jafari" disabled>
                Ja&apos;fari (not yet verified)
              </option>
            </select>
          </Field>
        </div>
        <div className="mp-grid" style={{ marginTop: 8 }}>
          {visibleHeirs.map((h) =>
            SINGLE.includes(h.id) ? (
              <label key={h.id} className="mp-check">
                <input type="checkbox" checked={(s.heirs[h.id] ?? 0) > 0} onChange={(e) => setHeir(h.id, e.target.checked ? 1 : 0)} />
                {h.label}
              </label>
            ) : (
              <Field key={h.id} label={h.id === "wife" ? "Wives (1 to 4)" : `${h.label}s`}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={h.max}
                  step={1}
                  value={s.heirs[h.id] ?? 0}
                  onChange={(e) => setHeir(h.id, e.target.value === "" ? 0 : Number(e.target.value))}
                />
              </Field>
            ),
          )}
        </div>
        <label className="mp-check" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={s.otherAgnates} onChange={(e) => set({ otherAgnates: e.target.checked })} />
          Nephews, paternal uncles or male cousins on the father&apos;s side are alive
        </label>
      </section>

      <section className="mp-panel is-result" aria-labelledby="ih-result">
        <h2 id="ih-result" className="tk-sr-only">
          Shares
        </h2>
        {outcome.kind === "invalid" && outcome.messages.map((m) => <p key={m} className="mp-err">{m}</p>)}
        {outcome.kind === "scholar" && (
          <Headline label="This case needs a scholar" value="No figure shown" tone="warn" sub={outcome.messages.join(" ")} />
        )}
        {outcome.kind === "ok" && (
          <>
            <Headline
              label="Estate to distribute"
              value={estate.errors.length ? "-" : formatRs(estate.net)}
              sub={
                estate.errors.length ? "Fix the estate figures above to see amounts." : (
                  <>
                    After funeral costs {formatRs(parseAmount(s.funeral) || 0)}, debts {formatRs(parseAmount(s.debts) || 0)} and a bequest of{" "}
                    {formatRs(estate.bequestApplied)}.
                  </>
                )
              }
            />
            <div className="mp-table-wrap" style={{ marginTop: 16 }}>
              <table className="mp-table">
                <caption className="tk-sr-only">Each heir&apos;s share</caption>
                <thead>
                  <tr>
                    <th scope="col">Heir</th>
                    <th scope="col" className="num">Share</th>
                    <th scope="col" className="num">Percent</th>
                    <th scope="col" className="num">Each</th>
                    <th scope="col" className="num">Total</th>
                    <th scope="col">Rule</th>
                  </tr>
                </thead>
                <tbody>
                  {outcome.heirs.map((h) => {
                    const m = money?.rows.find((r) => r.id === h.id);
                    return (
                      <tr key={h.id}>
                        <td>
                          {h.label}
                          {h.count > 1 ? ` x${h.count}` : ""}
                        </td>
                        <td className="num">{h.status === "blocked" ? "0" : fracText(h.share)}</td>
                        <td className="num">{pct(toNumber(h.share))}</td>
                        <td className="num">{m ? formatRs(m.perPerson) : "-"}</td>
                        <td className="num">{m ? formatRs(m.total) : "-"}</td>
                        <td style={{ whiteSpace: "normal", minWidth: 220 }}>{h.blockedBy ? `Blocked by ${h.blockedBy}` : h.rule}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td className="num">1</td>
                    <td className="num">100%</td>
                    <td />
                    <td className="num">{money ? formatRs(estate.net - money.remainder) : "-"}</td>
                    <td>{money && money.remainder !== 0 ? `Rounding remainder ${formatRs(money.remainder, 2)}` : ""}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="mp-list" style={{ marginTop: 16 }} aria-hidden="true">
              {outcome.heirs
                .filter((h) => h.status !== "blocked")
                .map((h) => (
                  <div key={h.id} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 30%) 1fr auto", gap: 8, alignItems: "center" }}>
                    <span>{h.label}</span>
                    <div className="mp-bar" style={{ width: `${toNumber(h.share) * 100}%` }} />
                    <span>{pct(toNumber(h.share))}</span>
                  </div>
                ))}
            </div>
            <h3>How the shares were worked out</h3>
            <ol>
              {outcome.steps.map((st) => (
                <li key={st}>{st}</li>
              ))}
            </ol>
            {assets.length > 0 && money && (
              <>
                <h3>Assets split by share</h3>
                <div className="mp-table-wrap">
                  <table className="mp-table">
                    <thead>
                      <tr>
                        <th scope="col">Heir (each)</th>
                        {assets.map((a) => (
                          <th key={a.name} scope="col" className="num">
                            {a.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {outcome.heirs
                        .filter((h) => h.status !== "blocked")
                        .map((h) => (
                          <tr key={h.id}>
                            <td>{h.label}</td>
                            {assets.map((a) => (
                              <td key={a.name} className="num">
                                {formatRs(a.value * toNumber(h.perPerson))}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                <p className="tk-muted">Each asset is split by the same fractions. Families often agree to give whole assets and settle the difference in cash.</p>
              </>
            )}
          </>
        )}
        <div style={{ marginTop: 16 }}>
          <ExportBar text={text} csvName="inheritance-shares.csv" csvRows={csvRows} />
        </div>
      </section>

      <details className="mp-panel mp-adv">
        <summary>Split an asset list (house, plot, gold)</summary>
        {s.assets.map((a) => (
          <div className="mp-item" key={a.id}>
            <Field label="Asset">
              <input value={a.name} onChange={(e) => set({ assets: s.assets.map((x) => (x.id === a.id ? { ...x, name: e.target.value } : x)) })} />
            </Field>
            <Field label="Value" unit="Rs">
              <input
                type="text"
                inputMode="decimal"
                value={a.value}
                onChange={(e) => set({ assets: s.assets.map((x) => (x.id === a.id ? { ...x, value: e.target.value } : x)) })}
              />
            </Field>
            <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ assets: s.assets.filter((x) => x.id !== a.id) })}>
              Remove
            </button>
          </div>
        ))}
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ assets: [...s.assets, { id: nextId++, name: "", value: "" }] })}>
          Add asset
        </button>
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
          Remember on this device
        </label>
        <p className="tk-muted" style={{ margin: "4px 0 0" }}>
          Off by default. Estate details stay in this browser only when ticked. Untick to delete them.
        </p>
      </div>
    </div>
  );
}

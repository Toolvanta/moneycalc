"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Field } from "#shared/ui";
import { formatRs, parseAmount } from "../../../lib/common/numbers";
import { computeBill, nextSlabInfo, protectedCheck, unitsFromReadings } from "../../../lib/electricity/bill";
import {
  DISCOS,
  verifiedTariffs,
  type ConsumerTariff,
  type SurchargeKind,
  type SurchargeLine,
  type TariffMethod,
} from "../../../lib/electricity/tariffs";
import { ExampleBanner, ExportBar, Headline, readQuery, shareUrlFor, useStored } from "../mp/ui";

type SlabRow = { upTo: string; rate: string };
type LineRow = { id: string; label: string; kind: SurchargeKind; value: string; on: boolean };
type State = {
  company: string;
  verifiedId: string;
  consumer: string;
  method: TariffMethod;
  slabs: SlabRow[];
  fixed: string;
  lines: LineRow[];
  mode: "units" | "readings";
  units: string;
  prev: string;
  curr: string;
  rollover: boolean;
  month: string;
  history: string[];
  limit: string;
  example: boolean;
};

const CONSUMERS = [
  { id: "protected", label: "Residential, protected" },
  { id: "non-protected", label: "Residential, non-protected" },
  { id: "commercial", label: "Commercial" },
];
const KIND_LABEL: Record<SurchargeKind, string> = {
  "per-unit": "Rs per unit",
  "percent-energy": "% of energy",
  "percent-subtotal": "% of subtotal",
  fixed: "Rs fixed",
};

const thisMonth = () => new Date().toISOString().slice(0, 7);

// Round illustration figures only. The banner tells the user these are not a real tariff.
const EXAMPLE_SLABS: SlabRow[] = [
  { upTo: "100", rate: "10" },
  { upTo: "200", rate: "20" },
  { upTo: "300", rate: "30" },
  { upTo: "", rate: "40" },
];
const LINE_DEFS: Omit<LineRow, "value" | "on">[] = [
  { id: "fpa", label: "Fuel price adjustment", kind: "per-unit" },
  { id: "qta", label: "Quarterly tariff adjustment", kind: "per-unit" },
  { id: "ed", label: "Electricity duty", kind: "percent-energy" },
  { id: "tv", label: "TV fee", kind: "fixed" },
  { id: "gst", label: "Sales tax (GST)", kind: "percent-subtotal" },
];
const EXAMPLE_VALUES: Record<string, [string, boolean]> = {
  fpa: ["1", true],
  qta: ["0", false],
  ed: ["1", true],
  tv: ["50", true],
  gst: ["10", true],
};

const example = (): State => ({
  company: "lesco",
  verifiedId: "",
  consumer: "non-protected",
  method: "telescopic",
  slabs: EXAMPLE_SLABS.map((s) => ({ ...s })),
  fixed: "0",
  lines: LINE_DEFS.map((d) => ({ ...d, value: EXAMPLE_VALUES[d.id][0], on: EXAMPLE_VALUES[d.id][1] })),
  mode: "units",
  units: "250",
  prev: "",
  curr: "",
  rollover: false,
  month: thisMonth(),
  history: ["", "", "", "", "", ""],
  limit: "",
  example: true,
});

const blank = (company: string, consumer: string, history: string[]): State => ({
  ...example(),
  company,
  consumer,
  history,
  slabs: [{ upTo: "", rate: "" }],
  fixed: "",
  lines: LINE_DEFS.map((d) => ({ ...d, value: "", on: false })),
  units: "",
  example: false,
});

const PRESETS = [
  { label: "Lahore flat, 180 units, LESCO", company: "lesco", units: "180" },
  { label: "Karachi house with two A/Cs in June, K-Electric", company: "kelectric", units: "650", month: "06" },
  { label: "Islamabad apartment, IESCO, 95 units", company: "iesco", units: "95" },
];

const toTariff = (s: State): ConsumerTariff => ({
  id: s.consumer,
  label: s.consumer,
  method: s.method,
  fixedCharge: s.fixed.trim() === "" ? 0 : parseAmount(s.fixed),
  slabs: s.slabs.map((r, i) => ({
    upTo: i === s.slabs.length - 1 && r.upTo.trim() === "" ? null : parseAmount(r.upTo),
    rate: parseAmount(r.rate),
  })),
});
const toLines = (s: State): SurchargeLine[] =>
  s.lines.map((l) => ({ id: l.id, label: l.label, kind: l.kind, value: parseAmount(l.value), defaultOn: l.on }));

const encSlabs = (rows: SlabRow[]) => rows.map((r) => `${r.upTo}:${r.rate}`).join(",");
const encLines = (rows: LineRow[]) => rows.map((l) => `${l.id}:${l.value}:${l.on ? 1 : 0}`).join(",");

export function ElectricityTool() {
  const { state: s, setState, ready, reset } = useStored<State>("moneycalc:electricity:v1", example());
  const set = (patch: Partial<State>) => setState((p) => ({ ...p, ...patch }));
  const verified = useMemo(() => verifiedTariffs(), []);
  const queryRead = useRef(false);

  // Share links carry the inputs in the query. Read once after saved data has loaded.
  useEffect(() => {
    if (!ready || queryRead.current) return;
    queryRead.current = true;
    const q = readQuery();
    if (!q.has("u") && !q.has("sl")) return;
    const patch: Partial<State> = { example: false };
    if (q.get("co")) patch.company = q.get("co") ?? "";
    if (q.get("ct")) patch.consumer = q.get("ct") ?? "";
    if (q.get("m") === "single-slab" || q.get("m") === "telescopic") patch.method = q.get("m") as TariffMethod;
    if (q.get("u")) patch.units = q.get("u") ?? "";
    if (q.get("fc")) patch.fixed = q.get("fc") ?? "";
    const sl = q.get("sl");
    if (sl) patch.slabs = sl.split(",").map((p) => ({ upTo: p.split(":")[0] ?? "", rate: p.split(":")[1] ?? "" }));
    const ln = q.get("ln");
    if (ln) {
      const map = new Map(ln.split(",").map((p) => [p.split(":")[0], p.split(":")]));
      patch.lines = LINE_DEFS.map((d) => {
        const v = map.get(d.id);
        return { ...d, value: v?.[1] ?? "", on: v?.[2] === "1" };
      });
    }
    setState((p) => ({ ...p, ...patch, mode: "units" }));
  }, [ready, setState]);

  const reading = s.mode === "readings" ? unitsFromReadings(parseAmount(s.prev), parseAmount(s.curr), s.rollover) : null;
  const units = reading ? reading.units : parseAmount(s.units);
  const tariff = toTariff(s);
  const lines = toLines(s);
  const bill = computeBill(tariff, lines, units);
  const next = bill.errors.length ? null : nextSlabInfo(tariff, lines, units);
  const disco = DISCOS.find((d) => d.id === s.company);
  const companyName = verified.find((v) => v.id === s.verifiedId)?.name ?? disco?.name ?? "Your company";
  const ok = !reading?.error && bill.errors.length === 0;

  const [whatIf, setWhatIf] = useState<number | null>(null);
  const wiUnits = whatIf ?? (Number.isFinite(units) ? Math.round(units) : 0);
  const wiMax = Math.max(600, Math.ceil((Number.isFinite(units) ? units : 0) * 2));
  const wi = ok ? computeBill(tariff, lines, wiUnits) : null;

  const history = s.history.map(parseAmount);
  const pc = protectedCheck(history, parseAmount(s.limit));

  const pickVerified = (id: string) => {
    const t = verified.find((v) => v.id === id);
    if (!t) return set({ verifiedId: "" });
    const c = t.consumers.find((x) => x.id === s.consumer) ?? t.consumers[0];
    set({
      verifiedId: id,
      example: false,
      consumer: c?.id ?? s.consumer,
      method: c?.method ?? s.method,
      fixed: String(c?.fixedCharge ?? 0),
      slabs: c ? c.slabs.map((x) => ({ upTo: x.upTo === null ? "" : String(x.upTo), rate: String(x.rate) })) : s.slabs,
      lines: t.surcharges.map((l) => ({ id: l.id, label: l.label, kind: l.kind, value: String(l.value), on: l.defaultOn })),
    });
  };
  const verifiedPick = verified.find((v) => v.id === s.verifiedId);
  const missingConsumer = verifiedPick && !verifiedPick.consumers.some((c) => c.id === s.consumer);

  const text = () =>
    [
      `Electricity bill estimate, ${companyName}, ${s.month}`,
      `${units} units, ${CONSUMERS.find((c) => c.id === s.consumer)?.label ?? s.consumer}`,
      ...bill.lines.map((l) => `${l.label}: ${formatRs(l.amount, 2)}`),
      `Total payable: ${formatRs(bill.payable)}`,
      next ? `${next.unitsMore} more units moves you to the next slab: about ${formatRs(next.extra)} more` : "",
      s.verifiedId ? "" : "Rates typed from my own bill.",
      "Estimated with Money Planner (toolvanta-moneycalc.netlify.app)",
    ]
      .filter(Boolean)
      .join("\n");

  const slabLabel = (i: number) => {
    const from = i === 0 ? 0 : parseAmount(s.slabs[i - 1].upTo);
    return i === 0 ? "1" : `${Number.isFinite(from) ? from + 1 : "?"}`;
  };

  return (
    <div className="mp-tool">
      {s.example && (
        <ExampleBanner
          label="Example loaded. These are round example rates for illustration, not a real tariff. Type the rates printed on your bill."
          onClear={() => set(blank(s.company, s.consumer, s.history))}
        />
      )}

      <section className="mp-panel" aria-labelledby="el-in">
        <h2 id="el-in">Your meter</h2>
        <div className="mp-grid">
          <Field label="Distribution company">
            <select value={s.verifiedId || s.company} onChange={(e) => (verified.some((v) => v.id === e.target.value) ? pickVerified(e.target.value) : set({ company: e.target.value, verifiedId: "" }))}>
              {verified.length > 0 && (
                <optgroup label="Verified tariffs">
                  {verified.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.region})
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Rates from my bill">
                {DISCOS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.region})
                  </option>
                ))}
              </optgroup>
            </select>
          </Field>
          <Field label="Consumer type">
            <select value={s.consumer} onChange={(e) => set({ consumer: e.target.value })}>
              {CONSUMERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Billing month">
            <input type="month" value={s.month} onChange={(e) => set({ month: e.target.value })} />
          </Field>
          <Field label="Enter">
            <select value={s.mode} onChange={(e) => set({ mode: e.target.value as State["mode"] })}>
              <option value="units">Units used</option>
              <option value="readings">Meter readings</option>
            </select>
          </Field>
          {s.mode === "units" ? (
            <Field label="Units this month" unit="kWh">
              <input className="mp-ltr" type="text" inputMode="decimal" value={s.units} onChange={(e) => set({ units: e.target.value })} />
            </Field>
          ) : (
            <>
              <Field label="Previous reading">
                <input className="mp-ltr" type="text" inputMode="decimal" value={s.prev} onChange={(e) => set({ prev: e.target.value, rollover: false })} />
              </Field>
              <Field label="Current reading">
                <input className="mp-ltr" type="text" inputMode="decimal" value={s.curr} onChange={(e) => set({ curr: e.target.value, rollover: false })} />
              </Field>
            </>
          )}
        </div>
        {reading?.error && (
          <p className="mp-err">
            {reading.error}{" "}
            {reading.error.includes("roll over") && (
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ rollover: true })}>
                Yes, it rolled over
              </button>
            )}
          </p>
        )}
        {reading?.rolledOver && <p className="mp-note">Counted as a rollover past 999,999: {reading.units} units.</p>}
        {missingConsumer && <p className="mp-err">No verified tariff for this consumer type at {verifiedPick?.name}. No estimate is shown.</p>}
      </section>

      <details className="mp-panel mp-adv" open={!s.verifiedId}>
        <summary>Tariff rates {s.verifiedId ? `(${verifiedPick?.source ?? ""})` : "from your bill"}</summary>
        {!s.verifiedId && (
          <p className="mp-note is-warn">
            No company tariff on this site has been verified yet, so nothing is filled in for you. Copy the slab rates and the other
            lines from the back of your printed bill or the current NEPRA notification.
          </p>
        )}
        <div className="mp-grid">
          <Field label="Slab method">
            <select value={s.method} onChange={(e) => set({ method: e.target.value as TariffMethod })}>
              <option value="telescopic">Telescopic (each slab at its own rate)</option>
              <option value="single-slab">Single slab (all units at one rate)</option>
            </select>
          </Field>
          <Field label="Fixed charge per month" unit="Rs">
            <input type="text" inputMode="decimal" value={s.fixed} onChange={(e) => set({ fixed: e.target.value })} />
          </Field>
        </div>
        <div className="mp-list" style={{ marginTop: 8 }}>
          {s.slabs.map((r, i) => (
            <div className="mp-item" key={i}>
              <span>Slab {i + 1}: from unit {slabLabel(i)}</span>
              <Field label="Up to" unit="units" hint={i === s.slabs.length - 1 ? "Blank means no upper limit" : undefined}>
                <input className="mp-ltr" type="text" inputMode="decimal" value={r.upTo} onChange={(e) => set({ slabs: s.slabs.map((x, j) => (j === i ? { ...x, upTo: e.target.value } : x)) })} />
              </Field>
              <Field label="Rate" unit="Rs/unit">
                <input className="mp-ltr" type="text" inputMode="decimal" value={r.rate} onChange={(e) => set({ slabs: s.slabs.map((x, j) => (j === i ? { ...x, rate: e.target.value } : x)) })} />
              </Field>
              {s.slabs.length > 1 && (
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => set({ slabs: s.slabs.filter((_, j) => j !== i) })}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" style={{ marginTop: 8 }} onClick={() => set({ slabs: [...s.slabs, { upTo: "", rate: "" }] })}>
          Add slab
        </button>
        <h3>Other bill lines</h3>
        <div className="mp-list">
          {s.lines.map((l) => (
            <div className="mp-item" key={l.id}>
              <label className="mp-check">
                <input type="checkbox" checked={l.on} onChange={(e) => set({ lines: s.lines.map((x) => (x.id === l.id ? { ...x, on: e.target.checked } : x)) })} />
                {l.label}
              </label>
              <Field label="Amount" unit={KIND_LABEL[l.kind]}>
                <input className="mp-ltr" type="text" inputMode="decimal" value={l.value} onChange={(e) => set({ lines: s.lines.map((x) => (x.id === l.id ? { ...x, value: e.target.value } : x)) })} />
              </Field>
            </div>
          ))}
        </div>
      </details>

      <section className="mp-panel is-result" aria-labelledby="el-res">
        <h2 id="el-res" className="tk-sr-only">
          Estimated bill
        </h2>
        {ok && !missingConsumer ? (
          <Headline
            label={`Estimated bill, ${companyName}`}
            value={formatRs(bill.payable)}
            sub={
              <>
                {units} units, about {Number.isFinite(bill.costPerUnit) ? formatRs(bill.costPerUnit, 2) : "-"} per unit overall.
              </>
            }
          />
        ) : (
          <Headline label="Estimated bill" value="-" />
        )}
        {bill.errors.map((e) => (
          <p key={e} className="mp-err">
            {e}
          </p>
        ))}
        {bill.warnings.map((w) => (
          <p key={w} className="mp-note is-warn">
            {w}
          </p>
        ))}
        {ok && next && (
          <p className="mp-note is-warn">
            {next.unitsMore} more units moves you to the next slab: about {formatRs(next.extra)} more.
          </p>
        )}
        {ok && !missingConsumer && (
          <>
            <div className="mp-table-wrap" style={{ marginTop: 16 }}>
              <table className="mp-table">
                <caption className="tk-sr-only">Bill breakdown</caption>
                <thead>
                  <tr>
                    <th scope="col">Line</th>
                    <th scope="col">Detail</th>
                    <th scope="col" className="num">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bill.slabUse.map((u) => (
                    <tr key={`s${u.index}`}>
                      <td>Slab {u.index + 1}</td>
                      <td>
                        {u.units} x Rs {u.rate}
                      </td>
                      <td className="num">{formatRs(u.amount, 2)}</td>
                    </tr>
                  ))}
                  {bill.lines.map((l) => (
                    <tr key={l.id}>
                      <td>{l.label}</td>
                      <td>{l.detail}</td>
                      <td className="num">{formatRs(l.amount, 2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total payable</td>
                    <td>rounded</td>
                    <td className="num">{formatRs(bill.payable)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div style={{ marginTop: 16 }}>
              <ExportBar
                text={text}
                csvName="electricity-bill-estimate.csv"
                csvRows={() => [
                  ["Line", "Detail", "Amount (Rs)"],
                  ...bill.slabUse.map((u) => [`Slab ${u.index + 1}`, `${u.units} x ${u.rate}`, u.amount]),
                  ...bill.lines.map((l) => [l.label, l.detail, l.amount]),
                  ["Total payable", "", bill.payable],
                ]}
                shareUrl={() =>
                  shareUrlFor({ co: s.company, ct: s.consumer, m: s.method, u: units, sl: encSlabs(s.slabs), fc: s.fixed, ln: encLines(s.lines) })
                }
              />
            </div>
          </>
        )}
      </section>

      {wi && (
        <details className="mp-panel mp-adv">
          <summary>What if I use more or fewer units?</summary>
          <Field label={`Units: ${wiUnits}`}>
            <input type="range" min={0} max={wiMax} step={1} value={wiUnits} onChange={(e) => setWhatIf(Number(e.target.value))} />
          </Field>
          <p>
            {wiUnits} units: about <strong>{formatRs(wi.payable)}</strong> (slab {wi.slabIndex + 1}).{" "}
            {Number.isFinite(bill.payable) && `That is ${formatRs(wi.payable - bill.payable)} compared with this month.`}
          </p>
          <div className="mp-bar" style={{ width: `${Math.min(100, (wi.payable / Math.max(1, computeBill(tariff, lines, wiMax).payable)) * 100)}%` }} />
        </details>
      )}

      <details className="mp-panel mp-adv">
        <summary>Six-month history and protected status</summary>
        <div className="mp-grid">
          {s.history.map((h, i) => (
            <Field key={i} label={`${6 - i} month${i === 5 ? "" : "s"} ago`} unit="kWh">
              <input className="mp-ltr" type="text" inputMode="decimal" value={h} onChange={(e) => set({ history: s.history.map((x, j) => (j === i ? e.target.value : x)) })} />
            </Field>
          ))}
          <Field label="Protected limit per month" unit="kWh" hint="From the current NEPRA rule for your company">
            <input className="mp-ltr" type="text" inputMode="decimal" value={s.limit} onChange={(e) => set({ limit: e.target.value })} />
          </Field>
        </div>
        {pc.complete ? (
          <p className={pc.eligible ? "mp-note" : "mp-note is-warn"}>
            {pc.eligible
              ? `All six months are at or under ${s.limit} units, so you meet the limit you entered.`
              : `${pc.monthsOver} month(s) went over ${s.limit} units (highest ${pc.highest}). On the limit you entered you would not stay protected.`}
          </p>
        ) : (
          <p className="tk-muted">Fill all six months and the limit to check. The site does not assume a limit because it has not been verified.</p>
        )}
      </details>

      <div className="mp-panel mp-noprint">
        <p className="mp-row" style={{ margin: 0 }}>
          <strong>Examples:</strong>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="tk-btn tk-btn-ghost tk-btn-sm"
              onClick={() =>
                set({ company: p.company, verifiedId: "", units: p.units, mode: "units", month: p.month ? `${new Date().getFullYear()}-${p.month}` : s.month })
              }
            >
              {p.label}
            </button>
          ))}
        </p>
        <p className="mp-row" style={{ margin: "8px 0 0" }}>
          <span className="tk-muted">Your company, rates and history are saved in this browser only.</span>
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => reset(example())}>
            Reset this tool
          </button>
        </p>
      </div>
    </div>
  );
}

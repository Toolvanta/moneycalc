"use client";

import { useEffect, useMemo, useState } from "react";
import { Field } from "#shared/ui";
import { formatRs, parseAmount } from "../../lib/common/numbers";
import { calculatePlan, cheapestPlan, monthsToSaveInstead, type DownMode } from "../../lib/installment/installment";
import { ExampleBanner, ExportBar, Headline, readQuery, shareUrlFor, useStored } from "../_components/mp/ui";

type PlanText = {
  label: string;
  cash: string;
  down: string;
  downMode: DownMode;
  inst: string;
  months: string;
  fee: string;
  reg: string;
  ins: string;
  balloon: string;
  lateFee: string;
  lateMonths: string;
};

type State = { plans: PlanText[]; saveReturn: string; example: boolean };

const blank = (label: string, months = "12"): PlanText => ({
  label,
  cash: "",
  down: "",
  downMode: "amount",
  inst: "",
  months,
  fee: "",
  reg: "",
  ins: "",
  balloon: "",
  lateFee: "",
  lateMonths: "",
});

// Made-up round figures so the page opens with a worked example. Not real prices or markups.
const EXAMPLE: State = {
  example: true,
  saveReturn: "0",
  plans: [
    { ...blank("Dealer A, 12 months"), cash: "150000", down: "30000", inst: "11500", fee: "2000" },
    { ...blank("Dealer B, 24 months", "24"), cash: "150000", down: "25", downMode: "percent", inst: "6400", reg: "5000" },
  ],
};

const EMPTY: State = { example: false, saveReturn: "0", plans: [blank("Plan A")] };

const PRESETS: { label: string; plan: PlanText }[] = [
  { label: "70cc bike, 12 months", plan: blank("70cc bike, 12 months", "12") },
  { label: "125cc, 24 months, with registration", plan: blank("125cc, 24 months, with registration", "24") },
];

const KEYS: (keyof PlanText)[] = ["label", "cash", "down", "downMode", "inst", "months", "fee", "reg", "ins", "balloon", "lateFee", "lateMonths"];
const v = parseAmount;
const pct = (n: number) => (Number.isFinite(n) ? `${n.toFixed(1)}%` : "-");

export function Tool() {
  const { state: s, setState, reset } = useStored<State>("moneycalc:bike-plans:v1", EXAMPLE);
  const [view, setView] = useState(0);

  useEffect(() => {
    const q = readQuery();
    if (!q.has("p0cash")) return;
    const plans: PlanText[] = [];
    for (let i = 0; i < 3; i++) {
      if (!q.has(`p${i}cash`)) break;
      const p = blank(`Plan ${i + 1}`);
      for (const k of KEYS) {
        const val = q.get(`p${i}${k}`);
        if (val !== null) (p as Record<string, string>)[k] = val;
      }
      if (p.downMode !== "percent") p.downMode = "amount";
      plans.push(p);
    }
    // Share links are read once after mount so the static HTML stays the same for everyone.
    if (plans.length) setState({ plans, saveReturn: q.get("ret") ?? "0", example: false });
  }, [setState]);

  const results = useMemo(
    () =>
      s.plans.map((p) =>
        calculatePlan({
          label: p.label,
          cashPrice: v(p.cash),
          downPayment: v(p.down),
          downMode: p.downMode,
          instalment: v(p.inst),
          months: v(p.months),
          processingFee: v(p.fee),
          registration: v(p.reg),
          insurance: v(p.ins),
          balloon: v(p.balloon),
          lateFee: v(p.lateFee),
          lateMonths: v(p.lateMonths),
        }),
      ),
    [s.plans],
  );
  const best = cheapestPlan(results);
  const maxTotal = Math.max(1, ...results.map((r) => (r.errors.length ? 0 : r.totalWithLateFees)));
  const shown = Math.min(view, s.plans.length - 1);
  const sel = results[shown];
  const selPlan = s.plans[shown];

  const edit = (i: number, patch: Partial<PlanText>) =>
    setState((prev) => ({ ...prev, example: false, plans: prev.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));

  const saveMonths =
    sel && !sel.errors.length ? monthsToSaveInstead(v(selPlan.cash), sel.downAmount, v(selPlan.inst), v(s.saveReturn) || 0) : NaN;

  const text = () =>
    [
      "Bike instalment comparison",
      ...s.plans.map((p, i) => {
        const r = results[i];
        if (r.errors.length) return `${p.label}: ${r.errors[0]}`;
        return `${p.label}: total ${formatRs(r.totalPaid)}, extra over cash ${formatRs(r.extraOverCash)}, about ${pct(r.effectiveAnnualPct)} a year${i === best ? " (cheapest)" : ""}`;
      }),
      "Worked out with Money Planner (toolvanta-moneycalc.netlify.app)",
    ].join("\n");

  const field = (i: number, label: string, key: keyof PlanText, unit?: string) => (
    <Field label={label} unit={unit}>
      <input type="text" inputMode="decimal" value={s.plans[i][key]} onChange={(e) => edit(i, { [key]: e.target.value })} />
    </Field>
  );

  return (
    <div className="mp-tool">
      {s.example && (
        <ExampleBanner
          label="Example loaded. These are made-up round figures; type your dealer's quote."
          onClear={() => reset({ ...EMPTY, plans: [blank("Plan A")] })}
        />
      )}

      <div className="bk-plans">
        {s.plans.map((p, i) => (
          <section className="mp-panel" key={i} aria-label={p.label || `Plan ${i + 1}`}>
            <div className="mp-grid">
              <Field label="Plan name">
                <input value={p.label} onChange={(e) => edit(i, { label: e.target.value })} />
              </Field>
              {field(i, "Cash price", "cash", "Rs")}
              <Field label="Down payment" unit={p.downMode === "percent" ? "%" : "Rs"}>
                <input type="text" inputMode="decimal" value={p.down} onChange={(e) => edit(i, { down: e.target.value })} />
              </Field>
              <Field label="Down payment as">
                <select value={p.downMode} onChange={(e) => edit(i, { downMode: e.target.value as DownMode })}>
                  <option value="amount">Amount</option>
                  <option value="percent">Percent of cash price</option>
                </select>
              </Field>
              {field(i, "Monthly instalment", "inst", "Rs")}
              {field(i, "Months (3 to 36)", "months")}
            </div>
            <details className="mp-adv" style={{ marginTop: 8 }}>
              <summary>One-time charges, last payment and late fees</summary>
              <div className="mp-grid">
                {field(i, "Processing fee", "fee", "Rs")}
                {field(i, "Registration", "reg", "Rs")}
                {field(i, "Insurance", "ins", "Rs")}
                {field(i, "Extra with last instalment", "balloon", "Rs")}
                {field(i, "Your late fee per month", "lateFee", "Rs")}
                {field(i, "Months paid late", "lateMonths")}
              </div>
            </details>
            {results[i].errors.map((e) => (
              <p key={e} className="mp-err">
                {e}
              </p>
            ))}
            {results[i].warnings.map((w) => (
              <p key={w} className="mp-note is-warn">
                {w}
              </p>
            ))}
            {s.plans.length > 1 && (
              <button
                type="button"
                className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint"
                style={{ marginTop: 8 }}
                onClick={() => setState((prev) => ({ ...prev, plans: prev.plans.filter((_, j) => j !== i) }))}
              >
                Remove plan
              </button>
            )}
          </section>
        ))}
      </div>

      <div className="mp-row mp-noprint">
        {s.plans.length < 3 && (
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => setState((prev) => ({ ...prev, plans: [...prev.plans, blank(`Plan ${prev.plans.length + 1}`)] }))}
          >
            Add a plan to compare
          </button>
        )}
        {PRESETS.map((pr) => (
          <button
            key={pr.label}
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            disabled={s.plans.length >= 3}
            onClick={() => setState((prev) => ({ ...prev, example: false, plans: [...prev.plans, { ...pr.plan }].slice(0, 3) }))}
          >
            Add: {pr.label}
          </button>
        ))}
      </div>

      <section className="mp-panel is-result" aria-labelledby="bk-result">
        <h2 id="bk-result" className="tk-sr-only">
          Comparison
        </h2>
        {best >= 0 ? (
          <Headline
            label={s.plans.length > 1 ? `Cheapest plan: ${s.plans[best].label}` : "Total you will pay"}
            value={formatRs(results[best].totalPaid)}
            sub={`${formatRs(results[best].extraOverCash)} over the cash price, about ${pct(results[best].effectiveAnnualPct)} a year effective.`}
          />
        ) : (
          <Headline label="Enter a plan" value="-" />
        )}

        <div className="mp-table-wrap" style={{ marginTop: 16 }}>
          <table className="mp-table">
            <thead>
              <tr>
                <th scope="col">Plan</th>
                <th scope="col" className="num">Total paid</th>
                <th scope="col" className="num">Extra over cash</th>
                <th scope="col" className="num">Flat markup</th>
                <th scope="col" className="num">Real yearly rate</th>
                <th scope="col" className="num">With late fees</th>
              </tr>
            </thead>
            <tbody>
              {s.plans.map((p, i) => {
                const r = results[i];
                const bad = r.errors.length > 0;
                return (
                  <tr key={i}>
                    <td>
                      {p.label}
                      {i === best && s.plans.length > 1 ? " (cheapest)" : ""}
                    </td>
                    <td className="num">{bad ? "-" : formatRs(r.totalPaid)}</td>
                    <td className="num">{bad ? "-" : formatRs(r.extraOverCash)}</td>
                    <td className="num">{bad ? "-" : pct(r.flatMarkupPct)}</td>
                    <td className="num">{bad ? "-" : pct(r.effectiveAnnualPct)}</td>
                    <td className="num">{bad ? "-" : formatRs(r.totalWithLateFees)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="bk-bars" role="img" aria-label="Total paid by plan, shown in the table above">
          {s.plans.map((p, i) =>
            results[i].errors.length ? null : (
              <div key={i} className="bk-bar-row">
                <span>{p.label}</span>
                <div className="mp-bar" style={{ width: `${(results[i].totalWithLateFees / maxTotal) * 100}%`, opacity: i === best ? 1 : 0.55 }} />
              </div>
            ),
          )}
        </div>

        <div style={{ marginTop: 16 }}>
          <ExportBar
            text={text}
            csvName="bike-installment-schedule.csv"
            csvRows={() => [
              ["Plan", "Month", "Payment (Rs)", "Paid to date (Rs)", "Remaining (Rs)"],
              ...s.plans.flatMap((p, i) => results[i].schedule.map((r) => [p.label, r.month, Math.round(r.payment), Math.round(r.paidToDate), Math.round(r.remaining)])),
            ]}
            shareUrl={() => {
              const params: Record<string, string> = { ret: s.saveReturn };
              s.plans.forEach((p, i) => KEYS.forEach((k) => (params[`p${i}${k}`] = p[k])));
              return shareUrlFor(params);
            }}
          />
        </div>
      </section>

      {sel && !sel.errors.length && (
        <details className="mp-panel mp-adv">
          <summary>Month-by-month schedule and saving instead</summary>
          {s.plans.length > 1 && (
            <Field label="Show plan">
              <select value={shown} onChange={(e) => setView(Number(e.target.value))}>
                {s.plans.map((p, i) => (
                  <option key={i} value={i}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="mp-table-wrap" style={{ marginTop: 8 }}>
            <table className="mp-table">
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col" className="num">Payment</th>
                  <th scope="col" className="num">Paid to date</th>
                  <th scope="col" className="num">Still to pay</th>
                </tr>
              </thead>
              <tbody>
                {sel.schedule.map((r) => (
                  <tr key={r.month}>
                    <td>{r.month === 0 ? "At purchase" : r.month}</td>
                    <td className="num">{formatRs(r.payment)}</td>
                    <td className="num">{formatRs(r.paidToDate)}</td>
                    <td className="num">{formatRs(r.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>Save instead and buy for cash</h3>
          <div className="mp-grid">
            <Field label="Yearly return on your savings" unit="%" hint="0 for cash kept aside. Use your own bank's rate.">
              <input type="text" inputMode="decimal" value={s.saveReturn} onChange={(e) => setState((p) => ({ ...p, saveReturn: e.target.value }))} />
            </Field>
          </div>
          <p>
            {Number.isFinite(saveMonths)
              ? `Putting ${formatRs(v(selPlan.inst))} aside each month after the down payment, you could pay ${formatRs(v(selPlan.cash))} cash in about ${saveMonths} months and keep ${formatRs(Math.max(0, sel.extraOverCash))}.`
              : "With this instalment the cash price is not reached by saving."}{" "}
            The <a href="/savings-goal-planner/">savings goal planner</a> can model this in more detail.
          </p>
        </details>
      )}
    </div>
  );
}

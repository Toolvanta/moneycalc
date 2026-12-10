"use client";

// Month-to-month history for the budget planner. Loaded with React.lazy only when opened.
import { useEffect, useState } from "react";
import { safeStorage } from "#shared/core";
import { compareSnapshots, HISTORY_MAX, isMonthKey, upsertSnapshot, type MonthSnapshot } from "../../../lib/budgetbench/history";

export const HISTORY_KEY = "moneycalc:budget-history:v1";

function readHistory(): MonthSnapshot[] {
  try {
    const raw = safeStorage.get(HISTORY_KEY);
    const list = raw ? (JSON.parse(raw) as MonthSnapshot[]) : [];
    return Array.isArray(list) ? list.filter((s) => s && isMonthKey(s.month) && Array.isArray(s.items)) : [];
  } catch {
    return [];
  }
}

const monthLabel = (m: string) => {
  const d = new Date(`${m}-01T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? m : d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
};

export default function HistoryPanel({ current, fmt }: { current: (month: string) => MonthSnapshot; fmt: (n: number) => string }) {
  const [list, setList] = useState<MonthSnapshot[]>([]);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const saved = readHistory();
    // Read once after mount so the server HTML and first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setList(saved);
    if (saved.length >= 2) {
      setB(saved[0].month);
      setA(saved[1].month);
    }
  }, []);

  const write = (next: MonthSnapshot[]) => {
    setList(next);
    safeStorage.set(HISTORY_KEY, JSON.stringify(next));
  };

  const save = () => {
    if (!isMonthKey(month)) {
      setMsg("Pick a month first.");
      return;
    }
    const replaced = list.some((s) => s.month === month);
    const next = upsertSnapshot(list, current(month));
    write(next);
    setMsg(`${replaced ? "Updated" : "Saved"} ${monthLabel(month)}. ${next.length} of ${HISTORY_MAX} months kept.`);
    if (!b) setB(month);
    else if (!a && month !== b) setA(month);
  };

  const sa = list.find((s) => s.month === a);
  const sb = list.find((s) => s.month === b);
  const cmp = sa && sb && sa.month !== sb.month ? compareSnapshots(sa, sb) : null;
  const sign = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `-${fmt(-n)}` : "0");

  const options = list.map((s) => (
    <option key={s.month} value={s.month}>
      {monthLabel(s.month)}
    </option>
  ));

  return (
    <div className="pb-subcard pb-history">
      <div className="pb-inline-fields">
        <label className="tk-field">
          <span className="tk-field-label">Month</span>
          <span className="tk-field-control">
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </span>
        </label>
        <button type="button" className="tk-btn tk-btn-dark" onClick={save}>
          Save this month&apos;s plan
        </button>
      </div>
      <p className="tk-muted" aria-live="polite">
        {msg || `Saves income, split and line items for the month on this device. Up to ${HISTORY_MAX} months are kept.`}
      </p>

      {list.length > 0 && (
        <ul className="tk-list">
          {list.map((s) => (
            <li key={s.month}>
              <span className="tk-name">
                {monthLabel(s.month)}: income {fmt(s.income)}, {s.items.length} lines
              </span>
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => write(list.filter((x) => x.month !== s.month))}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      {list.length >= 2 && (
        <>
          <div className="pb-inline-fields">
            <label className="tk-field">
              <span className="tk-field-label">Compare</span>
              <span className="tk-field-control">
                <select value={a} onChange={(e) => setA(e.target.value)}>
                  <option value="">Choose a month</option>
                  {options}
                </select>
              </span>
            </label>
            <label className="tk-field">
              <span className="tk-field-label">With</span>
              <span className="tk-field-control">
                <select value={b} onChange={(e) => setB(e.target.value)}>
                  <option value="">Choose a month</option>
                  {options}
                </select>
              </span>
            </label>
          </div>
          {cmp && sa && sb && (
            <div className="tk-table-wrap">
              <table className="tk-table pb-history-table">
                <caption>
                  {monthLabel(sa.month)} compared with {monthLabel(sb.month)}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Line</th>
                    <th scope="col">{monthLabel(sa.month)}</th>
                    <th scope="col">{monthLabel(sb.month)}</th>
                    <th scope="col">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {[...cmp.totals, ...cmp.categories].map((r, i) => (
                    <tr key={`${r.label}-${i}`} className={i === cmp.totals.length - 1 ? "pb-history-split" : undefined}>
                      <th scope="row">{r.label}</th>
                      <td>{fmt(r.a)}</td>
                      <td>{fmt(r.b)}</td>
                      <td>{sign(r.diff)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

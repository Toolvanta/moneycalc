"use client";

// Loaded on demand from the savings goal planner: the committee (BC) comparison and the
// priority-order view of several goals. Kept out of the first load.
import Link from "next/link";
import { useState } from "react";
import { formatLakh } from "../../../lib/common/numbers";
import { committeeComparison, priorityFill } from "../../../lib/retiregoals/planner";

const rs = (n: number) => `Rs ${formatLakh(n)}`;

function monthLabel(monthsAhead: number): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + monthsAhead, 1).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

export function CommitteePanel({ monthly, ret }: { monthly: number; ret: number }) {
  const [members, setMembers] = useState("10");
  const n = Math.round(Number(members));
  const rows = committeeComparison(monthly, n, Number.isFinite(ret) ? ret : 0);
  return (
    <div className="rg-stack" style={{ gap: 12 }}>
      <p className="tk-muted" style={{ margin: 0 }}>
        In a committee (BC) of the same monthly amount, everyone pays in each month and one member takes the whole pot in turn.
        Nobody earns or pays interest, so an early turn works like an interest-free loan and a late turn like saving with no
        profit. Your saving plan below uses the return you entered.
      </p>
      <label className="tk-field" style={{ maxWidth: 220 }}>
        <span className="tk-field-label">Members in the committee</span>
        <span className="tk-field-control">
          <input type="number" min={2} max={50} step={1} inputMode="numeric" value={members} onChange={(e) => setMembers(e.target.value)} />
        </span>
      </label>
      {!(monthly > 0) && <p className="rg-banner-err">Enter a monthly amount above 0 first.</p>}
      {monthly > 0 && rows.length === 0 && <p className="rg-banner-err">A committee needs 2 to 50 members.</p>}
      {rows.length > 0 && (
        <div className="tk-table-wrap">
          <table className="tk-table">
            <caption>
              Committee of {n} at {rs(monthly)} a month: pot of {rs(monthly * n)}
            </caption>
            <thead>
              <tr>
                <th scope="col">Your turn</th>
                <th scope="col">Pot received</th>
                <th scope="col">You paid in by then</th>
                <th scope="col">Saving plan by then</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <td>
                    {r.label} (month {r.payoutMonth}, {monthLabel(r.payoutMonth)})
                  </td>
                  <td>{rs(r.payout)}</td>
                  <td>{rs(r.paidByThen)}</td>
                  <td>{rs(r.savingsByThen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p style={{ margin: 0 }}>
        Running one? Track who paid and whose turn it is in the <Link href="/committee-bc-tracker/">Committee (BC) tracker</Link>.
      </p>
    </div>
  );
}

export type PriorityGoalInput = { id: string; name: string; target: number; current: number; priority: "High" | "Medium" | "Low" };

const RANK = { High: 0, Medium: 1, Low: 2 } as const;

export function PriorityPanel({
  goals,
  ret,
  onMove,
}: {
  goals: PriorityGoalInput[];
  ret: number;
  onMove: (id: string, dir: -1 | 1) => void;
}) {
  const [budget, setBudget] = useState("50000");
  const b = Number(budget);
  // Priority first (High, Medium, Low), then the order of the list.
  const ordered = goals
    .map((g, idx) => ({ g, idx }))
    .sort((a, z) => RANK[a.g.priority] - RANK[z.g.priority] || a.idx - z.idx)
    .map((x) => x.g);
  const r = priorityFill(ordered, b, Number.isFinite(ret) ? ret : 0);
  const end = Math.max(1, ...r.doneMonth.map((d) => d ?? r.months));
  return (
    <div className="rg-stack" style={{ gap: 12 }}>
      <p className="tk-muted" style={{ margin: 0 }}>
        One monthly budget fills the first goal, then the next. Goals are ordered by priority (High, Medium, Low) and then by
        their place in the list; use the arrows to change the order.
      </p>
      <label className="tk-field" style={{ maxWidth: 260 }}>
        <span className="tk-field-label">Monthly budget for all goals</span>
        <span className="tk-field-control has-unit">
          <input type="number" min={0} step="any" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
          <span className="tk-field-unit">Rs</span>
        </span>
      </label>
      {!(b >= 0) && <p className="rg-banner-err">Enter a budget of 0 or more.</p>}
      <div className="rg-timeline" role="table" aria-label="Goal timeline">
        {ordered.map((g, k) => {
          const done = r.doneMonth[k];
          const start = done === 0 ? 0 : (r.startMonth[k] ?? end) - 1;
          const stop = done ?? end;
          return (
            <div className="rg-timeline-row" role="row" key={g.id}>
              <span role="cell">
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" aria-label={`Move ${g.name} up`} onClick={() => onMove(g.id, -1)}>
                  ↑
                </button>{" "}
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" aria-label={`Move ${g.name} down`} onClick={() => onMove(g.id, 1)}>
                  ↓
                </button>{" "}
                <strong>{g.name}</strong> ({g.priority}):{" "}
                {done === 0 ? "already funded" : done === null ? "not reached in 50 years" : `funded in month ${done} (${monthLabel(done)})`}
              </span>
              <span role="cell" className="rg-timeline-track" aria-hidden="true">
                <span
                  className="rg-timeline-bar"
                  style={{ insetInlineStart: `${(start / end) * 100}%`, width: `${Math.max(1, ((stop - start) / end) * 100)}%` }}
                />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

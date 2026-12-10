"use client";

import { useState } from "react";
import { formatNumber as f } from "#shared/core";
import { DataTable, Field, type HistoryEntry } from "#shared/ui";
import type { RichSplitOutput } from "../../lib/dukandesk/shop";
import type { GroupData, GroupSnapshot } from "./types";

export function SettleExtras({
  currentGroup,
  splitRes,
  updateGroup,
  historyItems,
  onClearHistory,
  onRestoreSnapshot,
}: {
  currentGroup: GroupData;
  splitRes: RichSplitOutput;
  updateGroup: (updater: (g: GroupData) => GroupData) => void;
  historyItems: HistoryEntry<GroupSnapshot>[];
  onClearHistory: () => void;
  onRestoreSnapshot: (snap: GroupSnapshot) => void;
}) {
  const people = currentGroup.people;
  const personName = (idx: number) => people[idx]?.name.trim() || `Person ${idx + 1}`;

  const [payFrom, setPayFrom] = useState<number>(0);
  const [payTo, setPayTo] = useState<number>(0);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");

  return (
    <div className="ss-stack">
      <section className="ss-panel" aria-label="Recorded settlements and partial payments">
        <h2 className="ss-panel-title">Recorded Settlements &amp; Partial Payments</h2>
        <div className="ss-row-inline" style={{ marginTop: 10 }}>
          <Field label="From (payer)">
            <select
              value={payFrom || people[1]?.id || people[0]?.id || 0}
              onChange={(e) => setPayFrom(Number(e.target.value))}
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || "Unnamed"}
                </option>
              ))}
            </select>
          </Field>
          <Field label="To (recipient)">
            <select
              value={payTo || people[0]?.id || 0}
              onChange={(e) => setPayTo(Number(e.target.value))}
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || "Unnamed"}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Amount (${currentGroup.baseCurrency})`}>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
          </Field>
          <Field label="Note (optional)">
            <input
              placeholder="Partial cash / Raast"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
            />
          </Field>
          <button
            type="button"
            className="tk-btn tk-btn-sm"
            onClick={() => {
              const from = payFrom || people[1]?.id || people[0]?.id || 0;
              const to = payTo || people[0]?.id || 0;
              if (from === to || !(Number(payAmount) > 0)) return;
              updateGroup((g) => ({
                ...g,
                nextId: g.nextId + 1,
                payments: [
                  ...g.payments,
                  {
                    id: g.nextId,
                    from,
                    to,
                    amount: payAmount,
                    note: payNote.trim() || "Partial payment",
                  },
                ],
              }));
              setPayAmount("");
              setPayNote("");
            }}
          >
            + Record payment
          </button>
        </div>

        {currentGroup.payments.length > 0 && (
          <ul className="tk-list">
            {currentGroup.payments.map((pm) => {
              const fromName = people.find((p) => p.id === pm.from)?.name ?? "Someone";
              const toName = people.find((p) => p.id === pm.to)?.name ?? "Someone";
              return (
                <li key={pm.id}>
                  <span className="tk-name">
                    {fromName} paid {toName} {currentGroup.baseCurrency} {f(Number(pm.amount))} ({pm.note})
                  </span>
                  <button
                    type="button"
                    className="tk-btn tk-btn-ghost tk-btn-sm"
                    onClick={() =>
                      updateGroup((g) => ({
                        ...g,
                        payments: g.payments.filter((x) => x.id !== pm.id),
                      }))
                    }
                  >
                    Undo
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <DataTable
        caption={`Balances by person (${currentGroup.baseCurrency})`}
        columns={["Person", "Paid", "Share", "Net before settlements", "Remaining balance"]}
        rows={people.map((_, i) => {
          const rem = splitRes.balancesAfterPayments[i] ?? 0;
          const bef = splitRes.balancesBeforePayments[i] ?? 0;
          return [
            personName(i),
            f(splitRes.paidBase[i] ?? 0),
            f(splitRes.shareBase[i] ?? 0),
            (bef > 0 ? "+" : "") + f(bef),
            (rem > 0 ? "+" : "") + f(rem),
          ];
        })}
        csvName="bill-split.csv"
      />

      {historyItems.length > 0 && (
        <section className="ss-panel" aria-label="Saved snapshots">
          <div className="ss-panel-head">
            <h2 className="ss-panel-title">Snapshot History</h2>
            <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={onClearHistory}>
              Clear history
            </button>
          </div>
          <ul className="tk-list" style={{ marginTop: 8 }}>
            {historyItems.map((h) => (
              <li key={h.id}>
                <span className="tk-name">
                  {h.data.name} — {h.data.currency} {f(h.data.totalSpent)} (
                  {new Date(h.timestamp).toLocaleDateString()})
                </span>
                <button
                  type="button"
                  className="tk-btn tk-btn-ghost tk-btn-sm"
                  onClick={() => onRestoreSnapshot(h.data)}
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

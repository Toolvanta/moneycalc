"use client";

import { useState } from "react";
import { downloadText } from "#shared/core";
import { Field } from "#shared/ui";
import { formatRs } from "../../lib/common/numbers";
import {
  drawOrder,
  leavingSettlement,
  MAX_MEMBERS,
  monthCount,
  monthlyPot,
  monthStatus,
  monthSummary,
  paidKey,
  parseBackup,
  recordPayment,
  removePayment,
  schedule,
  validateCommittee,
  type Committee,
  type Member,
  type OrderMode,
} from "../../lib/committee/committee";
import { ExampleBanner, ExportBar, Headline, useStored } from "../_components/mp/ui";

type Saved = { committee: Committee; example: boolean };

function thisMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function makeMembers(names: string[], half = 0): Member[] {
  return names.map((name, i) => ({ id: `m${i + 1}`, name, shares: i < half ? 0.5 : 1 }));
}

function preset(kind: "office" | "family"): Committee {
  const members =
    kind === "office"
      ? makeMembers(["Ayesha", "Bilal", "Hira", "Usman", "Sana", "Kamran", "Mehwish", "Tariq", "Nadia", "Fahad"])
      : makeMembers(
          ["Ammi", "Abbu", "Khala Rubina", "Mamoon Asif", "Shazia", "Imran", "Saima", "Adeel", "Rabia", "Zain",
            "Nazia", "Faisal", "Uzma", "Waqas", "Sadia", "Hamza", "Lubna", "Junaid", "Farah", "Owais"],
          8,
        );
  return {
    name: kind === "office" ? "Office committee" : "Family BC",
    amountPerShare: kind === "office" ? 10000 : 5000,
    startMonth: thisMonth(),
    collectionDay: kind === "office" ? 5 : 10,
    orderMode: "manual",
    seed: "",
    members,
    order: members.map((m) => m.id),
    paid: [],
    notes: {},
  };
}

const migrate = (raw: unknown): Saved | null => {
  if (!raw || typeof raw !== "object") return null;
  const c = parseBackup((raw as { committee?: unknown }).committee);
  return c ? { committee: c, example: Boolean((raw as { example?: unknown }).example) } : null;
};

function newSeed(): string {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0].toString(16).padStart(8, "0");
}

function waLink(phone: string | undefined, text: string): string {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

let seq = 1000;

export function Tool() {
  const { state, setState, reset } = useStored<Saved>("moneycalc:committee:v1", { committee: preset("office"), example: true }, migrate);
  const c = state.committee;
  const [last, setLast] = useState<{ month: number; id: string; was: boolean } | null>(null);
  const [msg, setMsg] = useState("");
  const update = (fn: (c: Committee) => Committee) => setState((s) => ({ committee: fn(s.committee), example: false }));
  const patch = (p: Partial<Committee>) => update((x) => ({ ...x, ...p }));

  const plan = schedule(c);
  const months = monthCount(c);
  const pot = monthlyPot(c);
  const { errors, warnings } = validateCommittee(c);
  const nowIdx = (() => {
    const [y, m] = c.startMonth.split("-").map(Number);
    const [ty, tm] = thisMonth().split("-").map(Number);
    return Math.min(Math.max(0, (ty - y) * 12 + (tm - m)), Math.max(0, months - 1));
  })();
  const [picked, setPicked] = useState<number | null>(null);
  const month = Math.min(picked ?? nowIdx, Math.max(0, months - 1));
  const status = monthStatus(c, month);
  const names = new Map(c.members.map((m) => [m.id, m.name]));
  const paid = new Set(c.paid);

  const toggle = (mi: number, id: string) => {
    const was = paid.has(paidKey(mi, id));
    update((x) => (was ? removePayment(x, mi, id) : recordPayment(x, mi, id).committee));
    setLast({ month: mi, id, was });
  };
  const undo = () => {
    if (!last) return;
    update((x) => (last.was ? recordPayment(x, last.month, last.id).committee : removePayment(x, last.month, last.id)));
    setLast(null);
  };

  const setMember = (id: string, p: Partial<Member>) => update((x) => ({ ...x, members: x.members.map((m) => (m.id === id ? { ...m, ...p } : m)) }));
  const move = (id: string, dir: -1 | 1) =>
    update((x) => {
      const o = [...x.order];
      const i = o.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= o.length) return x;
      [o[i], o[j]] = [o[j], o[i]];
      return { ...x, order: o };
    });
  const removeMember = (m: Member) => {
    const history = c.paid.some((k) => k.endsWith(`:${m.id}`));
    if (!history) {
      update((x) => ({ ...x, members: x.members.filter((y) => y.id !== m.id), order: x.order.filter((y) => y !== m.id) }));
      return;
    }
    if (window.confirm(`${m.name} has payments recorded. Mark them as leaving from ${plan[month]?.label ?? "this month"} and keep their history?`)) {
      setMember(m.id, { leftAtMonth: month });
    }
  };
  const draw = (seed: string) => update((x) => ({ ...x, seed, orderMode: "draw", order: drawOrder(x.members.map((m) => m.id), seed) }));

  const reminder = (m: Member) =>
    `Assalam o Alaikum ${m.name}, a reminder for ${c.name}: your ${plan[month]?.label ?? ""} payment of ${formatRs(c.amountPerShare * m.shares)} is due on ${plan[month]?.dueDate ?? ""}. JazakAllah.`;

  const csvRows = () => [
    ["Member", "Shares", "Payout month", ...plan.map((p) => p.label)],
    ...c.members.map((m) => [
      m.name + (m.leftAtMonth !== undefined ? " (left)" : ""),
      m.shares,
      plan.find((p) => p.recipients.some((r) => r.memberId === m.id))?.label ?? "",
      ...plan.map((p) => (paid.has(paidKey(p.index, m.id)) ? "Paid" : "")),
    ]),
  ];

  const restore = (file: File) => {
    void file.text().then((t) => {
      try {
        const parsed = parseBackup(JSON.parse(t));
        if (!parsed) throw new Error("bad");
        setState({ committee: parsed, example: false });
        setMsg(`Restored "${parsed.name}".`);
      } catch {
        setMsg("That file is not a committee backup.");
      }
    });
  };

  return (
    <div className="mp-tool">
      {state.example && <ExampleBanner onClear={() => setState({ committee: { ...preset("office"), name: "My committee", members: makeMembers(["Member 1", "Member 2"]), order: ["m1", "m2"] }, example: false })} />}

      <section className="mp-panel" aria-labelledby="bc-set">
        <h2 id="bc-set">Committee</h2>
        <div className="mp-grid">
          <Field label="Name">
            <input value={c.name} onChange={(e) => patch({ name: e.target.value })} />
          </Field>
          <Field label="Monthly amount per share" unit="Rs">
            <input type="text" inputMode="decimal" value={c.amountPerShare || ""} onChange={(e) => patch({ amountPerShare: Number(e.target.value.replace(/[,\s]/g, "")) || 0 })} />
          </Field>
          <Field label="Start month">
            <input type="month" value={c.startMonth} onChange={(e) => e.target.value && patch({ startMonth: e.target.value })} />
          </Field>
          <Field label="Collection day" hint="Day of the month">
            <input type="number" min={1} max={31} value={c.collectionDay} onChange={(e) => patch({ collectionDay: Number(e.target.value) || 1 })} />
          </Field>
          <Field label="Payout order">
            <select value={c.orderMode} onChange={(e) => patch({ orderMode: e.target.value as OrderMode })}>
              <option value="manual">Set by hand</option>
              <option value="request">By request</option>
              <option value="draw">Draw</option>
            </select>
          </Field>
        </div>
        {c.orderMode === "draw" && (
          <div className="mp-row" style={{ marginTop: 8 }}>
            <button type="button" className="tk-btn tk-btn-sm" onClick={() => draw(newSeed())}>
              Draw payout order
            </button>
            <Field label="Seed">
              <input className="mp-ltr" value={c.seed} onChange={(e) => patch({ seed: e.target.value.trim() })} />
            </Field>
            <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" disabled={!c.seed} onClick={() => draw(c.seed)}>
              Repeat draw with this seed
            </button>
          </div>
        )}
        {c.orderMode === "draw" && c.seed && (
          <p className="mp-note">Seed {c.seed}: anyone who enters this seed with the same members in the same list order gets the same payout order.</p>
        )}

        <h3 style={{ marginTop: 16 }}>Members ({c.members.length})</h3>
        <div className="mp-list">
          {c.order
            .map((id) => c.members.find((m) => m.id === id))
            .filter((m): m is Member => Boolean(m))
            .map((m, i) => (
              <div className="mp-item" key={m.id}>
                <Field label={`Turn ${i + 1}`}>
                  <input value={m.name} onChange={(e) => setMember(m.id, { name: e.target.value })} />
                </Field>
                <Field label="Phone (optional)">
                  <input type="tel" className="mp-ltr" value={m.phone ?? ""} onChange={(e) => setMember(m.id, { phone: e.target.value })} />
                </Field>
                <Field label="Share">
                  <select value={m.shares} onChange={(e) => setMember(m.id, { shares: e.target.value === "0.5" ? 0.5 : 1 })}>
                    <option value="1">Full</option>
                    <option value="0.5">Half</option>
                  </select>
                </Field>
                <div className="mp-row">
                  <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" aria-label={`Move ${m.name} up`} onClick={() => move(m.id, -1)}>
                    Up
                  </button>
                  <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" aria-label={`Move ${m.name} down`} onClick={() => move(m.id, 1)}>
                    Down
                  </button>
                  {m.leftAtMonth === undefined ? (
                    <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => removeMember(m)}>
                      Remove
                    </button>
                  ) : (
                    <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setMember(m.id, { leftAtMonth: undefined })}>
                      Undo leaving
                    </button>
                  )}
                </div>
                {m.leftAtMonth !== undefined &&
                  (() => {
                    const s = leavingSettlement(c, m.id, m.leftAtMonth - 1);
                    return (
                      <p className="mp-note" style={{ gridColumn: "1 / -1" }}>
                        Left from {plan[m.leftAtMonth]?.label ?? "a later month"}. Paid in {formatRs(s.paidIn)}, received {formatRs(s.received)}.{" "}
                        {s.balance >= 0 ? `The committee owes ${m.name} ${formatRs(s.balance)}.` : `${m.name} owes the committee ${formatRs(-s.balance)}.`}
                      </p>
                    );
                  })()}
              </div>
            ))}
        </div>
        <button
          type="button"
          className="tk-btn tk-btn-ghost tk-btn-sm"
          style={{ marginTop: 8 }}
          disabled={c.members.length >= MAX_MEMBERS}
          onClick={() => {
            const id = `m${seq++}${Date.now().toString(36)}`;
            update((x) => ({ ...x, members: [...x.members, { id, name: `Member ${x.members.length + 1}`, shares: 1 }], order: [...x.order, id] }));
          }}
        >
          Add member
        </button>
        {errors.map((e) => (
          <p key={e} className="mp-err">
            {e}
          </p>
        ))}
        {warnings.map((w) => (
          <p key={w} className="mp-note is-warn">
            {w}
          </p>
        ))}
      </section>

      <section className="mp-panel is-result" aria-labelledby="bc-month">
        <h2 id="bc-month" className="tk-sr-only">
          This month
        </h2>
        <div className="mp-row mp-noprint">
          <Field label="Month">
            <select value={month} onChange={(e) => setPicked(Number(e.target.value))}>
              {plan.map((p) => (
                <option key={p.index} value={p.index}>
                  {p.index + 1}. {p.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Headline
          label={`Pot for ${plan[month]?.label ?? ""}`}
          value={formatRs(pot)}
          tone={status.outstanding > 0 ? "warn" : "ok"}
          sub={
            <>
              {monthSummary(c, month, (n) => formatRs(n))} Collected {formatRs(status.collected)}, outstanding {formatRs(status.outstanding)}.
            </>
          }
        />
        {status.unpaid.length > 0 && (
          <div className="mp-noprint" style={{ marginTop: 8 }}>
            <p style={{ margin: "0 0 4px" }}>Remind:</p>
            <div className="mp-row">
              {status.unpaid.map((m) => (
                <a key={m.id} className="tk-btn tk-btn-ghost tk-btn-sm" href={waLink(m.phone, reminder(m))} target="_blank" rel="noopener">
                  {m.name}
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="mp-panel" aria-labelledby="bc-grid">
        <div className="mp-row" style={{ justifyContent: "space-between" }}>
          <h2 id="bc-grid" style={{ margin: 0 }}>
            Payment sheet
          </h2>
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm mp-noprint" disabled={!last} onClick={undo}>
            Undo last tick
          </button>
        </div>
        <div className="mp-table-wrap" style={{ marginTop: 8 }}>
          <table className="mp-table bc-sheet">
            <thead>
              <tr>
                <th scope="col">Member</th>
                {plan.map((p) => (
                  <th key={p.index} scope="col" className={p.index === month ? "bc-now" : undefined}>
                    {p.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {c.members.map((m) => (
                <tr key={m.id}>
                  <th scope="row">
                    {m.name}
                    {m.shares === 0.5 ? " (half)" : ""}
                    {m.leftAtMonth !== undefined ? " (left)" : ""}
                  </th>
                  {plan.map((p) => {
                    const expected = m.leftAtMonth === undefined || p.index < m.leftAtMonth;
                    const on = paid.has(paidKey(p.index, m.id));
                    return (
                      <td key={p.index} className={p.index === month ? "bc-now" : undefined}>
                        {expected || on ? (
                          <input type="checkbox" checked={on} aria-label={`${m.name} paid for ${p.label}`} onChange={() => toggle(p.index, m.id)} />
                        ) : (
                          <span aria-label="Not expected">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Receives</td>
                {plan.map((p) => (
                  <td key={p.index} className={p.index === month ? "bc-now" : undefined}>
                    {p.recipients.map((r) => names.get(r.memberId)).join(" + ")}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
        <div style={{ marginTop: 16 }}>
          <ExportBar
            text={() =>
              [`${c.name}: ${formatRs(c.amountPerShare)} per share a month, pot ${formatRs(pot)}`, monthSummary(c, month, (n) => formatRs(n)),
                ...plan.map((p) => `${p.label}: ${p.recipients.map((r) => names.get(r.memberId)).join(" + ")}`)].join("\n")
            }
            csvName="committee-sheet.csv"
            csvRows={csvRows}
          />
        </div>
        <div className="mp-row mp-noprint" style={{ marginTop: 8 }}>
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => downloadText(JSON.stringify(c, null, 2), "committee-backup.json", "application/json")}>
            Download backup
          </button>
          <label className="tk-btn tk-btn-ghost tk-btn-sm">
            Restore backup
            <input type="file" accept="application/json,.json" className="tk-sr-only" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
          </label>
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setState({ committee: preset("office"), example: true })}>
            Office example
          </button>
          <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setState({ committee: preset("family"), example: true })}>
            Family BC with half shares
          </button>
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={() => window.confirm("Delete this committee from this browser?") && reset({ committee: preset("office"), example: true })}
          >
            Reset this tool
          </button>
          {msg && <span className="tk-muted">{msg}</span>}
        </div>
      </section>

      <p className="mp-note">
        The organiser holds the money and carries the risk if someone stops paying. This sheet stays in this browser only; the site keeps no
        copy. Download a backup now and then.
      </p>
    </div>
  );
}

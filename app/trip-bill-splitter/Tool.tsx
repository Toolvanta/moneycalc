"use client";

import { Suspense, lazy, useState, useSyncExternalStore } from "react";
import { formatNumber as f, loadOnce } from "#shared/core";
import {
  CopyButton,
  Field,
  PrintButton,
  Spinner,
  Tabs,
  useClipboard,
  useHistory,
  useLocalState,
} from "#shared/ui";
import { SPLIT_CURRENCIES } from "../../lib/dukandesk/presets";
import {
  computeRichBalances,
  formatWhatsAppSummary,
  type RecordedPayment,
  type RichExpense,
  type SplitMethod,
} from "../../lib/dukandesk/shop";
import type { ExpenseRow, GroupData, GroupSnapshot } from "./types";

const loadQuickSplit = loadOnce(() => import("./QuickSplitTab").then((m) => ({ default: m.QuickSplitTab })));
const QuickSplitTab = lazy(loadQuickSplit);

const loadSettleExtras = loadOnce(() => import("./SettleExtras").then((m) => ({ default: m.SettleExtras })));
const SettleExtras = lazy(loadSettleExtras);

const loadShareCodec = loadOnce(() => import("../../lib/dukandesk/share"));

const DEFAULT_GROUPS: GroupData[] = [
  {
    id: "trip",
    name: "Weekend Trip",
    baseCurrency: "PKR",
    rates: { USD: "278", AED: "75.7", EUR: "300" },
    people: [
      { id: 1, name: "Ali" },
      { id: 2, name: "Sara" },
      { id: 3, name: "Usman" },
    ],
    expenses: [
      {
        id: 10,
        label: "Dinner",
        payer: 1,
        amount: "3000",
        currency: "PKR",
        splitType: "equal",
        among: [1, 2, 3],
        shares: { 1: "1", 2: "1", 3: "1" },
        percents: { 1: "33.34", 2: "33.33", 3: "33.33" },
        exact: { 1: "1000", 2: "1000", 3: "1000" },
        items: [{ id: 20, label: "Main meal", amount: "3000", among: [1, 2, 3] }],
        taxTipMode: "percent",
        taxValue: "0",
        tipValue: "0",
      },
      {
        id: 11,
        label: "Taxi",
        payer: 2,
        amount: "600",
        currency: "PKR",
        splitType: "equal",
        among: [1, 2],
        shares: { 1: "1", 2: "1", 3: "0" },
        percents: { 1: "50", 2: "50", 3: "0" },
        exact: { 1: "300", 2: "300", 3: "0" },
        items: [{ id: 21, label: "Ride", amount: "600", among: [1, 2] }],
        taxTipMode: "percent",
        taxValue: "0",
        tipValue: "0",
      },
    ],
    payments: [],
    nextId: 100,
  },
  {
    id: "flat",
    name: "Shared Flat",
    baseCurrency: "PKR",
    rates: {},
    people: [
      { id: 1, name: "Bilal" },
      { id: 2, name: "Hamza" },
    ],
    expenses: [
      {
        id: 10,
        label: "Electricity & Internet",
        payer: 1,
        amount: "14000",
        currency: "PKR",
        splitType: "equal",
        among: [1, 2],
        shares: { 1: "1", 2: "1" },
        percents: { 1: "50", 2: "50" },
        exact: { 1: "7000", 2: "7000" },
        items: [{ id: 20, label: "Bills", amount: "14000", among: [1, 2] }],
        taxTipMode: "percent",
        taxValue: "0",
        tipValue: "0",
      },
    ],
    payments: [],
    nextId: 100,
  },
  {
    id: "lunch",
    name: "Office Lunch",
    baseCurrency: "PKR",
    rates: {},
    people: [
      { id: 1, name: "Ayesha" },
      { id: 2, name: "Zain" },
      { id: 3, name: "Hina" },
    ],
    expenses: [
      {
        id: 10,
        label: "Team Biryani & Drinks",
        payer: 1,
        amount: "0",
        currency: "PKR",
        splitType: "itemised",
        among: [1, 2, 3],
        shares: { 1: "1", 2: "1", 3: "1" },
        percents: { 1: "33.34", 2: "33.33", 3: "33.33" },
        exact: { 1: "0", 2: "0", 3: "0" },
        items: [
          { id: 20, label: "Biryani platters", amount: "2400", among: [1, 2, 3] },
          { id: 21, label: "Cold coffee", amount: "600", among: [1, 3] },
        ],
        taxTipMode: "percent",
        taxValue: "16",
        tipValue: "5",
      },
    ],
    payments: [],
    nextId: 100,
  },
];

const emptySubscribe = () => () => {};
function getHashSnapshot(): string {
  return typeof window === "undefined" ? "" : window.location.hash;
}

export function Tool() {
  const [groups, setGroups] = useLocalState<GroupData[]>("shop-split:bill-groups:v2", DEFAULT_GROUPS);
  const [activeGroupId, setActiveGroupId] = useLocalState<string>("shop-split:active-group:v2", "trip");
  const history = useHistory<GroupSnapshot>("shop-split:bill-history:v2", 12);
  const { copy: copyShareLink, copied: shareCopied } = useClipboard();

  const [tab, setTab] = useState("group");
  const [newGroupName, setNewGroupName] = useState("");
  const [newRateCurrency, setNewRateCurrency] = useState("USD");
  const [newRateValue, setNewRateValue] = useState("278");
  const [shareUrlPreview, setShareUrlPreview] = useState("");
  const [pendingRemove, setPendingRemove] = useState<{ personId: number; reassignTo: number } | null>(null);
  const [dismissedHash, setDismissedHash] = useState(false);

  const hashString = useSyncExternalStore(emptySubscribe, getHashSnapshot, () => "");
  const hasSharedHash = hashString.startsWith("#s=");

  const currentGroup = groups.find((g) => g.id === activeGroupId) ?? groups[0] ?? DEFAULT_GROUPS[0];

  const updateGroup = (updater: (g: GroupData) => GroupData) => {
    setGroups((prev) => prev.map((g) => (g.id === currentGroup.id ? updater(g) : g)));
  };

  const importSharedGroup = async () => {
    const codec = await loadShareCodec();
    const decoded = codec.decodeSharePayload<GroupData>(hashString);
    if (!decoded || !Array.isArray(decoded.people) || !Array.isArray(decoded.expenses)) return;
    const id = `shared-${Date.now()}`;
    const imported: GroupData = { ...decoded, id, name: `${decoded.name} (shared)` };
    setGroups((prev) => [imported, ...prev]);
    setActiveGroupId(id);
    setDismissedHash(true);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  };

  const people = currentGroup.people;
  const personIndex = new Map(people.map((p, i) => [p.id, i]));
  const normalizedNames = people.map((p) => p.name.trim().toLowerCase()).filter(Boolean);
  const hasDuplicateNames = new Set(normalizedNames).size < normalizedNames.length;

  const confirmRemovePerson = (pid: number, reassignTo: number) => {
    updateGroup((g) => ({
      ...g,
      people: g.people.filter((p) => p.id !== pid),
      expenses: g.expenses.map((ex) => ({
        ...ex,
        payer: ex.payer === pid ? reassignTo : ex.payer,
        among: ex.among.filter((x) => x !== pid),
        items: ex.items.map((it) => ({ ...it, among: it.among.filter((x) => x !== pid) })),
      })),
      payments: g.payments.filter((pm) => pm.from !== pid && pm.to !== pid),
    }));
    setPendingRemove(null);
  };

  const requestRemovePerson = (pid: number) => {
    if (people.length <= 2) return;
    const paidCount = currentGroup.expenses.filter((e) => e.payer === pid).length;
    const firstOther = people.find((p) => p.id !== pid)?.id ?? 0;
    if (paidCount > 0) {
      setPendingRemove({ personId: pid, reassignTo: firstOther });
      return;
    }
    confirmRemovePerson(pid, firstOther);
  };

  const richExpenses: RichExpense[] = [];
  for (const ex of currentGroup.expenses) {
    const pIdx = personIndex.get(ex.payer);
    if (pIdx === undefined) continue;
    const rateToBase =
      ex.currency === currentGroup.baseCurrency ? 1 : Number(currentGroup.rates[ex.currency] ?? "0");
    richExpenses.push({
      label: ex.label,
      payer: pIdx,
      amount: ex.amount.trim() === "" ? NaN : Number(ex.amount),
      rateToBase,
      splitType: ex.splitType,
      among: ex.among.map((pid) => personIndex.get(pid)).filter((v): v is number => v !== undefined),
      shares: people.map((p) => Number(ex.shares[p.id] ?? "0")),
      percents: people.map((p) => Number(ex.percents[p.id] ?? "0")),
      exactAmounts: people.map((p) => Number(ex.exact[p.id] ?? "0")),
      items: ex.items.map((it) => ({
        label: it.label,
        amount: it.amount.trim() === "" ? NaN : Number(it.amount),
        among: it.among.map((pid) => personIndex.get(pid)).filter((v): v is number => v !== undefined),
      })),
      taxTipMode: ex.taxTipMode,
      taxValue: ex.taxValue.trim() === "" ? 0 : Number(ex.taxValue),
      tipValue: ex.tipValue.trim() === "" ? 0 : Number(ex.tipValue),
    });
  }

  const recordedPayments: RecordedPayment[] = currentGroup.payments
    .map((pm) => {
      const from = personIndex.get(pm.from);
      const to = personIndex.get(pm.to);
      const amount = Number(pm.amount);
      if (from === undefined || to === undefined || !(amount > 0)) return null;
      return { from, to, amount };
    })
    .filter((v): v is RecordedPayment => v !== null);

  const splitRes = computeRichBalances(people.length, richExpenses, recordedPayments);
  const personName = (idx: number) => people[idx]?.name.trim() || `Person ${idx + 1}`;
  const availableCurrencies = Array.from(
    new Set([currentGroup.baseCurrency, ...Object.keys(currentGroup.rates), ...SPLIT_CURRENCIES]),
  );

  const whatsAppText = formatWhatsAppSummary({
    groupName: currentGroup.name,
    currency: currentGroup.baseCurrency,
    people: people.map((_, i) => personName(i)),
    totalSpent: splitRes.totalSpentBase,
    transfers: splitRes.transfers,
    settledCount: recordedPayments.length,
  });

  const generateShareLink = async () => {
    if (typeof window === "undefined") return;
    const codec = await loadShareCodec();
    const token = codec.encodeSharePayload(currentGroup);
    const url = `${window.location.origin}${window.location.pathname}#s=${token}`;
    setShareUrlPreview(url);
    void copyShareLink(url);
  };

  return (
    <div className="ss-stack">
      {hasSharedHash && !dismissedHash && (
        <div className="ss-notice ss-panel-head" role="region" aria-label="Shared group link">
          <span>A shared bill split link was detected in the URL.</span>
          <div className="tk-actions">
            <button type="button" className="tk-btn tk-btn-sm" onClick={() => void importSharedGroup()}>
              Load shared group
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-ghost tk-btn-sm"
              onClick={() => setDismissedHash(true)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <Tabs
        label="Bill splitter modes"
        value={tab}
        onChange={setTab}
        items={[
          {
            id: "group",
            label: "Group Expenses & Settle-up",
            content: (
              <div className="ss-stack">
                <section className="ss-panel" aria-label="Saved groups">
                  <div className="ss-panel-head">
                    <h2 className="ss-panel-title">Saved Groups</h2>
                    <button
                      type="button"
                      className="tk-btn tk-btn-ghost tk-btn-sm"
                      onClick={() =>
                        history.add({
                          name: currentGroup.name,
                          currency: currentGroup.baseCurrency,
                          totalSpent: splitRes.totalSpentBase,
                          group: currentGroup,
                        })
                      }
                    >
                      Save snapshot to history
                    </button>
                  </div>
                  <div className="ss-chip-bar" role="group" aria-label="Select saved group">
                    {groups.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className="ss-chip-btn"
                        aria-pressed={g.id === currentGroup.id}
                        onClick={() => {
                          setActiveGroupId(g.id);
                          setPendingRemove(null);
                          setShareUrlPreview("");
                        }}
                      >
                        {g.name} ({g.people.length})
                      </button>
                    ))}
                  </div>
                  <div className="ss-row-inline">
                    <Field label="Current group name">
                      <input
                        value={currentGroup.name}
                        onChange={(e) => updateGroup((g) => ({ ...g, name: e.target.value }))}
                      />
                    </Field>
                    <Field label="Base currency">
                      <select
                        value={currentGroup.baseCurrency}
                        onChange={(e) => updateGroup((g) => ({ ...g, baseCurrency: e.target.value }))}
                      >
                        {SPLIT_CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="New group name">
                      <input
                        placeholder="e.g. Murree Trip"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                      />
                    </Field>
                    <div className="tk-actions">
                      <button
                        type="button"
                        className="tk-btn tk-btn-sm"
                        onClick={() => {
                          const id = `grp-${Date.now()}`;
                          const name = newGroupName.trim() || `Group ${groups.length + 1}`;
                          const fresh: GroupData = {
                            id,
                            name,
                            baseCurrency: currentGroup.baseCurrency,
                            rates: {},
                            people: [
                              { id: 1, name: "Person 1" },
                              { id: 2, name: "Person 2" },
                            ],
                            expenses: [
                              {
                                id: 10,
                                label: "Shared expense",
                                payer: 1,
                                amount: "0",
                                currency: currentGroup.baseCurrency,
                                splitType: "equal",
                                among: [1, 2],
                                shares: { 1: "1", 2: "1" },
                                percents: { 1: "50", 2: "50" },
                                exact: { 1: "0", 2: "0" },
                                items: [{ id: 20, label: "Item 1", amount: "0", among: [1, 2] }],
                                taxTipMode: "percent",
                                taxValue: "0",
                                tipValue: "0",
                              },
                            ],
                            payments: [],
                            nextId: 100,
                          };
                          setGroups((prev) => [...prev, fresh]);
                          setActiveGroupId(id);
                          setNewGroupName("");
                        }}
                      >
                        + Create group
                      </button>
                      {groups.length > 1 && (
                        <button
                          type="button"
                          className="tk-btn tk-btn-ghost tk-btn-sm"
                          onClick={() => {
                            const next = groups.filter((g) => g.id !== currentGroup.id);
                            setGroups(next);
                            setActiveGroupId(next[0]?.id ?? "trip");
                          }}
                        >
                          Delete group
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                <section className="ss-panel" aria-label="People in group">
                  <div className="ss-panel-head">
                    <h2 className="ss-panel-title">People</h2>
                    <button
                      type="button"
                      className="tk-btn tk-btn-ghost tk-btn-sm"
                      onClick={() =>
                        updateGroup((g) => {
                          const pid = g.nextId;
                          return {
                            ...g,
                            nextId: pid + 1,
                            people: [...g.people, { id: pid, name: `Person ${g.people.length + 1}` }],
                          };
                        })
                      }
                    >
                      + Add person
                    </button>
                  </div>

                  {hasDuplicateNames && (
                    <p className="ss-warning" role="status">
                      Duplicate names found. Calculations use internal IDs, but unique names help avoid confusion when settling up.
                    </p>
                  )}

                  {pendingRemove && (
                    <div className="ss-notice" role="alertdialog" aria-label="Reassign expenses before removing person">
                      <p>
                        <strong>
                          {people.find((p) => p.id === pendingRemove.personId)?.name || "This person"}
                        </strong>{" "}
                        paid for one or more expenses. Choose who should take over their paid expenses:
                      </p>
                      <div className="ss-row-inline">
                        <Field label="Reassign paid expenses to">
                          <select
                            value={pendingRemove.reassignTo}
                            onChange={(e) =>
                              setPendingRemove({ ...pendingRemove, reassignTo: Number(e.target.value) })
                            }
                          >
                            {people
                              .filter((p) => p.id !== pendingRemove.personId)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                          </select>
                        </Field>
                        <div className="tk-actions">
                          <button
                            type="button"
                            className="tk-btn tk-btn-sm"
                            onClick={() => confirmRemovePerson(pendingRemove.personId, pendingRemove.reassignTo)}
                          >
                            Reassign &amp; remove
                          </button>
                          <button
                            type="button"
                            className="tk-btn tk-btn-ghost tk-btn-sm"
                            onClick={() => setPendingRemove(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="tk-fields">
                    {people.map((p, i) => (
                      <div className="ss-row-inline" key={p.id}>
                        <Field label={`Person ${i + 1}`}>
                          <input
                            value={p.name}
                            onChange={(e) =>
                              updateGroup((g) => ({
                                ...g,
                                people: g.people.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)),
                              }))
                            }
                          />
                        </Field>
                        {people.length > 2 && (
                          <button
                            className="tk-btn tk-btn-ghost tk-btn-sm"
                            type="button"
                            onClick={() => requestRemovePerson(p.id)}
                            aria-label={`Remove ${p.name || `Person ${i + 1}`}`}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                <details className="ss-panel">
                  <summary style={{ fontWeight: 700, cursor: "pointer" }}>
                    Multi-currency trip rates (1 unit = ? {currentGroup.baseCurrency})
                  </summary>
                  <div className="ss-stack" style={{ marginTop: 12 }}>
                    <div className="ss-row-inline">
                      <Field label="Foreign currency">
                        <select value={newRateCurrency} onChange={(e) => setNewRateCurrency(e.target.value)}>
                          {SPLIT_CURRENCIES.filter((c) => c !== currentGroup.baseCurrency).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label={`1 ${newRateCurrency} in ${currentGroup.baseCurrency}`}>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          value={newRateValue}
                          onChange={(e) => setNewRateValue(e.target.value)}
                        />
                      </Field>
                      <button
                        type="button"
                        className="tk-btn tk-btn-sm"
                        onClick={() => {
                          if (!(Number(newRateValue) > 0)) return;
                          updateGroup((g) => ({
                            ...g,
                            rates: { ...g.rates, [newRateCurrency]: newRateValue },
                          }));
                        }}
                      >
                        Save rate
                      </button>
                    </div>
                    {Object.keys(currentGroup.rates).length > 0 && (
                      <div className="ss-chip-bar">
                        {Object.entries(currentGroup.rates).map(([code, rate]) => (
                          <span key={code} className="ss-badge">
                            1 {code} = {rate} {currentGroup.baseCurrency}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </details>

                <section className="ss-stack" aria-label="Expenses">
                  <div className="ss-panel-head">
                    <h2 className="ss-panel-title">Expenses</h2>
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      onClick={() =>
                        updateGroup((g) => {
                          const eid = g.nextId;
                          const iid = g.nextId + 1;
                          const allIds = g.people.map((p) => p.id);
                          const evenPct = allIds.length ? (100 / allIds.length).toFixed(2) : "0";
                          return {
                            ...g,
                            nextId: g.nextId + 2,
                            expenses: [
                              ...g.expenses,
                              {
                                id: eid,
                                label: `Expense ${g.expenses.length + 1}`,
                                payer: g.people[0]?.id ?? 1,
                                amount: "",
                                currency: g.baseCurrency,
                                splitType: "equal",
                                among: allIds,
                                shares: Object.fromEntries(allIds.map((id) => [id, "1"])),
                                percents: Object.fromEntries(allIds.map((id) => [id, evenPct])),
                                exact: Object.fromEntries(allIds.map((id) => [id, "0"])),
                                items: [{ id: iid, label: "Item 1", amount: "", among: allIds }],
                                taxTipMode: "percent",
                                taxValue: "0",
                                tipValue: "0",
                              },
                            ],
                          };
                        })
                      }
                    >
                      + Add expense
                    </button>
                  </div>

                  {currentGroup.expenses.map((ex, i) => {
                    const updateEx = (patch: Partial<ExpenseRow>) =>
                      updateGroup((g) => ({
                        ...g,
                        expenses: g.expenses.map((row) => (row.id === ex.id ? { ...row, ...patch } : row)),
                      }));

                    return (
                      <fieldset className="ss-fieldset" key={ex.id}>
                        <legend>Expense {i + 1}</legend>
                        <div className="ss-row-inline">
                          <Field label="Description">
                            <input value={ex.label} onChange={(e) => updateEx({ label: e.target.value })} />
                          </Field>
                          <Field label="Paid by">
                            <select value={ex.payer} onChange={(e) => updateEx({ payer: Number(e.target.value) })}>
                              {people.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name || "Unnamed"}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Currency">
                            <select value={ex.currency} onChange={(e) => updateEx({ currency: e.target.value })}>
                              {availableCurrencies.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Split method">
                            <select
                              value={ex.splitType}
                              onChange={(e) => updateEx({ splitType: e.target.value as SplitMethod })}
                            >
                              <option value="equal">Equal</option>
                              <option value="shares">By shares (e.g. 2:1)</option>
                              <option value="percent">By % (sum = 100%)</option>
                              <option value="exact">Exact amounts</option>
                              <option value="itemised">Itemised + tax &amp; tip</option>
                            </select>
                          </Field>
                          {ex.splitType !== "itemised" && (
                            <Field label={`Amount (${ex.currency})`}>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="any"
                                value={ex.amount}
                                onChange={(e) => updateEx({ amount: e.target.value })}
                              />
                            </Field>
                          )}
                        </div>

                        {ex.splitType === "equal" && (
                          <div style={{ marginTop: 12 }}>
                            <span className="tk-field-label">Split equally among</span>
                            <div className="ss-check-grid">
                              {people.map((p) => (
                                <label key={p.id} className="ss-check-pill">
                                  <input
                                    type="checkbox"
                                    checked={ex.among.includes(p.id)}
                                    onChange={(e) =>
                                      updateEx({
                                        among: e.target.checked
                                          ? [...ex.among, p.id]
                                          : ex.among.filter((x) => x !== p.id),
                                      })
                                    }
                                  />
                                  <span>{p.name || "Unnamed"}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        {ex.splitType === "shares" && (
                          <div className="ss-row-inline" style={{ marginTop: 12 }}>
                            {people.map((p) => (
                              <Field key={p.id} label={`${p.name || "Person"} shares`}>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  step="any"
                                  value={ex.shares[p.id] ?? "0"}
                                  onChange={(e) => updateEx({ shares: { ...ex.shares, [p.id]: e.target.value } })}
                                />
                              </Field>
                            ))}
                          </div>
                        )}

                        {ex.splitType === "percent" && (
                          <div className="ss-row-inline" style={{ marginTop: 12 }}>
                            {people.map((p) => (
                              <Field key={p.id} label={`${p.name || "Person"} %`} unit="%">
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  max={100}
                                  step="any"
                                  value={ex.percents[p.id] ?? "0"}
                                  onChange={(e) => updateEx({ percents: { ...ex.percents, [p.id]: e.target.value } })}
                                />
                              </Field>
                            ))}
                          </div>
                        )}

                        {ex.splitType === "exact" && (
                          <div className="ss-row-inline" style={{ marginTop: 12 }}>
                            {people.map((p) => (
                              <Field key={p.id} label={`${p.name || "Person"} exact (${ex.currency})`}>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  step="any"
                                  value={ex.exact[p.id] ?? "0"}
                                  onChange={(e) => updateEx({ exact: { ...ex.exact, [p.id]: e.target.value } })}
                                />
                              </Field>
                            ))}
                          </div>
                        )}

                        {ex.splitType === "itemised" && (
                          <div className="ss-stack" style={{ marginTop: 12 }}>
                            {ex.items.map((item, j) => (
                              <div key={item.id} className="ss-panel">
                                <div className="ss-row-inline">
                                  <Field label={`Item ${j + 1}`}>
                                    <input
                                      value={item.label}
                                      onChange={(e) =>
                                        updateEx({
                                          items: ex.items.map((row) =>
                                            row.id === item.id ? { ...row, label: e.target.value } : row,
                                          ),
                                        })
                                      }
                                    />
                                  </Field>
                                  <Field label={`Price (${ex.currency})`}>
                                    <input
                                      type="number"
                                      inputMode="decimal"
                                      min={0}
                                      step="any"
                                      value={item.amount}
                                      onChange={(e) =>
                                        updateEx({
                                          items: ex.items.map((row) =>
                                            row.id === item.id ? { ...row, amount: e.target.value } : row,
                                          ),
                                        })
                                      }
                                    />
                                  </Field>
                                  {ex.items.length > 1 && (
                                    <button
                                      type="button"
                                      className="tk-btn tk-btn-ghost tk-btn-sm"
                                      onClick={() => updateEx({ items: ex.items.filter((row) => row.id !== item.id) })}
                                    >
                                      Remove item
                                    </button>
                                  )}
                                </div>
                                <div className="ss-check-grid">
                                  {people.map((p) => (
                                    <label key={p.id} className="ss-check-pill">
                                      <input
                                        type="checkbox"
                                        checked={item.among.includes(p.id)}
                                        onChange={(e) =>
                                          updateEx({
                                            items: ex.items.map((row) =>
                                              row.id === item.id
                                                ? {
                                                    ...row,
                                                    among: e.target.checked
                                                      ? [...row.among, p.id]
                                                      : row.among.filter((x) => x !== p.id),
                                                  }
                                                : row,
                                            ),
                                          })
                                        }
                                      />
                                      <span>{p.name || "Unnamed"}</span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            ))}

                            <div className="ss-row-inline">
                              <Field label="Tax &amp; tip entered as">
                                <select
                                  value={ex.taxTipMode}
                                  onChange={(e) => updateEx({ taxTipMode: e.target.value as "percent" | "amount" })}
                                >
                                  <option value="percent">Percentage (%)</option>
                                  <option value="amount">Fixed amount ({ex.currency})</option>
                                </select>
                              </Field>
                              <Field label="Tax" unit={ex.taxTipMode === "percent" ? "%" : ex.currency}>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  step="any"
                                  value={ex.taxValue}
                                  onChange={(e) => updateEx({ taxValue: e.target.value })}
                                />
                              </Field>
                              <Field label="Service / Tip" unit={ex.taxTipMode === "percent" ? "%" : ex.currency}>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  step="any"
                                  value={ex.tipValue}
                                  onChange={(e) => updateEx({ tipValue: e.target.value })}
                                />
                              </Field>
                              <button
                                type="button"
                                className="tk-btn tk-btn-ghost tk-btn-sm"
                                onClick={() =>
                                  updateGroup((g) => {
                                    const iid = g.nextId;
                                    return {
                                      ...g,
                                      nextId: iid + 1,
                                      expenses: g.expenses.map((row) =>
                                        row.id === ex.id
                                          ? {
                                              ...row,
                                              items: [
                                                ...row.items,
                                                {
                                                  id: iid,
                                                  label: `Item ${row.items.length + 1}`,
                                                  amount: "",
                                                  among: g.people.map((p) => p.id),
                                                },
                                              ],
                                            }
                                          : row,
                                      ),
                                    };
                                  })
                                }
                              >
                                + Add item
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="tk-actions" style={{ marginTop: 12 }}>
                          <button
                            className="tk-btn tk-btn-ghost tk-btn-sm"
                            type="button"
                            onClick={() =>
                              updateGroup((g) => ({
                                ...g,
                                expenses: g.expenses.filter((x) => x.id !== ex.id),
                              }))
                            }
                          >
                            Remove expense
                          </button>
                        </div>
                      </fieldset>
                    );
                  })}
                </section>

                {splitRes.errors.length > 0 && (
                  <div className="ss-warning" role="alert">
                    {splitRes.errors.map((err, idx) => (
                      <div key={idx}>{err}</div>
                    ))}
                  </div>
                )}

                <section className="ss-panel is-highlight" aria-live="polite" aria-label="Settlement summary">
                  <div className="ss-panel-head">
                    <h2 className="ss-panel-title">Who Owes Whom ({currentGroup.baseCurrency})</h2>
                    <span className="ss-badge is-accent">
                      Total spent: {currentGroup.baseCurrency} {f(splitRes.totalSpentBase)}
                    </span>
                  </div>

                  {splitRes.transfers.length > 0 ? (
                    <ol className="tk-list" style={{ marginTop: 8 }}>
                      {splitRes.transfers.map((t, idx) => {
                        const fromId = people[t.from]?.id;
                        const toId = people[t.to]?.id;
                        return (
                          <li key={`${t.from}-${t.to}-${idx}`} className="is-done">
                            <span className="tk-name">
                              <strong>{personName(t.from)}</strong> pays <strong>{personName(t.to)}</strong>{" "}
                              {currentGroup.baseCurrency} {f(t.amount)}
                            </span>
                            {fromId !== undefined && toId !== undefined && (
                              <button
                                type="button"
                                className="tk-btn tk-btn-ghost tk-btn-sm"
                                onClick={() =>
                                  updateGroup((g) => ({
                                    ...g,
                                    nextId: g.nextId + 1,
                                    payments: [
                                      ...g.payments,
                                      {
                                        id: g.nextId,
                                        from: fromId,
                                        to: toId,
                                        amount: String(t.amount),
                                        note: "Settled",
                                      },
                                    ],
                                  }))
                                }
                              >
                                Mark settled
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="ss-success">Everyone is settled up!</p>
                  )}

                  <div className="tk-actions" style={{ marginTop: 14 }}>
                    <CopyButton text={whatsAppText} label="Copy WhatsApp summary" small={false} />
                    <button
                      type="button"
                      className="tk-btn tk-btn-ghost tk-btn-sm"
                      onClick={() => void generateShareLink()}
                    >
                      {shareCopied ? "Share link copied!" : "Create share link (URL hash)"}
                    </button>
                    <PrintButton />
                  </div>
                  <p className="ss-note">
                    Privacy note: Share links encode group names and expenses locally inside the URL hash (#s=...) only when you click Create share link. Nothing is ever sent to a server.
                  </p>
                  {shareUrlPreview && (
                    <p className="ss-note" style={{ wordBreak: "break-all" }}>
                      Generated link ready ({shareUrlPreview.length} chars).
                    </p>
                  )}
                </section>

                <Suspense fallback={<Spinner label="Loading payment ledger & balance table" />}>
                  <SettleExtras
                    currentGroup={currentGroup}
                    splitRes={splitRes}
                    updateGroup={updateGroup}
                    historyItems={history.items}
                    onClearHistory={history.clear}
                    onRestoreSnapshot={(snap) => {
                      const restored: GroupData = {
                        ...snap.group,
                        id: `restored-${Date.now()}`,
                      };
                      setGroups((prev) => [restored, ...prev]);
                      setActiveGroupId(restored.id);
                    }}
                  />
                </Suspense>
              </div>
            ),
          },
          {
            id: "quick",
            label: "Quick Bill Split (N Ways + Tip)",
            content: (
              <Suspense fallback={<Spinner label="Loading quick bill splitter" />}>
                <QuickSplitTab />
              </Suspense>
            ),
          },
        ]}
      />
    </div>
  );
}

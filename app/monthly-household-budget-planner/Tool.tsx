"use client";

import { lazy, Suspense, useState } from "react";
import { downloadText, formatNumber as f, toCsv, valid } from "#shared/core";
import {
  Field,
  PrintButton,
  Results,
  ShareLinkButton,
  Slider,
  Tabs,
  Toggle,
  useLocalState,
} from "#shared/ui";

const DonutChart = lazy(() => import("../_components/budgetbench/charts").then((m) => ({ default: m.DonutChart })));
import {
  BUDGET_PRESETS,
  classifyLineItems,
  compareBudget,
  rebalancePercentages,
  split,
  toMonthlyIncome,
  totalMonthlyIncome,
  zeroBasedSummary,
  type BudgetBucket,
  type BudgetLineItem,
  type Earner,
  type IncomeFrequency,
} from "../../lib/budgetbench/budget";

const STORAGE_KEY = "personal-budget:50-30-20:v2";

const EXPENSE_CATEGORIES = ["Housing", "Food", "Bills", "Transport", "Health", "Shopping", "Entertainment", "Other"];

type BudgetState = {
  earners: Earner[];
  pct: [number, number, number];
  customMode: boolean;
  zeroBased: boolean;
  compareTab: "line-items" | "quick";
  quickNeeds: string;
  quickWants: string;
  quickSavings: string;
  items: BudgetLineItem[];
};

const INITIAL_STATE: BudgetState = {
  earners: [{ id: "e1", label: "Primary income", amount: 150000, frequency: "monthly" }],
  pct: [50, 30, 20],
  customMode: false,
  zeroBased: false,
  compareTab: "line-items",
  quickNeeds: "",
  quickWants: "",
  quickSavings: "",
  items: [
    { id: "i1", name: "Rent / Home", amount: 45000, bucket: "needs", expenseCategory: "Housing" },
    { id: "i2", name: "Groceries", amount: 22000, bucket: "needs", expenseCategory: "Food" },
    { id: "i3", name: "School fees & bills", amount: 12000, bucket: "needs", expenseCategory: "Bills" },
    { id: "i4", name: "Dining & outings", amount: 15000, bucket: "wants", expenseCategory: "Entertainment" },
    { id: "i5", name: "Committee / BC & savings", amount: 30000, bucket: "savings", expenseCategory: "Other" },
  ],
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function Tool() {
  const [state, setState] = useLocalState<BudgetState>(STORAGE_KEY, INITIAL_STATE);
  const [newName, setNewName] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newBucket, setNewBucket] = useState<BudgetBucket>("needs");
  const [newExpCat, setNewExpCat] = useState("Food");
  const [itemError, setItemError] = useState("");

  const monthlyIncome = totalMonthlyIncome(state.earners);
  const pctSum = state.pct[0] + state.pct[1] + state.pct[2];
  const pctOk = state.pct.every((p) => Number.isFinite(p) && p >= 0) && Math.abs(pctSum - 100) < 0.001;
  const incomeOk = Number.isFinite(monthlyIncome) && monthlyIncome > 0;
  const ok = incomeOk && pctOk;

  const target = split(monthlyIncome, state.pct);
  const classified = classifyLineItems(state.items);

  const quickNeedsNum = state.quickNeeds.trim() === "" ? undefined : Number(state.quickNeeds);
  const quickWantsNum = state.quickWants.trim() === "" ? undefined : Number(state.quickWants);
  const quickSavingsNum = state.quickSavings.trim() === "" ? undefined : Number(state.quickSavings);

  const actualSource =
    state.compareTab === "line-items"
      ? {
          needs: state.items.some((i) => i.bucket === "needs") ? classified.needs : undefined,
          wants: state.items.some((i) => i.bucket === "wants") ? classified.wants : undefined,
          savings: state.items.some((i) => i.bucket === "savings") ? classified.savings : undefined,
        }
      : {
          needs: quickNeedsNum !== undefined && valid(quickNeedsNum) && quickNeedsNum >= 0 ? quickNeedsNum : undefined,
          wants: quickWantsNum !== undefined && valid(quickWantsNum) && quickWantsNum >= 0 ? quickWantsNum : undefined,
          savings:
            quickSavingsNum !== undefined && valid(quickSavingsNum) && quickSavingsNum >= 0 ? quickSavingsNum : undefined,
        };

  const comparison = compareBudget(monthlyIncome, state.pct, actualSource);
  const totalAssigned =
    state.compareTab === "line-items"
      ? classified.total
      : (comparison.actual.needs ?? 0) + (comparison.actual.wants ?? 0) + (comparison.actual.savings ?? 0);
  const zeroSummary = zeroBasedSummary(monthlyIncome, totalAssigned);

  const activePreset = BUDGET_PRESETS.find(
    (p) => p.pct[0] === state.pct[0] && p.pct[1] === state.pct[1] && p.pct[2] === state.pct[2],
  );

  function updateEarner(id: string, patch: Partial<Earner>) {
    setState((prev) => ({
      ...prev,
      earners: prev.earners.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  }

  function addEarner() {
    setState((prev) => ({
      ...prev,
      earners: [
        ...prev.earners,
        { id: makeId("e"), label: `Earner ${prev.earners.length + 1}`, amount: 0, frequency: "monthly" },
      ],
    }));
  }

  function removeEarner(id: string) {
    if (state.earners.length <= 1) return;
    setState((prev) => ({ ...prev, earners: prev.earners.filter((e) => e.id !== id) }));
  }

  function setSliderPct(idx: 0 | 1 | 2, val: number) {
    setState((prev) => ({
      ...prev,
      customMode: false,
      pct: rebalancePercentages(prev.pct, idx, val),
    }));
  }

  function setRawPct(idx: 0 | 1 | 2, raw: string) {
    const num = raw.trim() === "" ? 0 : Number(raw);
    setState((prev) => {
      const next: [number, number, number] = [...prev.pct];
      next[idx] = Number.isFinite(num) ? num : 0;
      return { ...prev, customMode: true, pct: next };
    });
  }

  function addLineItem(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(newAmount);
    if (!newName.trim()) {
      setItemError("Enter an item name, e.g. Rent or Groceries.");
      return;
    }
    if (!newAmount.trim() || !Number.isFinite(amt) || amt <= 0) {
      setItemError("Enter a monthly amount above 0.");
      return;
    }
    setItemError("");
    setState((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: makeId("item"),
          name: newName.trim().slice(0, 80),
          amount: amt,
          bucket: newBucket,
          expenseCategory: newExpCat,
        },
      ],
    }));
    setNewName("");
    setNewAmount("");
  }

  function exportCsv() {
    const rows: (string | number)[][] = [
      ["Section", "Item / Bucket", "Category", "Target %", "Target Amount", "Actual Amount"],
      ["Target", "Needs", "", state.pct[0], target.needs.toFixed(2), comparison.actual.needs ?? ""],
      ["Target", "Wants", "", state.pct[1], target.wants.toFixed(2), comparison.actual.wants ?? ""],
      ["Target", "Savings & debt", "", state.pct[2], target.savings.toFixed(2), comparison.actual.savings ?? ""],
      ...state.items.map((item) => [
        "Line item",
        item.name,
        item.bucket,
        "",
        "",
        item.amount.toFixed(2),
      ]),
    ];
    downloadText(toCsv(rows), "budget-plan.csv", "text/csv");
  }

  const gapRows = [
    { key: "Needs", target: target.needs, actual: comparison.actual.needs, color: "var(--pb-chart-1)" },
    { key: "Wants", target: target.wants, actual: comparison.actual.wants, color: "var(--pb-chart-4)" },
    { key: "Savings & debt", target: target.savings, actual: comparison.actual.savings, color: "var(--pb-chart-2)" },
  ];

  const maxGap = Math.max(
    1,
    ...gapRows.flatMap((g) => [g.target, g.actual ?? 0]),
  );

  return (
    <div>
      <div className="pb-toolbar pb-no-print">
        <div className="pb-toolbar-group">
          <Toggle
            label="Zero-based mode"
            hint="Track every unit of income down to zero"
            checked={state.zeroBased}
            onChange={(zeroBased) => setState((prev) => ({ ...prev, zeroBased }))}
          />
        </div>
        <div className="pb-toolbar-group">
          <button className="tk-btn tk-btn-ghost tk-btn-sm" type="button" onClick={exportCsv}>
            Export CSV
          </button>
          <PrintButton />
          <ShareLinkButton />
          <button
            className="tk-btn tk-btn-ghost tk-btn-sm"
            type="button"
            onClick={() => setState(INITIAL_STATE)}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Income & multiple earners */}
      <div className="pb-subcard">
        <div className="pb-subcard-head">
          <h3>Monthly take-home income ({f(monthlyIncome)})</h3>
          <button className="tk-btn tk-btn-ghost tk-btn-sm pb-no-print" type="button" onClick={addEarner}>
            + Add earner
          </button>
        </div>
        {state.earners.map((earner, idx) => (
          <div className="pb-inline-fields" key={earner.id} style={{ marginBottom: idx < state.earners.length - 1 ? 12 : 0 }}>
            <Field label={`Earner ${idx + 1} label`}>
              <input
                type="text"
                value={earner.label}
                maxLength={40}
                onChange={(e) => updateEarner(earner.id, { label: e.target.value })}
              />
            </Field>
            <Field label="Take-home amount">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                value={earner.amount}
                onChange={(e) => updateEarner(earner.id, { amount: Math.max(0, Number(e.target.value) || 0) })}
              />
            </Field>
            <Field label="Pay frequency" hint={`= ${f(toMonthlyIncome(earner.amount, earner.frequency))} / mo`}>
              <select
                value={earner.frequency}
                onChange={(e) => updateEarner(earner.id, { frequency: e.target.value as IncomeFrequency })}
              >
                <option value="monthly">Monthly</option>
                <option value="biweekly">Bi-weekly (×26 ÷ 12)</option>
                <option value="weekly">Weekly (×52 ÷ 12)</option>
                <option value="yearly">Yearly (÷ 12)</option>
              </select>
            </Field>
            {state.earners.length > 1 && (
              <button
                className="tk-btn tk-btn-ghost tk-btn-sm pb-no-print"
                type="button"
                onClick={() => removeEarner(earner.id)}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
      {!incomeOk && (
        <p className="tk-error" role="alert">
          Enter a total monthly income greater than 0.
        </p>
      )}

      {/* Presets & Sliders */}
      <div className="pb-subcard">
        <div className="pb-subcard-head">
          <h3>Budget split rule</h3>
          <button
            className="tk-btn tk-btn-ghost tk-btn-sm pb-no-print"
            type="button"
            onClick={() => setState((prev) => ({ ...prev, customMode: !prev.customMode }))}
          >
            {state.customMode ? "Switch to auto-100% sliders" : "Enter exact custom %"}
          </button>
        </div>

        <div className="pb-pill-row" role="group" aria-label="Budget rule presets">
          {BUDGET_PRESETS.map((preset) => {
            const isActive = !state.customMode && activePreset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={isActive ? "pb-chip-btn is-active" : "pb-chip-btn"}
                aria-pressed={isActive}
                title={preset.hint}
                onClick={() => setState((prev) => ({ ...prev, customMode: false, pct: [...preset.pct] }))}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {!state.customMode ? (
          <div className="tk-fields">
            <Slider
              label="Needs"
              value={state.pct[0]}
              min={0}
              max={100}
              unit="%"
              hint="Rent, utilities, groceries, school fees"
              onChange={(v) => setSliderPct(0, v)}
            />
            <Slider
              label="Wants"
              value={state.pct[1]}
              min={0}
              max={100}
              unit="%"
              hint="Dining out, shopping, travel, streaming"
              onChange={(v) => setSliderPct(1, v)}
            />
            <Slider
              label="Savings & debt"
              value={state.pct[2]}
              min={0}
              max={100}
              unit="%"
              hint="Emergency fund, committee/BC, extra debt payoff"
              onChange={(v) => setSliderPct(2, v)}
            />
          </div>
        ) : (
          <div className="tk-fields">
            <Field label="Needs" unit="%">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={100}
                value={state.pct[0]}
                onChange={(e) => setRawPct(0, e.target.value)}
              />
            </Field>
            <Field label="Wants" unit="%">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={100}
                value={state.pct[1]}
                onChange={(e) => setRawPct(1, e.target.value)}
              />
            </Field>
            <Field label="Savings & debt" unit="%">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={100}
                value={state.pct[2]}
                onChange={(e) => setRawPct(2, e.target.value)}
              />
            </Field>
          </div>
        )}

        {!pctOk && (
          <div className="pb-banner is-danger" role="alert">
            Percentages must add up to 100%. Current total: <strong>{f(pctSum)}%</strong>.{" "}
            <button
              type="button"
              className="tk-btn tk-btn-ghost tk-btn-sm"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  customMode: false,
                  pct: rebalancePercentages(prev.pct, 0, prev.pct[0]),
                }))
              }
            >
              Auto-balance to 100%
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      {ok && (
        <>
          <Results
            items={[
              {
                label: `Needs (${f(state.pct[0])}%)`,
                value: f(target.needs),
                main: true,
                hint:
                  comparison.actual.needs !== null
                    ? comparison.actual.needs > target.needs
                      ? `${f(comparison.actual.needs - target.needs)} over target`
                      : `${f(target.needs - comparison.actual.needs)} under target`
                    : "Rent, groceries, bills, transport",
              },
              {
                label: `Wants (${f(state.pct[1])}%)`,
                value: f(target.wants),
                main: true,
                hint:
                  comparison.actual.wants !== null
                    ? comparison.actual.wants > target.wants
                      ? `${f(comparison.actual.wants - target.wants)} over target`
                      : `${f(target.wants - comparison.actual.wants)} under target`
                    : "Eating out, shopping, entertainment",
              },
              {
                label: `Savings & debt (${f(state.pct[2])}%)`,
                value: f(target.savings),
                main: true,
                hint:
                  comparison.actual.savings !== null
                    ? comparison.actual.savings >= target.savings
                      ? `${f(comparison.actual.savings - target.savings)} above target`
                      : `${f(target.savings - comparison.actual.savings)} below target`
                    : "Savings, investments, extra debt",
              },
              ...(comparison.hasAnyActual
                ? [
                    {
                      label: "Left after Needs + Wants",
                      value: f(comparison.impliedSavings),
                      hint: comparison.overspent
                        ? "Spending exceeds income!"
                        : comparison.impliedSavings < target.savings
                          ? `${f(target.savings - comparison.impliedSavings)} short of savings goal`
                          : "Meets or beats savings goal",
                    },
                  ]
                : []),
            ]}
          />

          {comparison.overspent && (
            <div className="pb-banner is-danger" role="alert">
              <strong>Negative savings warning:</strong> Your Needs + Wants spending ({f(comparison.totalSpent)}) exceeds
              your monthly income ({f(monthlyIncome)}) by <strong>{f(Math.abs(comparison.impliedSavings))}</strong>.
            </div>
          )}

          {state.zeroBased && (
            <div
              className={`pb-banner ${
                zeroSummary.status === "balanced"
                  ? "is-good"
                  : zeroSummary.status === "over"
                    ? "is-danger"
                    : "is-warn"
              }`}
              role="status"
            >
              <strong>Zero-based check:</strong> Assigned {f(zeroSummary.assigned)} of {f(monthlyIncome)}.{" "}
              {zeroSummary.status === "balanced"
                ? "Every unit of income is assigned (remainder 0)."
                : zeroSummary.status === "unassigned"
                  ? `Unassigned remainder: ${f(zeroSummary.remainder)} still to assign.`
                  : `Over-assigned by ${f(Math.abs(zeroSummary.remainder))}.`}
            </div>
          )}
        </>
      )}

      {/* Comparison section: Line-item mode vs Quick totals */}
      <div className="pb-subcard">
        <Tabs
          label="Expense comparison mode"
          value={state.compareTab}
          onChange={(id) => setState((prev) => ({ ...prev, compareTab: id as BudgetState["compareTab"] }))}
          items={[
            {
              id: "line-items",
              label: `Line-item budget (${state.items.length})`,
              content: (
                <div>
                  <form onSubmit={addLineItem} className="pb-no-print">
                    <div className="pb-inline-fields">
                      <Field label="Expense / item name">
                        <input
                          type="text"
                          value={newName}
                          maxLength={80}
                          placeholder="e.g. School fees"
                          onChange={(e) => setNewName(e.target.value)}
                        />
                      </Field>
                      <Field label="Monthly amount">
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min={0}
                          value={newAmount}
                          onChange={(e) => setNewAmount(e.target.value)}
                        />
                      </Field>
                      <Field label="Bucket">
                        <select value={newBucket} onChange={(e) => setNewBucket(e.target.value as BudgetBucket)}>
                          <option value="needs">Needs</option>
                          <option value="wants">Wants</option>
                          <option value="savings">Savings & debt</option>
                        </select>
                      </Field>
                      <Field label="Tracker category">
                        <select value={newExpCat} onChange={(e) => setNewExpCat(e.target.value)}>
                          {EXPENSE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <button className="tk-btn tk-btn-dark" type="submit">
                        Add item
                      </button>
                    </div>
                  </form>
                  {itemError && (
                    <p className="tk-error" role="alert">
                      {itemError}
                    </p>
                  )}

                  {state.items.length > 0 && (
                    <>
                      <ul className="tk-list">
                        {state.items.map((item) => (
                          <li key={item.id}>
                            <span className="tk-name">{item.name}</span>
                            <select
                              aria-label={`Bucket for ${item.name}`}
                              value={item.bucket}
                              onChange={(e) =>
                                setState((prev) => ({
                                  ...prev,
                                  items: prev.items.map((x) =>
                                    x.id === item.id ? { ...x, bucket: e.target.value as BudgetBucket } : x,
                                  ),
                                }))
                              }
                            >
                              <option value="needs">Needs</option>
                              <option value="wants">Wants</option>
                              <option value="savings">Savings</option>
                            </select>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min={0}
                              aria-label={`Amount for ${item.name}`}
                              style={{ width: 110, padding: "6px 8px" }}
                              value={item.amount}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setState((prev) => ({
                                  ...prev,
                                  items: prev.items.map((x) =>
                                    x.id === item.id ? { ...x, amount: Number.isFinite(val) && val >= 0 ? val : 0 } : x,
                                  ),
                                }));
                              }}
                            />
                            <button
                              className="tk-btn tk-btn-ghost tk-btn-sm pb-no-print"
                              type="button"
                              aria-label={`Remove ${item.name}`}
                              onClick={() =>
                                setState((prev) => ({
                                  ...prev,
                                  items: prev.items.filter((x) => x.id !== item.id),
                                }))
                              }
                            >
                              Delete
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              ),
            },
            {
              id: "quick",
              label: "Quick totals compare",
              content: (
                <div className="tk-fields">
                  <Field label="Actually spent on Needs" hint="Leave blank to skip">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={0}
                      value={state.quickNeeds}
                      onChange={(e) => setState((prev) => ({ ...prev, quickNeeds: e.target.value }))}
                    />
                  </Field>
                  <Field label="Actually spent on Wants" hint="Leave blank to skip">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={0}
                      value={state.quickWants}
                      onChange={(e) => setState((prev) => ({ ...prev, quickWants: e.target.value }))}
                    />
                  </Field>
                  <Field label="Actual Savings & debt" hint="Optional">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={0}
                      value={state.quickSavings}
                      onChange={(e) => setState((prev) => ({ ...prev, quickSavings: e.target.value }))}
                    />
                  </Field>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Charts: Donut + Gap bars */}
      {ok && (
        <div className="pb-charts-grid has-two">
          <div className="pb-chart-card">
            <p className="pb-chart-title">Target vs actual gap bars</p>
            {gapRows.map((row) => {
              const targetPct = (row.target / maxGap) * 100;
              const actualVal = row.actual ?? 0;
              const actualPct = (actualVal / maxGap) * 100;
              const isOver = row.actual !== null && row.key !== "Savings & debt" && row.actual > row.target;
              const isShortSave = row.actual !== null && row.key === "Savings & debt" && row.actual < row.target;
              return (
                <div className="pb-gap-row" key={row.key}>
                  <div className="pb-progress-head">
                    <span>{row.key}</span>
                    <span>
                      Target {f(row.target)}
                      {row.actual !== null ? ` · Actual ${f(row.actual)}` : " · No actual entered"}
                    </span>
                  </div>
                  <div className="pb-gap-bars">
                    <div className="pb-gap-bar-line">
                      <span style={{ width: 46 }}>Target</span>
                      <div className="pb-gap-bar-track">
                        <div className="pb-bar-fill" style={{ width: `${Math.min(100, targetPct)}%`, background: row.color }} />
                      </div>
                    </div>
                    {row.actual !== null && (
                      <div className="pb-gap-bar-line">
                        <span style={{ width: 46 }}>Actual</span>
                        <div className="pb-gap-bar-track">
                          <div
                            className={`pb-bar-fill ${isOver || isShortSave ? "is-danger" : "is-good"}`}
                            style={{ width: `${Math.min(100, actualPct)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <Suspense fallback={<p className="tk-muted">Loading chart…</p>}>
            <DonutChart
              title={comparison.hasAnyActual ? "Actual spending & savings mix" : "Target budget split"}
              centerLabel={comparison.hasAnyActual ? "Assigned" : "Monthly"}
              centerValue={f(comparison.hasAnyActual ? totalAssigned : monthlyIncome)}
              formatValue={(v) => f(v)}
              slices={
                comparison.hasAnyActual
                  ? [
                      { label: "Needs", value: comparison.actual.needs ?? 0, color: "var(--pb-chart-1)" },
                      { label: "Wants", value: comparison.actual.wants ?? 0, color: "var(--pb-chart-4)" },
                      { label: "Savings", value: comparison.actual.savings ?? 0, color: "var(--pb-chart-2)" },
                    ]
                  : [
                      { label: "Needs", value: target.needs, color: "var(--pb-chart-1)" },
                      { label: "Wants", value: target.wants, color: "var(--pb-chart-4)" },
                      { label: "Savings", value: target.savings, color: "var(--pb-chart-2)" },
                    ]
              }
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}

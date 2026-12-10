"use client";

import { useState } from "react";
import { downloadText, formatNumber as f, toCsv, valid } from "#shared/core";
import { DataTable, Field, PrintButton, Results, ShareLinkButton, Tabs, Toggle, useLocalState } from "#shared/ui";
import { inflateTarget, isValidRate, monthlyForGoal, monthsForGoal, savingsSchedule, type DepositTiming } from "../../lib/retiregoals/goals";
import { SvgLineChart } from "../_components/retiregoals/SvgLineChart";
import { useToolParams } from "../_components/retiregoals/useToolParams";

type FamilyGoal = {
  id: string;
  name: string;
  target: number;
  months: number;
  current: number;
  priority: "High" | "Medium" | "Low";
};

const DEFAULT_GOALS: FamilyGoal[] = [
  { id: "g1", name: "Emergency Fund", target: 600000, months: 18, current: 150000, priority: "High" },
  { id: "g2", name: "Car / Down Payment", target: 1500000, months: 36, current: 250000, priority: "Medium" },
  { id: "g3", name: "Umrah / Family Travel", target: 800000, months: 24, current: 100000, priority: "Low" },
];

const DEFAULTS = {
  mode: "monthly",
  target: "1000000",
  months: "36",
  targetMonth: "",
  current: "100000",
  ret: "8",
  monthlyDeposit: "25000",
  infOn: "0",
  inf: "8",
  timing: "end",
};

function monthsBetweenTodayAndMonth(ym: string): number {
  const m = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!m) return NaN;
  const targetYear = Number(m[1]);
  const targetMonth = Number(m[2]) - 1;
  const now = new Date();
  const diff = (targetYear - now.getFullYear()) * 12 + (targetMonth - now.getMonth());
  return Math.max(1, diff);
}

function futureMonthLabel(monthsAhead: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + Math.max(0, Math.round(monthsAhead)), 1);
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function numVal(raw: string): number {
  const s = raw.trim();
  return s === "" ? NaN : Number(s);
}

export function Tool() {
  const [params, update, resetAll] = useToolParams("retire-goals:savings-goal", DEFAULTS);
  const [goals, setGoals] = useLocalState<FamilyGoal[]>("retire-goals:multi-goals", DEFAULT_GOALS);
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("500000");
  const [goalMonths, setGoalMonths] = useState("24");
  const [goalSaved, setGoalSaved] = useState("0");

  const rawTarget = numVal(params.target);
  const current = numVal(params.current);
  const ret = numVal(params.ret);
  const inf = numVal(params.inf);
  const monthlyDeposit = numVal(params.monthlyDeposit);
  const timing: DepositTiming = params.timing === "start" ? "start" : "end";
  const infOn = params.infOn === "1";

  const derivedMonths =
    params.targetMonth.trim() !== ""
      ? monthsBetweenTodayAndMonth(params.targetMonth)
      : Math.round(numVal(params.months));
  const rawMonths = numVal(params.months);
  const fractionalMonthsNotice = params.targetMonth.trim() === "" && Number.isFinite(rawMonths) && rawMonths % 1 !== 0;

  const returnError = Number.isFinite(ret) && !isValidRate(ret);
  const baseValid = valid(rawTarget, current, ret) && rawTarget > 0 && current >= 0 && isValidRate(ret);
  const monthsValid = Number.isFinite(derivedMonths) && derivedMonths >= 1 && derivedMonths <= 1200;

  const nominalTarget =
    baseValid && monthsValid
      ? infOn && isValidRate(inf)
        ? inflateTarget(rawTarget, inf, derivedMonths).nominalTarget
        : rawTarget
      : NaN;

  const isTimeMode = params.mode === "time";
  const monthlyNeeded =
    !isTimeMode && baseValid && monthsValid
      ? monthlyForGoal(nominalTarget, derivedMonths, current, ret, timing)
      : NaN;

  const solvedMonths =
    isTimeMode && baseValid && Number.isFinite(monthlyDeposit) && monthlyDeposit >= 0
      ? monthsForGoal(infOn && isValidRate(inf) ? rawTarget : rawTarget, current, monthlyDeposit, ret, timing)
      : NaN;

  const activeMonths = isTimeMode
    ? Number.isFinite(solvedMonths)
      ? Math.min(600, Math.max(1, solvedMonths))
      : 0
    : monthsValid
      ? derivedMonths
      : 0;
  const activeDeposit = isTimeMode ? (Number.isFinite(monthlyDeposit) ? monthlyDeposit : 0) : monthlyNeeded;
  const schedule =
    baseValid && activeMonths >= 1 && Number.isFinite(activeDeposit)
      ? savingsSchedule(activeMonths, current, activeDeposit, ret, timing)
      : [];

  function addGoal() {
    const t = Number(goalTarget);
    const m = Math.round(Number(goalMonths));
    const c = Number(goalSaved) || 0;
    if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(m) || m < 1 || c < 0) return;
    setGoals((prev) => [
      ...prev,
      { id: `${Date.now()}`, name: goalName.trim() || "New Goal", target: t, months: m, current: c, priority: "Medium" },
    ]);
    setGoalName("");
  }

  function exportCsv() {
    if (!schedule.length) return;
    const csv = toCsv([
      ["Month", "Deposit", "Interest", "Cumulative Contributed", "Balance"],
      ...schedule.map((r) => [r.month, Math.round(r.deposit), Math.round(r.interest), Math.round(r.principalTotal), Math.round(r.balance)]),
    ]);
    downloadText(csv, "savings-goal-schedule.csv", "text/csv");
  }

  const totalGoalsMonthly = isValidRate(ret)
    ? goals.reduce((acc, g) => acc + monthlyForGoal(g.target, g.months, g.current, ret, timing), 0)
    : NaN;

  return (
    <div className="rg-stack">
      <div className="rg-toolbar-actions">
        <div className="rg-chip-row">
          <ShareLinkButton />
          <PrintButton />
        </div>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={resetAll}>
          Reset defaults
        </button>
      </div>

      <Tabs
        label="Savings goal solver mode"
        value={params.mode}
        onChange={(mode) => update({ mode })}
        items={[
          {
            id: "monthly",
            label: "Find Monthly Saving",
            content: (
              <div className="tk-fields">
                <Field label="Goal amount">
                  <input type="number" min={1} step="any" value={params.target} onChange={(e) => update({ target: e.target.value })} />
                </Field>
                <Field label="Time" unit="months" hint={fractionalMonthsNotice ? `Rounded to ${derivedMonths} months` : undefined}>
                  <input type="number" min={1} step="any" value={params.months} onChange={(e) => update({ months: e.target.value, targetMonth: "" })} />
                </Field>
                <Field label="Or target month" hint="Overrides months if chosen">
                  <input type="month" value={params.targetMonth} onChange={(e) => update({ targetMonth: e.target.value })} />
                </Field>
              </div>
            ),
          },
          {
            id: "time",
            label: "How Long Will It Take?",
            content: (
              <div className="tk-fields">
                <Field label="Goal amount">
                  <input type="number" min={1} step="any" value={params.target} onChange={(e) => update({ target: e.target.value })} />
                </Field>
                <Field label="Monthly deposit">
                  <input type="number" min={0} step="any" value={params.monthlyDeposit} onChange={(e) => update({ monthlyDeposit: e.target.value })} />
                </Field>
              </div>
            ),
          },
        ]}
      />

      <div className="tk-fields">
        <Field label="Saved already">
          <input type="number" min={0} step="any" value={params.current} onChange={(e) => update({ current: e.target.value })} />
        </Field>
        <Field label="Return on savings" unit="% / year" hint="0 if held in cash">
          <input type="number" step="any" value={params.ret} onChange={(e) => update({ ret: e.target.value })} />
        </Field>
        {!isTimeMode && infOn && (
          <Field label="Goal inflation" unit="% / year">
            <input type="number" step="any" value={params.inf} onChange={(e) => update({ inf: e.target.value })} />
          </Field>
        )}
      </div>

      <div className="rg-chip-row">
        <Toggle
          label="Deposit at start of month (vs end of month)"
          checked={timing === "start"}
          onChange={(checked) => update({ timing: checked ? "start" : "end" })}
        />
        {!isTimeMode && (
          <Toggle
            label="Goal is in today's money (adjust for inflation)"
            checked={infOn}
            onChange={(checked) => update({ infOn: checked ? "1" : "0" })}
          />
        )}
      </div>

      {(!baseValid || (!isTimeMode && !monthsValid)) && (
        <p className="rg-banner-err" role="alert">
          {returnError
            ? "Return on savings must be above -100%."
            : "Enter a goal above 0, non-negative current savings, and at least 1 month."}
        </p>
      )}

      {baseValid && (isTimeMode || monthsValid) && (
        <>
          {current >= (isTimeMode ? rawTarget : nominalTarget) && (
            <p className="rg-banner-ok" role="status">
              Goal reached already ({futureMonthLabel(0)})! Your existing savings already meet or exceed your target.
            </p>
          )}

          {!isTimeMode && Number.isFinite(monthlyNeeded) && (
            <Results
              items={[
                { label: "Save every month", value: f(monthlyNeeded), main: true, hint: `Target month: ${futureMonthLabel(derivedMonths)}` },
                { label: infOn ? "Inflation-adjusted goal" : "Target goal", value: f(nominalTarget) },
                { label: "Total you contribute", value: f(monthlyNeeded * derivedMonths + current) },
                { label: "Growth from returns", value: f(Math.max(0, nominalTarget - monthlyNeeded * derivedMonths - current)) },
              ]}
            />
          )}

          {isTimeMode && (
            <Results
              items={[
                {
                  label: "Time needed",
                  value: Number.isFinite(solvedMonths)
                    ? `${solvedMonths} mo (${(solvedMonths / 12).toFixed(1)} yrs)`
                    : "Not reachable",
                  main: true,
                  hint: Number.isFinite(solvedMonths) ? `Projected date: ${futureMonthLabel(solvedMonths)}` : "Increase monthly deposit or return",
                },
                { label: "Target goal", value: f(rawTarget) },
                { label: "Saved already", value: f(current) },
              ]}
            />
          )}

          {schedule.length >= 2 && (
            <>
              <SvgLineChart
                title="Month-by-Month Savings Progress"
                xLabels={schedule.map((r) => `M${r.month}`)}
                series={[
                  { id: "bal", label: "Projected balance", values: schedule.map((r) => r.balance), tone: "brand" },
                  { id: "contrib", label: "Total cash put in", values: schedule.map((r) => r.principalTotal), tone: "muted", dashed: true },
                ]}
              />
              <div className="rg-chip-row">
                <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={exportCsv}>
                  Download CSV plan
                </button>
              </div>
            </>
          )}
        </>
      )}

      <fieldset className="rg-fieldset">
        <legend>Multiple Goals Planner (saved in this browser)</legend>
        <div className="rg-inline-row">
          <Field label="Goal name">
            <input type="text" placeholder="e.g. Car / Wedding / Umrah" value={goalName} onChange={(e) => setGoalName(e.target.value)} />
          </Field>
          <Field label="Target amount">
            <input type="number" min={1} step="any" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} />
          </Field>
          <Field label="Months">
            <input type="number" min={1} step={1} value={goalMonths} onChange={(e) => setGoalMonths(e.target.value)} />
          </Field>
          <Field label="Saved">
            <input type="number" min={0} step="any" value={goalSaved} onChange={(e) => setGoalSaved(e.target.value)} />
          </Field>
          <button type="button" className="tk-btn tk-btn-primary tk-btn-sm" onClick={addGoal}>
            Add goal
          </button>
        </div>

        {goals.length > 0 && isValidRate(ret) && (
          <div className="rg-stack" style={{ marginTop: 14, gap: 12 }}>
            <DataTable
              caption={`Combined monthly savings across ${goals.length} goals at ${ret}% return: ${f(totalGoalsMonthly)}/month`}
              columns={["Goal", "Target", "Months", "Saved", "Monthly Needed"]}
              rows={goals.map((g) => [
                g.name,
                f(g.target),
                String(g.months),
                f(g.current),
                f(monthlyForGoal(g.target, g.months, g.current, ret, timing)),
              ])}
            />
            <div className="rg-chip-row">
              {goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="tk-btn tk-btn-ghost tk-btn-sm"
                  onClick={() => setGoals((prev) => prev.filter((item) => item.id !== g.id))}
                >
                  Remove {g.name} ×
                </button>
              ))}
            </div>
          </div>
        )}
      </fieldset>
    </div>
  );
}

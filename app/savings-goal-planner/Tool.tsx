"use client";

import { lazy, Suspense, useState } from "react";
import { downloadText, formatNumber as f, loadOnce, toCsv, valid } from "#shared/core";
import { DataTable, Field, PrintButton, Results, ShareLinkButton, Tabs, Toggle, useLocalState } from "#shared/ui";
import { inflateTarget, isValidRate, monthlyForGoal, type DepositTiming } from "../../lib/retiregoals/goals";
import {
  bonusSchedule,
  formatBonuses,
  monthlyForGoalWithBonus,
  monthsForGoalWithBonus,
  parseBonuses,
  type BonusDeposit,
} from "../../lib/retiregoals/planner";
import { LazyDetails } from "../_components/retiregoals/LazyDetails";
import { SvgLineChart } from "../_components/retiregoals/SvgLineChart";
import { migrateStorageKey, useToolParams } from "../_components/retiregoals/useToolParams";

const loadExtras = loadOnce(() => import("../_components/retiregoals/SavingsExtras"));
const CommitteePanel = lazy(() => loadExtras().then((m) => ({ default: m.CommitteePanel })));
const PriorityPanel = lazy(() => loadExtras().then((m) => ({ default: m.PriorityPanel })));

const GOALS_KEY = "moneycalc:multi-goals:v1";
// One-time move from the old key names; runs before the first render reads storage.
migrateStorageKey("retire-goals:multi-goals", GOALS_KEY);

type FamilyGoal = {
  id: string;
  name: string;
  target: number;
  months: number;
  current: number;
  priority: "High" | "Medium" | "Low";
};

const DEFAULT_GOALS: FamilyGoal[] = [
  { id: "g1", name: "Emergency fund", target: 600000, months: 18, current: 150000, priority: "High" },
  { id: "g2", name: "Car down payment", target: 1500000, months: 36, current: 250000, priority: "Medium" },
  { id: "g3", name: "Umrah for the family", target: 800000, months: 24, current: 100000, priority: "Low" },
];

const DEFAULTS = {
  mode: "monthly",
  target: "1000000",
  months: "36",
  targetMonth: "",
  current: "100000",
  ret: "8",
  retSrc: "",
  monthlyDeposit: "25000",
  infOn: "0",
  inf: "8",
  timing: "end",
  bonus: "",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthsBetweenTodayAndMonth(ym: string): number {
  const m = /^(\d{4})-(\d{2})$/.exec(ym.trim());
  if (!m) return NaN;
  const now = new Date();
  const diff = (Number(m[1]) - now.getFullYear()) * 12 + (Number(m[2]) - 1 - now.getMonth());
  return Math.max(1, diff);
}

function futureMonthLabel(monthsAhead: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + Math.max(0, Math.round(monthsAhead)), 1);
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

function numVal(raw: string): number {
  const s = raw.trim();
  return s === "" ? NaN : Number(s);
}

export function Tool() {
  const [params, update, resetAll] = useToolParams("moneycalc:savings-goal:v1", DEFAULTS, "retire-goals:savings-goal");
  const [goals, setGoals] = useLocalState<FamilyGoal[]>(GOALS_KEY, DEFAULT_GOALS);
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
  const bonuses = parseBonuses(params.bonus);
  const startMonth0 = new Date().getMonth();

  const derivedMonths =
    params.targetMonth.trim() !== "" ? monthsBetweenTodayAndMonth(params.targetMonth) : Math.round(numVal(params.months));
  const rawMonths = numVal(params.months);
  const fractionalMonthsNotice = params.targetMonth.trim() === "" && Number.isFinite(rawMonths) && rawMonths % 1 !== 0;

  const returnError = Number.isFinite(ret) && !isValidRate(ret);
  const baseValid = valid(rawTarget, current, ret) && rawTarget > 0 && current >= 0 && isValidRate(ret);
  const monthsValid = Number.isFinite(derivedMonths) && derivedMonths >= 1 && derivedMonths <= 1200;

  const isTimeMode = params.mode === "time";
  const inflating = !isTimeMode && infOn && isValidRate(inf);
  const nominalTarget = baseValid && monthsValid ? (inflating ? inflateTarget(rawTarget, inf, derivedMonths).nominalTarget : rawTarget) : NaN;

  const monthlyNeeded =
    !isTimeMode && baseValid && monthsValid
      ? monthlyForGoalWithBonus(nominalTarget, derivedMonths, current, ret, timing, bonuses, startMonth0)
      : NaN;

  const solvedMonths =
    isTimeMode && baseValid && Number.isFinite(monthlyDeposit) && monthlyDeposit >= 0
      ? monthsForGoalWithBonus(rawTarget, monthlyDeposit, current, ret, timing, bonuses, startMonth0)
      : NaN;

  const activeMonths = isTimeMode ? (Number.isFinite(solvedMonths) ? Math.min(600, Math.max(1, solvedMonths)) : 0) : monthsValid ? derivedMonths : 0;
  const activeDeposit = isTimeMode ? (Number.isFinite(monthlyDeposit) ? monthlyDeposit : 0) : monthlyNeeded;
  const schedule =
    baseValid && activeMonths >= 1 && Number.isFinite(activeDeposit)
      ? bonusSchedule(Math.min(600, activeMonths), current, activeDeposit, ret, timing, bonuses, startMonth0)
      : [];
  const bonusTotal = schedule.reduce((s, r) => s + r.bonus, 0);

  const setBonuses = (list: BonusDeposit[]) => update({ bonus: formatBonuses(list) });

  function addGoal() {
    const t = Number(goalTarget);
    const m = Math.round(Number(goalMonths));
    const c = Number(goalSaved) || 0;
    if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(m) || m < 1 || c < 0) return;
    setGoals((prev) => [...prev, { id: `${Date.now()}`, name: goalName.trim() || "New goal", target: t, months: m, current: c, priority: "Medium" }]);
    setGoalName("");
  }

  function moveGoal(id: string, dir: -1 | 1) {
    setGoals((prev) => {
      const i = prev.findIndex((g) => g.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function exportCsv() {
    if (!schedule.length) return;
    const csv = toCsv([
      ["Month", "Deposit", "Bonus deposit", "Profit", "Total put in", "Balance"],
      ...schedule.map((r) => [r.month, Math.round(r.deposit), Math.round(r.bonus), Math.round(r.interest), Math.round(r.principalTotal), Math.round(r.balance)]),
    ]);
    downloadText(csv, "savings-goal-schedule.csv", "text/csv");
  }

  const totalGoalsMonthly = isValidRate(ret) ? goals.reduce((acc, g) => acc + monthlyForGoal(g.target, g.months, g.current, ret, timing), 0) : NaN;

  return (
    <div className="rg-stack">
      <div className="rg-toolbar-actions">
        <div className="rg-chip-row">
          <ShareLinkButton />
          <PrintButton />
        </div>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={resetAll}>
          Reset this tool
        </button>
      </div>

      <Tabs
        label="Savings goal mode"
        value={params.mode}
        onChange={(mode) => update({ mode })}
        items={[
          {
            id: "monthly",
            label: "Find monthly saving",
            content: (
              <div className="tk-fields">
                <Field label="Goal amount" unit="Rs">
                  <input type="number" min={1} step="any" inputMode="decimal" value={params.target} onChange={(e) => update({ target: e.target.value })} />
                </Field>
                <Field label="Time" unit="months" hint={fractionalMonthsNotice ? `Rounded to ${derivedMonths} months` : undefined}>
                  <input type="number" min={1} step="any" inputMode="decimal" value={params.months} onChange={(e) => update({ months: e.target.value, targetMonth: "" })} />
                </Field>
                <Field label="Or target month" hint="Overrides months if chosen">
                  <input type="month" value={params.targetMonth} onChange={(e) => update({ targetMonth: e.target.value })} />
                </Field>
              </div>
            ),
          },
          {
            id: "time",
            label: "How long will it take?",
            content: (
              <div className="tk-fields">
                <Field label="Goal amount" unit="Rs">
                  <input type="number" min={1} step="any" inputMode="decimal" value={params.target} onChange={(e) => update({ target: e.target.value })} />
                </Field>
                <Field label="Monthly deposit" unit="Rs">
                  <input type="number" min={0} step="any" inputMode="decimal" value={params.monthlyDeposit} onChange={(e) => update({ monthlyDeposit: e.target.value })} />
                </Field>
              </div>
            ),
          },
        ]}
      />

      <div className="tk-fields">
        <Field label="Saved already" unit="Rs">
          <input type="number" min={0} step="any" inputMode="decimal" value={params.current} onChange={(e) => update({ current: e.target.value })} />
        </Field>
        <Field label="Expected return" unit="% / year" hint="0 if the money sits in cash">
          <input type="number" step="any" inputMode="decimal" value={params.ret} onChange={(e) => update({ ret: e.target.value })} />
        </Field>
        <Field label="Where this return comes from" hint="Your own note, for example your bank's profit rate sheet. The site suggests no rate.">
          <input type="text" maxLength={120} value={params.retSrc} onChange={(e) => update({ retSrc: e.target.value })} />
        </Field>
        {!isTimeMode && infOn && (
          <Field label="Price rise of this goal" unit="% / year">
            <input type="number" step="any" inputMode="decimal" value={params.inf} onChange={(e) => update({ inf: e.target.value })} />
          </Field>
        )}
      </div>

      <div className="rg-chip-row">
        <Toggle label="Deposit at the start of each month" checked={timing === "start"} onChange={(checked) => update({ timing: checked ? "start" : "end" })} />
        {!isTimeMode && (
          <Toggle label="Goal is in today's money (adjust for price rises)" checked={infOn} onChange={(checked) => update({ infOn: checked ? "1" : "0" })} />
        )}
      </div>

      <details className="rg-fieldset rg-lazy" open={bonuses.length > 0 || undefined}>
        <summary>Eid and bonus months</summary>
        <p className="tk-muted" style={{ marginTop: 0 }}>
          Add a one-off deposit that repeats each year in a chosen month, such as a bonus in June or Eid money. It goes in on top of the
          monthly deposit.
        </p>
        {bonuses.map((b, idx) => (
          <div className="rg-inline-row" key={idx}>
            <Field label="Month">
              <select value={b.month} onChange={(e) => setBonuses(bonuses.map((x, k) => (k === idx ? { ...x, month: Number(e.target.value) } : x)))}>
                {MONTHS.map((m, k) => (
                  <option key={m} value={k + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount" unit="Rs">
              <input
                type="number"
                min={1}
                step="any"
                inputMode="decimal"
                defaultValue={b.amount}
                onBlur={(e) => {
                  const v = Number(e.target.value);
                  setBonuses(v > 0 ? bonuses.map((x, k) => (k === idx ? { ...x, amount: v } : x)) : bonuses.filter((_, k) => k !== idx));
                }}
              />
            </Field>
            <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setBonuses(bonuses.filter((_, k) => k !== idx))}>
              Remove
            </button>
          </div>
        ))}
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setBonuses([...bonuses, { month: 6, amount: 50000 }])}>
          Add a bonus month
        </button>
      </details>

      {(!baseValid || (!isTimeMode && !monthsValid)) && (
        <p className="rg-banner-err" role="alert">
          {returnError ? "Expected return must be above -100%." : "Enter a goal above 0, savings of 0 or more, and at least 1 month."}
        </p>
      )}

      {baseValid && (isTimeMode || monthsValid) && (
        <>
          {current >= (isTimeMode ? rawTarget : nominalTarget) && (
            <p className="rg-banner-ok" role="status">
              Your savings already meet this goal.
            </p>
          )}

          {!isTimeMode && Number.isFinite(monthlyNeeded) && (
            <Results
              items={[
                { label: "Save every month", value: f(monthlyNeeded), main: true, hint: `Target month: ${futureMonthLabel(derivedMonths)}` },
                ...(inflating
                  ? [
                      { label: "Goal in today's rupees", value: f(rawTarget) },
                      { label: `Goal in rupees of ${futureMonthLabel(derivedMonths)}`, value: f(nominalTarget), hint: `At ${inf}% a year` },
                    ]
                  : [{ label: "Target goal", value: f(nominalTarget) }]),
                { label: "Total you put in", value: f(monthlyNeeded * derivedMonths + current + bonusTotal), hint: bonusTotal > 0 ? `Includes ${f(bonusTotal)} in bonus months` : undefined },
                { label: "Growth from returns", value: f(Math.max(0, nominalTarget - monthlyNeeded * derivedMonths - current - bonusTotal)) },
              ]}
            />
          )}

          {isTimeMode && (
            <Results
              items={[
                {
                  label: "Time needed",
                  value: Number.isFinite(solvedMonths) ? `${solvedMonths} months (${(solvedMonths / 12).toFixed(1)} years)` : "Not reachable",
                  main: true,
                  hint: Number.isFinite(solvedMonths) ? `Projected month: ${futureMonthLabel(solvedMonths)}` : "Raise the monthly deposit or add bonus months",
                },
                { label: "Target goal", value: f(rawTarget) },
                { label: "Saved already", value: f(current) },
              ]}
            />
          )}

          {params.retSrc.trim() && (
            <p className="tk-muted" style={{ margin: 0 }}>
              Return of {params.ret}% a year, source noted by you: {params.retSrc.trim()}
            </p>
          )}

          {schedule.length >= 2 && (
            <>
              <SvgLineChart
                title="Month by month savings progress"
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

          <LazyDetails summary="Committee (BC) instead of saving?">
            {() => (
              <Suspense fallback={<p className="tk-muted">Loading the comparison...</p>}>
                <CommitteePanel monthly={Number.isFinite(activeDeposit) ? Math.round(activeDeposit) : 0} ret={ret} />
              </Suspense>
            )}
          </LazyDetails>
        </>
      )}

      <fieldset className="rg-fieldset">
        <legend>Several goals (saved in this browser)</legend>
        <div className="rg-inline-row">
          <Field label="Goal name">
            <input type="text" placeholder="Car, wedding, Umrah" value={goalName} onChange={(e) => setGoalName(e.target.value)} />
          </Field>
          <Field label="Target amount" unit="Rs">
            <input type="number" min={1} step="any" inputMode="decimal" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} />
          </Field>
          <Field label="Months">
            <input type="number" min={1} step={1} inputMode="numeric" value={goalMonths} onChange={(e) => setGoalMonths(e.target.value)} />
          </Field>
          <Field label="Saved" unit="Rs">
            <input type="number" min={0} step="any" inputMode="decimal" value={goalSaved} onChange={(e) => setGoalSaved(e.target.value)} />
          </Field>
          <button type="button" className="tk-btn tk-btn-primary tk-btn-sm" onClick={addGoal}>
            Add goal
          </button>
        </div>

        {goals.length > 0 && isValidRate(ret) && (
          <div className="rg-stack" style={{ marginTop: 16, gap: 12 }}>
            <DataTable
              caption={`Combined monthly saving across ${goals.length} goals at ${ret}% return: ${f(totalGoalsMonthly)} a month`}
              columns={["Goal", "Priority", "Target", "Months", "Saved", "Monthly needed"]}
              rows={goals.map((g) => [g.name, g.priority, f(g.target), String(g.months), f(g.current), f(monthlyForGoal(g.target, g.months, g.current, ret, timing))])}
            />
            <div className="rg-chip-row">
              {goals.map((g) => (
                <span key={g.id} className="rg-chip-row">
                  <select
                    aria-label={`Priority of ${g.name}`}
                    value={g.priority}
                    onChange={(e) =>
                      setGoals((prev) => prev.map((x) => (x.id === g.id ? { ...x, priority: e.target.value as FamilyGoal["priority"] } : x)))
                    }
                  >
                    <option>High</option>
                    <option>Medium</option>
                    <option>Low</option>
                  </select>
                  <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setGoals((prev) => prev.filter((item) => item.id !== g.id))}>
                    Remove {g.name}
                  </button>
                </span>
              ))}
            </div>
            <LazyDetails summary="Fill goals in priority order from one monthly budget">
              {() => (
                <Suspense fallback={<p className="tk-muted">Loading the timeline...</p>}>
                  <PriorityPanel goals={goals} ret={ret} onMove={moveGoal} />
                </Suspense>
              )}
            </LazyDetails>
          </div>
        )}
      </fieldset>
    </div>
  );
}

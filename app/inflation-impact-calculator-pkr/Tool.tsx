"use client";

import { lazy, Suspense } from "react";
import { formatNumber as f, valid } from "#shared/core";
import { DataTable, Field, PrintButton, Results, ShareLinkButton, Tabs } from "#shared/ui";
import { impliedRate, inflation, inflationSeries, isValidRate, rupeeDepreciation } from "../../lib/retiregoals/goals";
import type { CpiCountry } from "../../lib/retiregoals/cpi";
import { SvgLineChart } from "../_components/retiregoals/SvgLineChart";
import { useToolParams } from "../_components/retiregoals/useToolParams";

const LazyHistoricalTab = lazy(() => import("../_components/retiregoals/InflationHistoricalTab"));

const DEFAULTS = {
  tab: "future",
  amount: "10000",
  rate: "10",
  years: "10",
  from: "100",
  to: "250",
  span: "10",
  pkr: "1000000",
  usdRate: "278",
  depRate: "6",
  country: "PK",
  histAmount: "1000",
  fromY: "2010",
  toY: "2024",
};

function numVal(raw: string): number {
  const s = raw.trim();
  return s === "" ? NaN : Number(s);
}

export function Tool() {
  const [params, update, resetAll] = useToolParams("retire-goals:inflation", DEFAULTS);

  const amount = numVal(params.amount);
  const rate = numVal(params.rate);
  const years = numVal(params.years);
  const from = numVal(params.from);
  const to = numVal(params.to);
  const span = numVal(params.span);
  const pkr = numVal(params.pkr);
  const usdRate = numVal(params.usdRate);
  const depRate = numVal(params.depRate);

  const ok = valid(amount, rate, years) && amount >= 0 && years >= 0 && isValidRate(rate);
  const r = ok ? inflation(amount, rate, years) : null;
  const series = ok && years >= 1 ? inflationSeries(amount, rate, years, [5, 10, 15]) : [];
  const okRate = valid(from, to, span) && from > 0 && to > 0 && span > 0;
  const fx = valid(pkr, usdRate, depRate, years) ? rupeeDepreciation(pkr, usdRate, depRate, years) : null;

  const futureTab = (
    <div className="rg-stack">
      <div className="tk-fields">
        <Field label="Amount">
          <input type="number" min={0} step="any" value={params.amount} onChange={(e) => update({ amount: e.target.value })} />
        </Field>
        <Field label="Inflation" unit="% / year" hint="Negative values allowed (> -100) for deflation">
          <input type="number" step="any" value={params.rate} onChange={(e) => update({ rate: e.target.value })} />
        </Field>
        <Field label="Years">
          <input type="number" min={0} max={100} step="any" value={params.years} onChange={(e) => update({ years: e.target.value })} />
        </Field>
      </div>

      {!r && (
        <p className="rg-banner-err" role="alert">
          Enter an amount and years of 0 or more, and an inflation rate strictly above -100%.
        </p>
      )}

      {r && (
        <>
          <Results
            items={[
              { label: "Will cost", value: f(r.futureCost), main: true, hint: `What costs ${f(amount)} today` },
              { label: "Worth in today's money", value: f(r.todaysValue), hint: `${f(amount)} kept in cash` },
              { label: "Buying power lost", value: `${f(r.lostPercent)}%` },
            ]}
          />

          {series.length >= 2 && (
            <>
              <SvgLineChart
                title="Cost Growth Scenarios (Your Rate vs 5% / 10% / 15%)"
                xLabels={series.map((pt) => `Yr ${pt.year}`)}
                series={[
                  { id: "user", label: `Selected (${rate}%)`, values: series.map((pt) => pt.futureCost), tone: "brand" },
                  { id: "r5", label: "5% scenario", values: series.map((pt) => pt.scenarios[5]), tone: "success", dashed: true },
                  { id: "r10", label: "10% scenario", values: series.map((pt) => pt.scenarios[10]), tone: "muted", dashed: true },
                  { id: "r15", label: "15% scenario", values: series.map((pt) => pt.scenarios[15]), tone: "danger", dashed: true },
                ]}
              />

              <DataTable
                caption="Year-by-year purchasing power & scenario table"
                columns={["Year", `Cost (${rate}%)`, "Cash Buying Power", "10% Ref Cost", "15% Ref Cost"]}
                rows={series.map((row) => [
                  `Year ${row.year}`,
                  f(row.futureCost),
                  f(row.todaysValue),
                  f(row.scenarios[10]),
                  f(row.scenarios[15]),
                ])}
              />
            </>
          )}
        </>
      )}

      <fieldset className="rg-fieldset">
        <legend>Implied Average Inflation Between Two Prices</legend>
        <div className="tk-fields">
          <Field label="Price then">
            <input type="number" min={0.01} step="any" value={params.from} onChange={(e) => update({ from: e.target.value })} />
          </Field>
          <Field label="Price now">
            <input type="number" min={0.01} step="any" value={params.to} onChange={(e) => update({ to: e.target.value })} />
          </Field>
          <Field label="Years between">
            <input type="number" min={0.01} step="any" value={params.span} onChange={(e) => update({ span: e.target.value })} />
          </Field>
        </div>
        {!okRate && (
          <p className="rg-banner-err" role="alert">
            Enter prices strictly above 0 and years above 0.
          </p>
        )}
        {okRate && (
          <Results items={[{ label: "Implied annual inflation", value: `${f(impliedRate(from, to, span))}% / year`, main: true }]} />
        )}
      </fieldset>

      <fieldset className="rg-fieldset">
        <legend>Rupee Depreciation Companion (PKR → USD)</legend>
        <div className="tk-fields">
          <Field label="PKR savings">
            <input type="number" min={0} step="any" value={params.pkr} onChange={(e) => update({ pkr: e.target.value })} />
          </Field>
          <Field label="USD/PKR rate today">
            <input type="number" min={1} step="any" value={params.usdRate} onChange={(e) => update({ usdRate: e.target.value })} />
          </Field>
          <Field label="Annual PKR depreciation" unit="% / yr">
            <input type="number" step="any" value={params.depRate} onChange={(e) => update({ depRate: e.target.value })} />
          </Field>
        </div>
        {!fx && (
          <p className="rg-banner-err" role="alert">
            Enter non-negative PKR amount, positive FX rate, and depreciation strictly above -100%.
          </p>
        )}
        {fx && (
          <Results
            items={[
              { label: `Projected USD/PKR in ${years} yrs`, value: f(fx.futureUsdRate, 2), main: true },
              { label: "USD value today", value: `$${f(fx.usdValueToday, 0)}` },
              { label: `Same PKR in USD after ${years} yrs`, value: `$${f(fx.usdValueThen, 0)}` },
            ]}
          />
        )}
      </fieldset>

      <p className="tk-muted">
        Check whether your annual pay raise beats inflation on{" "}
        <a href="https://salary-lab.netlify.app/increment-calculator/" target="_blank" rel="noopener noreferrer">
          Salary Lab Increment Calculator
        </a>
        .
      </p>
    </div>
  );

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
        label="Inflation calculator modes"
        value={params.tab}
        onChange={(tab) => update({ tab })}
        items={[
          { id: "future", label: "Future Cost & Depreciation", content: futureTab },
          {
            id: "historical",
            label: "Historical CPI (PK & US)",
            content:
              params.tab === "historical" ? (
                <Suspense fallback={<p className="tk-muted">Loading historical CPI explorer…</p>}>
                  <LazyHistoricalTab
                    country={(params.country === "US" ? "US" : "PK") as CpiCountry}
                    amount={params.histAmount}
                    fromYear={params.fromY}
                    toYear={params.toY}
                    onChange={(k, v) => update({ [k]: v })}
                  />
                </Suspense>
              ) : null,
          },
        ]}
      />
    </div>
  );
}

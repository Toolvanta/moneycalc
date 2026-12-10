"use client";

import { useEffect, useState } from "react";
import { formatNumber as f, loadOnce } from "#shared/core";
import { DataTable, Field, Results, Select } from "#shared/ui";
import type { CpiConversionResult, CpiCountry } from "../../../lib/retiregoals/cpi";
import { cpiSentence } from "../../../lib/retiregoals/planner";
import { formatLakh } from "../../../lib/common/numbers";
import { SvgLineChart } from "./SvgLineChart";

const loadCpi = loadOnce(() => import("../../../lib/retiregoals/cpi"));

type Props = {
  country: CpiCountry;
  amount: string;
  fromYear: string;
  toYear: string;
  onChange: (key: "country" | "histAmount" | "fromY" | "toY", val: string) => void;
};

export default function InflationHistoricalTab({ country, amount, fromYear, toYear, onChange }: Props) {
  const [mod, setMod] = useState<Awaited<ReturnType<typeof loadCpi>> | null>(null);

  useEffect(() => {
    let active = true;
    loadCpi().then((m) => {
      if (active) setMod(m);
    });
    return () => {
      active = false;
    };
  }, []);

  const amtNum = Number(amount);
  const y1Num = Number(fromYear);
  const y2Num = Number(toYear);

  const range = mod ? mod.cpiAvailableRange(country) : country === "PK" ? { minYear: 1960, maxYear: 2025 } : { minYear: 1960, maxYear: 2025 };
  const res: CpiConversionResult | null = mod ? mod.cpiConvert(country, amtNum, y1Num, y2Num) : null;

  return (
    <div className="rg-stack">
      <div className="tk-fields">
        <Select
          label="CPI dataset"
          value={country}
          onChange={(v) => onChange("country", v)}
          options={[
            { value: "PK", label: "Pakistan CPI (World Bank FP.CPI.TOTL)" },
            { value: "US", label: "United States CPI-U (BLS)" },
          ]}
        />
        <Field label={`Amount (${country === "PK" ? "PKR" : "USD"})`}>
          <input type="number" min={0} step="any" value={amount} onChange={(e) => onChange("histAmount", e.target.value)} />
        </Field>
        <Field label="From year" hint={`Available ${range.minYear} to ${range.maxYear}`}>
          <input type="number" min={range.minYear} max={range.maxYear} step={1} value={fromYear} onChange={(e) => onChange("fromY", e.target.value)} />
        </Field>
        <Field label="To year" hint={`Available ${range.minYear} to ${range.maxYear}`}>
          <input type="number" min={range.minYear} max={range.maxYear} step={1} value={toYear} onChange={(e) => onChange("toY", e.target.value)} />
        </Field>
      </div>

      {!res && <p className="tk-muted">Loading historical CPI dataset...</p>}

      {res && !res.ok && (
        <p className="rg-banner-err" role="alert">
          {res.error} (Available years: {res.minYear} to {res.maxYear})
        </p>
      )}

      {res && res.ok && (
        <>
          <p className="rg-sentence" aria-live="polite">
            {cpiSentence(res.amount, res.fromYear, res.toYear, res.convertedAmount, (n) =>
              country === "PK" ? `Rs ${formatLakh(n)}` : `${f(n, 0)}`,
            )}
          </p>
          <Results
            items={[
              {
                label: `${f(res.amount)} in ${res.fromYear} equals (${res.toYear})`,
                value: `${country === "PK" ? "Rs " : "$"}${f(res.convertedAmount)}`,
                main: true,
                hint: `${res.multiplier.toFixed(2)} times the ${res.fromYear} price level`,
              },
              { label: "Cumulative price change", value: `${f(res.cumulativePct)}%` },
              { label: "Implied average annual CPI", value: `${f(res.impliedAnnualPct)}% / yr` },
              { label: "Buying power change", value: `${f(res.buyingPowerChangePct)}%` },
            ]}
          />

          <p className="tk-muted">
            Source: <strong>{res.meta.source}</strong> ({res.meta.license}). Annual data through <strong>{res.meta.asOf}</strong>; values
            last checked {mod?.CPI_DATA_STATUS.lastChecked}. {mod?.CPI_DATA_STATUS.nextUpdate}. Annual figures only: no monthly
            series is bundled.
          </p>

          {res.series.length >= 2 && (
            <>
              <SvgLineChart
                title={`Historical purchasing power equivalent (${res.fromYear} to ${res.toYear})`}
                xLabels={res.series.map((p) => String(p.year))}
                series={[
                  {
                    id: "eq",
                    label: "Equivalent nominal amount",
                    values: res.series.map((p) => p.equivalentValue),
                    tone: "brand",
                  },
                ]}
              />

              <DataTable
                caption="Historical CPI year-by-year table"
                columns={["Year", "CPI Index", "YoY Inflation %", "Equivalent Value"]}
                rows={res.series.map((p) => [
                  String(p.year),
                  p.index.toFixed(2),
                  p.yoyPct !== null ? `${p.yoyPct.toFixed(1)}%` : "-",
                  f(p.equivalentValue),
                ])}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

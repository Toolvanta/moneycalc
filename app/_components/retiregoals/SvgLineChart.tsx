"use client";

import { useId, useState } from "react";
import { formatNumber } from "#shared/core";

export type ChartSeries = {
  id: string;
  label: string;
  values: number[];
  tone?: "brand" | "text" | "success" | "danger" | "muted";
  dashed?: boolean;
};

export type ChartBand = {
  label: string;
  lower: number[];
  upper: number[];
};

const TONE_COLOR: Record<NonNullable<ChartSeries["tone"]>, string> = {
  brand: "var(--tk-brand)",
  text: "var(--tk-text)",
  success: "var(--tk-success)",
  danger: "var(--tk-danger)",
  muted: "var(--tk-muted)",
};

function compactTick(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return formatNumber(n, 0);
}

export function SvgLineChart({
  title,
  xLabels,
  xAxisLabel,
  series,
  band,
  markerIndex,
  markerLabel,
  caption,
  valuePrefix = "",
  valueSuffix = "",
}: {
  title: string;
  xLabels: (string | number)[];
  xAxisLabel?: string;
  series: ChartSeries[];
  band?: ChartBand;
  markerIndex?: number;
  markerLabel?: string;
  caption?: string;
  valuePrefix?: string;
  valueSuffix?: string;
}) {
  const scrubberId = useId();
  const count = xLabels.length;
  const [inspectIdx, setInspectIdx] = useState<number | null>(null);

  if (count < 2 || !series.length) return null;

  const activeIdx =
    inspectIdx !== null ? Math.max(0, Math.min(count - 1, inspectIdx)) : count - 1;

  const allVals: number[] = [];
  for (const s of series) {
    for (const v of s.values) {
      if (Number.isFinite(v)) allVals.push(v);
    }
  }
  if (band) {
    for (const v of band.lower) if (Number.isFinite(v)) allVals.push(v);
    for (const v of band.upper) if (Number.isFinite(v)) allVals.push(v);
  }
  if (!allVals.length) return null;

  const rawMin = Math.min(0, ...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(1e-6, rawMax - rawMin);
  const yMin = rawMin;
  const yMax = rawMax + span * 0.08;

  const W = 720;
  const H = 260;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xAt = (i: number) => padL + (i / (count - 1)) * plotW;
  const yAt = (v: number) => padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

  const pathFor = (vals: number[]) =>
    vals
      .map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(Number.isFinite(v) ? v : yMin).toFixed(1)}`)
      .join(" ");

  let bandPath = "";
  if (band && band.upper.length === count && band.lower.length === count) {
    const top = band.upper.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
    const bot = [...band.lower]
      .reverse()
      .map((v, ri) => {
        const i = count - 1 - ri;
        return `L${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`;
      })
      .join(" ");
    bandPath = `${top} ${bot} Z`;
  }

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => yMin + (yMax - yMin) * t);
  const xTickStep = Math.max(1, Math.ceil((count - 1) / 6));
  const xTicks: number[] = [];
  for (let i = 0; i < count; i += xTickStep) xTicks.push(i);
  if (xTicks[xTicks.length - 1] !== count - 1) xTicks.push(count - 1);

  return (
    <figure className="rg-chart-figure">
      <div className="rg-chart-head">
        <p className="rg-chart-title">{title}</p>
        <div className="rg-chart-legend" aria-hidden="true">
          {band && (
            <span className="rg-legend-item">
              <span
                className="rg-legend-swatch"
                style={{ height: 10, background: "var(--tk-brand)", opacity: 0.25, borderRadius: 2 }}
              />
              {band.label}
            </span>
          )}
          {series.map((s) => (
            <span key={s.id} className="rg-legend-item">
              <span
                className="rg-legend-swatch"
                style={{
                  borderTop: `3px ${s.dashed ? "dashed" : "solid"} ${TONE_COLOR[s.tone ?? "brand"]}`,
                }}
              />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <svg
        className="rg-chart-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={title}
      >
        <title>{title}</title>

        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((val, idx) => {
          const y = yAt(val);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="var(--tk-border)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--tk-muted)"
              >
                {compactTick(val)}
              </text>
            </g>
          );
        })}

        {/* X ticks */}
        {xTicks.map((i) => (
          <text
            key={i}
            x={xAt(i)}
            y={H - 10}
            textAnchor="middle"
            fontSize="11"
            fill="var(--tk-muted)"
          >
            {String(xLabels[i])}
          </text>
        ))}

        {/* Confidence band */}
        {bandPath && (
          <path d={bandPath} fill="var(--tk-brand)" fillOpacity="0.18" stroke="none" />
        )}

        {/* Vertical marker (e.g., Retirement age) */}
        {markerIndex !== undefined && markerIndex >= 0 && markerIndex < count && (
          <g>
            <line
              x1={xAt(markerIndex)}
              y1={padT}
              x2={xAt(markerIndex)}
              y2={H - padB}
              stroke="var(--tk-muted)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            {markerLabel && (
              <text
                x={xAt(markerIndex) + 4}
                y={padT + 12}
                fontSize="11"
                fontWeight="700"
                fill="var(--tk-muted)"
              >
                {markerLabel}
              </text>
            )}
          </g>
        )}

        {/* Series lines */}
        {series.map((s) => (
          <path
            key={s.id}
            d={pathFor(s.values)}
            fill="none"
            stroke={TONE_COLOR[s.tone ?? "brand"]}
            strokeWidth={s.dashed ? 2 : 3}
            strokeDasharray={s.dashed ? "6 4" : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Active inspect line + dots */}
        <line
          x1={xAt(activeIdx)}
          y1={padT}
          x2={xAt(activeIdx)}
          y2={H - padB}
          stroke="var(--tk-text)"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        {series.map((s) => {
          const val = s.values[activeIdx];
          if (!Number.isFinite(val)) return null;
          return (
            <circle
              key={s.id}
              cx={xAt(activeIdx)}
              cy={yAt(val)}
              r="4.5"
              fill={TONE_COLOR[s.tone ?? "brand"]}
              stroke="var(--tk-surface)"
              strokeWidth="2"
            />
          );
        })}
      </svg>

      <div className="rg-chart-scrubber rg-no-print">
        <label htmlFor={scrubberId} className="tk-field-label">
          Inspect {xAxisLabel ?? "point"}: {String(xLabels[activeIdx])}
        </label>
        <input
          id={scrubberId}
          type="range"
          min={0}
          max={count - 1}
          step={1}
          value={activeIdx}
          onChange={(e) => setInspectIdx(Number(e.target.value))}
        />
        <span aria-live="polite">
          {series
            .map((s) => `${s.label}: ${valuePrefix}${formatNumber(s.values[activeIdx] ?? NaN, 0)}${valueSuffix}`)
            .join(" · ")}
        </span>
      </div>

      {caption && <figcaption className="rg-chart-caption">{caption}</figcaption>}
    </figure>
  );
}

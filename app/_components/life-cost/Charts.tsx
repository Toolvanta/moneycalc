"use client";

import { amountInWords, formatMoney, type MoneyPrefs } from "../../../lib/life-cost/money";

const SERIES_COLORS = [
  "var(--tk-brand)",
  "var(--tk-success)",
  "color-mix(in srgb, var(--tk-text) 78%, var(--tk-brand))",
  "var(--tk-danger)",
  "color-mix(in srgb, var(--tk-brand) 55%, var(--tk-success))",
  "var(--tk-muted)",
  "color-mix(in srgb, var(--tk-success) 60%, var(--tk-text))",
  "color-mix(in srgb, var(--tk-danger) 60%, var(--tk-brand))",
  "color-mix(in srgb, var(--tk-brand) 45%, var(--tk-muted))",
];

function compactAxis(v: number, prefs: MoneyPrefs): string {
  if (!Number.isFinite(v)) return "0";
  const abs = Math.abs(v);
  if (abs >= 1000) return amountInWords(v, prefs.grouping);
  return String(Math.round(v));
}

export type CrossoverPoint = {
  year: number;
  buyValue: number;
  rentValue: number;
};

export function CrossoverLineChart({
  title,
  points,
  buyLabel,
  rentLabel,
  crossoverYear,
  prefs,
}: {
  title: string;
  points: CrossoverPoint[];
  buyLabel: string;
  rentLabel: string;
  crossoverYear: number | null;
  prefs: MoneyPrefs;
}) {
  if (!points.length) return null;

  const width = 640;
  const height = 260;
  const padL = 74;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = points.flatMap((p) => [p.buyValue, p.rentValue]);
  let minY = Math.min(...allVals, 0);
  let maxY = Math.max(...allVals, 1);
  if (maxY - minY < 1) {
    maxY += 1;
    minY -= 1;
  }
  const spanY = maxY - minY;
  const minX = points[0].year;
  const maxX = points[points.length - 1].year;
  const spanX = Math.max(1, maxX - minX);

  const px = (yr: number) => padL + ((yr - minX) / spanX) * plotW;
  const py = (val: number) => padT + ((maxY - val) / spanY) * plotH;

  const buyPath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${px(p.year).toFixed(1)} ${py(p.buyValue).toFixed(1)}`)
    .join(" ");
  const rentPath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${px(p.year).toFixed(1)} ${py(p.rentValue).toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minY + spanY * t);
  const crossPt = crossoverYear ? points.find((p) => p.year === crossoverYear) : undefined;

  return (
    <figure className="lc-chart-card">
      <div className="lc-chart-head">
        <h3 className="lc-chart-title">{title}</h3>
        {crossoverYear && <span className="lc-badge">Crossover: Year {crossoverYear}</span>}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="lc-chart-svg"
        role="img"
        aria-label={`${title} comparing ${buyLabel} and ${rentLabel} over ${points.length} years`}
      >
        {yTicks.map((val, idx) => {
          const y = py(val);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--tk-border)"
                strokeDasharray={idx === 0 ? undefined : "3 4"}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--tk-muted)"
              >
                {compactAxis(val, prefs)}
              </text>
            </g>
          );
        })}

        {points.map((p, idx) => {
          const step = Math.max(1, Math.ceil(points.length / 8));
          if (idx % step !== 0 && idx !== points.length - 1) return null;
          return (
            <text
              key={p.year}
              x={px(p.year)}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill="var(--tk-muted)"
            >
              Y{p.year}
            </text>
          );
        })}

        <path d={rentPath} fill="none" stroke="var(--tk-text)" strokeWidth="2.5" strokeDasharray="6 4" />
        <path d={buyPath} fill="none" stroke="var(--tk-brand)" strokeWidth="3.2" />

        {crossPt && (
          <circle
            cx={px(crossPt.year)}
            cy={py(crossPt.buyValue)}
            r="5.5"
            fill="var(--tk-brand)"
            stroke="var(--tk-ink)"
            strokeWidth="2"
          />
        )}
      </svg>
      <div className="lc-legend">
        <span className="lc-legend-item">
          <span className="lc-swatch" style={{ background: "var(--tk-brand)" }} />
          {buyLabel} ({formatMoney(points[points.length - 1].buyValue, prefs)})
        </span>
        <span className="lc-legend-item">
          <span className="lc-swatch" style={{ background: "var(--tk-text)" }} />
          {rentLabel} ({formatMoney(points[points.length - 1].rentValue, prefs)})
        </span>
      </div>
    </figure>
  );
}

export type DonutSlice = {
  label: string;
  value: number;
};

export function DonutChart({
  title,
  slices,
  centerLabel,
  centerValue,
  prefs,
}: {
  title: string;
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  prefs: MoneyPrefs;
}) {
  const positive = slices.filter((s) => s.value > 0);
  const total = positive.reduce((s, x) => s + x.value, 0);
  if (!positive.length || total <= 0) return null;

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = 64;
  const circumference = 2 * Math.PI * r;

  let offset = 0;
  const segments = positive.map((slice, idx) => {
    const frac = slice.value / total;
    const len = frac * circumference;
    const seg = {
      ...slice,
      frac,
      len,
      offset,
      color: SERIES_COLORS[idx % SERIES_COLORS.length],
    };
    offset += len;
    return seg;
  });

  return (
    <figure className="lc-chart-card">
      <div className="lc-chart-head">
        <h3 className="lc-chart-title">{title}</h3>
      </div>
      <div className="lc-donut-layout">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          style={{ margin: "0 auto", display: "block" }}
          role="img"
          aria-label={`${title}: total ${centerValue}`}
        >
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="var(--tk-border)"
            strokeWidth="22"
          />
          {segments.map((seg) => (
            <circle
              key={seg.label}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth="22"
              strokeDasharray={`${seg.len} ${circumference - seg.len}`}
              strokeDashoffset={-seg.offset}
              transform={`rotate(-90 ${cx} ${cy})`}
            />
          ))}
          <text x={cx} y={cy - 4} textAnchor="middle" fontSize="11" fill="var(--tk-muted)">
            {centerLabel}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--tk-text)">
            {centerValue}
          </text>
        </svg>

        <ul className="lc-donut-list">
          {segments.map((seg) => (
            <li key={seg.label} className="lc-donut-row">
              <span className="lc-legend-item">
                <span className="lc-swatch" style={{ background: seg.color }} />
                {seg.label}
              </span>
              <span>
                <strong>{formatMoney(seg.value, prefs)}</strong>{" "}
                <span className="tk-muted">({(seg.frac * 100).toFixed(1)}%)</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

export type BarGroup = {
  label: string;
  primary: number;
  secondary?: number;
};

export function GroupedBarChart({
  title,
  groups,
  primaryLabel,
  secondaryLabel,
  prefs,
  digits = 0,
}: {
  title: string;
  groups: BarGroup[];
  primaryLabel: string;
  secondaryLabel?: string;
  prefs: MoneyPrefs;
  digits?: number;
}) {
  if (!groups.length) return null;
  const maxVal = Math.max(
    1,
    ...groups.flatMap((g) => [Math.max(0, g.primary), Math.max(0, g.secondary ?? 0)]),
  );

  return (
    <figure className="lc-chart-card">
      <div className="lc-chart-head">
        <h3 className="lc-chart-title">{title}</h3>
      </div>
      <div style={{ display: "grid", gap: "12px" }}>
        {groups.map((g) => (
          <div key={g.label} style={{ display: "grid", gap: "4px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", fontSize: "13px", fontWeight: 700 }}>
              <span>{g.label}</span>
              <span>
                {formatMoney(g.primary, prefs, digits)}
                {secondaryLabel !== undefined && g.secondary !== undefined
                  ? ` / ${formatMoney(g.secondary, prefs, digits)}`
                  : ""}
              </span>
            </div>
            <div style={{ display: "grid", gap: "4px" }}>
              <div
                style={{
                  height: "10px",
                  width: `${Math.min(100, (Math.max(0, g.primary) / maxVal) * 100)}%`,
                  minWidth: g.primary > 0 ? "4px" : "0",
                  borderRadius: "999px",
                  background: "var(--tk-brand)",
                }}
                aria-label={`${g.label} ${primaryLabel}: ${formatMoney(g.primary, prefs, digits)}`}
              />
              {secondaryLabel !== undefined && g.secondary !== undefined && (
                <div
                  style={{
                    height: "8px",
                    width: `${Math.min(100, (Math.max(0, g.secondary) / maxVal) * 100)}%`,
                    minWidth: g.secondary > 0 ? "4px" : "0",
                    borderRadius: "999px",
                    background: "var(--tk-text)",
                    opacity: 0.72,
                  }}
                  aria-label={`${g.label} ${secondaryLabel}: ${formatMoney(g.secondary, prefs, digits)}`}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="lc-legend">
        <span className="lc-legend-item">
          <span className="lc-swatch" style={{ background: "var(--tk-brand)" }} />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="lc-legend-item">
            <span className="lc-swatch" style={{ background: "var(--tk-text)" }} />
            {secondaryLabel}
          </span>
        )}
      </div>
    </figure>
  );
}

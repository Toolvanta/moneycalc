"use client";

import { useId } from "react";

const PALETTE = [
  "var(--pb-chart-1)",
  "var(--pb-chart-2)",
  "var(--pb-chart-3)",
  "var(--pb-chart-4)",
  "var(--pb-chart-5)",
  "var(--pb-chart-6)",
];

function compact(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

export type DonutSlice = {
  label: string;
  value: number;
  color?: string;
};

export function DonutChart({
  slices,
  title,
  centerLabel,
  centerValue,
  formatValue,
  caption,
}: {
  slices: DonutSlice[];
  title: string;
  centerLabel: string;
  centerValue: string;
  formatValue: (v: number) => string;
  caption?: string;
}) {
  const titleId = useId();
  const positive = slices.filter((s) => s.value > 0);
  const total = positive.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return null;

  const r = 64;
  const c = 2 * Math.PI * r;
  const arcSlices = positive.reduce<{ label: string; value: number; color: string; startOffset: number }[]>(
    (acc, s, i) => {
      const prev = acc[i - 1];
      const startOffset = prev ? prev.startOffset + prev.value : 0;
      acc.push({
        label: s.label,
        value: s.value,
        color: s.color ?? PALETTE[i % PALETTE.length],
        startOffset,
      });
      return acc;
    },
    [],
  );

  return (
    <figure className="pb-chart-card">
      <p className="pb-chart-title">{title}</p>
      <svg className="pb-chart-svg" viewBox="0 0 220 180" role="img" aria-labelledby={titleId}>
        <title id={titleId}>{title}</title>
        <g transform="translate(110, 90)">
          <circle r={r} fill="none" stroke="var(--tk-border)" strokeWidth="24" />
          {arcSlices.map((s) => {
            const frac = s.value / total;
            const dash = frac * c;
            const gap = c - dash;
            const rot = (s.startOffset / total) * 360 - 90;
            return (
              <circle
                key={s.label}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="24"
                strokeDasharray={`${dash} ${gap}`}
                transform={`rotate(${rot})`}
              >
                <title>{`${s.label}: ${formatValue(s.value)} (${((s.value / total) * 100).toFixed(1)}%)`}</title>
              </circle>
            );
          })}
          <text textAnchor="middle" y="-4" fontSize="11" fill="var(--tk-muted)" fontWeight="700">
            {centerLabel}
          </text>
          <text textAnchor="middle" y="15" fontSize="15" fill="var(--tk-text)" fontWeight="800">
            {centerValue}
          </text>
        </g>
      </svg>
      <div className="pb-chart-legend">
        {positive.map((s, i) => (
          <span key={s.label} className="pb-legend-item">
            <span className="pb-legend-swatch" style={{ background: s.color ?? PALETTE[i % PALETTE.length] }} />
            <span>
              {s.label}: {formatValue(s.value)} ({((s.value / total) * 100).toFixed(0)}%)
            </span>
          </span>
        ))}
      </div>
      {caption && <figcaption className="tk-muted">{caption}</figcaption>}
    </figure>
  );
}

export type MonthlyBarPoint = {
  label: string;
  income: number;
  expense: number;
};

export function MonthlyBarChart({
  data,
  title,
  formatValue,
}: {
  data: MonthlyBarPoint[];
  title: string;
  formatValue: (v: number) => string;
}) {
  const titleId = useId();
  if (!data.length) return null;

  const w = 600;
  const h = 230;
  const padL = 56;
  const padR = 14;
  const padT = 14;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const step = plotW / data.length;
  const hasIncome = data.some((d) => d.income > 0);
  const singleBarW = Math.max(6, Math.min(30, step * (hasIncome ? 0.34 : 0.6)));
  const labelStride = Math.max(1, Math.ceil(data.length / 8));

  return (
    <figure className="pb-chart-card">
      <p className="pb-chart-title">{title}</p>
      <svg className="pb-chart-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-labelledby={titleId}>
        <title id={titleId}>{title}</title>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="var(--tk-border)" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--tk-muted)">
                {compact(maxVal * t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const cx = padL + i * step + step / 2;
          const expH = (d.expense / maxVal) * plotH;
          const incH = (d.income / maxVal) * plotH;
          const showLabel = i % labelStride === 0 || i === data.length - 1;
          return (
            <g key={d.label}>
              {hasIncome && (
                <rect
                  x={cx - singleBarW - 2}
                  y={padT + plotH - incH}
                  width={singleBarW}
                  height={Math.max(0, incH)}
                  rx="2"
                  fill="var(--tk-success)"
                >
                  <title>{`${d.label} Income: ${formatValue(d.income)}`}</title>
                </rect>
              )}
              <rect
                x={hasIncome ? cx + 2 : cx - singleBarW / 2}
                y={padT + plotH - expH}
                width={singleBarW}
                height={Math.max(0, expH)}
                rx="2"
                fill="var(--tk-brand)"
              >
                <title>{`${d.label} Expenses: ${formatValue(d.expense)}`}</title>
              </rect>
              {showLabel && (
                <text x={cx} y={h - 10} textAnchor="middle" fontSize="11" fill="var(--tk-muted)">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="pb-chart-legend">
        {hasIncome && (
          <span className="pb-legend-item">
            <span className="pb-legend-swatch" style={{ background: "var(--tk-success)" }} />
            <span>Income</span>
          </span>
        )}
        <span className="pb-legend-item">
          <span className="pb-legend-swatch" style={{ background: "var(--tk-brand)" }} />
          <span>Expenses</span>
        </span>
      </div>
    </figure>
  );
}

export type LineSeries = {
  label: string;
  color: string;
  dashed?: boolean;
  points: { xLabel: string; y: number }[];
};

export function MultiLineChart({
  series,
  title,
  formatValue,
  caption,
}: {
  series: LineSeries[];
  title: string;
  formatValue: (v: number) => string;
  caption?: string;
}) {
  const titleId = useId();
  const nonEmpty = series.filter((s) => s.points.length > 0);
  if (!nonEmpty.length) return null;

  const w = 620;
  const h = 230;
  const padL = 62;
  const padR = 16;
  const padT = 14;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const allY = nonEmpty.flatMap((s) => s.points.map((p) => p.y));
  const minY = Math.min(0, ...allY);
  const maxY = Math.max(1, ...allY);
  const spanY = Math.max(1, maxY - minY);
  const maxLen = Math.max(...nonEmpty.map((s) => s.points.length));

  const xPos = (i: number, len: number) => (len <= 1 ? padL + plotW / 2 : padL + (i / (len - 1)) * plotW);
  const yPos = (v: number) => padT + plotH * (1 - (v - minY) / spanY);

  const labelSource = nonEmpty.reduce((best, s) => (s.points.length > best.length ? s.points : best), nonEmpty[0].points);
  const xTicks =
    labelSource.length <= 5
      ? labelSource.map((p, i) => ({ i, label: p.xLabel }))
      : [0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const i = Math.round(frac * (labelSource.length - 1));
          return { i, label: labelSource[i].xLabel };
        });

  return (
    <figure className="pb-chart-card">
      <p className="pb-chart-title">{title}</p>
      <svg className="pb-chart-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-labelledby={titleId}>
        <title id={titleId}>{title}</title>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = minY + spanY * t;
          const y = yPos(val);
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="var(--tk-border)" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--tk-muted)">
                {compact(val)}
              </text>
            </g>
          );
        })}
        {minY < 0 && maxY > 0 && (
          <line
            x1={padL}
            x2={w - padR}
            y1={yPos(0)}
            y2={yPos(0)}
            stroke="var(--tk-muted)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}
        {nonEmpty.map((s) => {
          const len = Math.max(s.points.length, maxLen > 1 && s.points.length === 1 ? 1 : s.points.length);
          const pts = s.points.map((p, i) => `${xPos(i, len)},${yPos(p.y)}`).join(" ");
          return (
            <g key={s.label}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={s.dashed ? "6 4" : undefined}
                points={pts}
              />
              {s.points.length <= 24 &&
                s.points.map((p, i) => (
                  <circle key={`${s.label}-${i}`} cx={xPos(i, len)} cy={yPos(p.y)} r="3.5" fill={s.color}>
                    <title>{`${s.label} (${p.xLabel}): ${formatValue(p.y)}`}</title>
                  </circle>
                ))}
            </g>
          );
        })}
        {xTicks.map((t, idx) => (
          <text
            key={`${t.label}-${idx}`}
            x={xPos(t.i, labelSource.length)}
            y={h - 10}
            textAnchor="middle"
            fontSize="11"
            fill="var(--tk-muted)"
          >
            {t.label}
          </text>
        ))}
      </svg>
      <div className="pb-chart-legend">
        {nonEmpty.map((s) => (
          <span key={s.label} className="pb-legend-item">
            <span className="pb-legend-swatch" style={{ background: s.color }} />
            <span>{s.label}</span>
          </span>
        ))}
      </div>
      {caption && <figcaption className="tk-muted">{caption}</figcaption>}
    </figure>
  );
}

export function StackedAreaChart({
  labels,
  seriesNames,
  valuesByMonth,
  title,
  caption,
}: {
  labels: string[];
  seriesNames: string[];
  valuesByMonth: number[][];
  title: string;
  caption?: string;
}) {
  const titleId = useId();
  if (!valuesByMonth.length || !seriesNames.length) return null;

  const w = 640;
  const h = 230;
  const padL = 62;
  const padR = 16;
  const padT = 14;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const totals = valuesByMonth.map((row) => row.reduce((s, v) => s + v, 0));
  const maxY = Math.max(1, ...totals);
  const n = valuesByMonth.length;
  const xPos = (i: number) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
  const yPos = (v: number) => padT + plotH * (1 - v / maxY);

  // Build stacked cumulative polygons bottom-up
  const polygons = seriesNames.map((name, sIdx) => {
    const upper: string[] = [];
    const lower: string[] = [];
    for (let m = 0; m < n; m++) {
      let base = 0;
      for (let k = 0; k < sIdx; k++) base += valuesByMonth[m][k] ?? 0;
      const top = base + (valuesByMonth[m][sIdx] ?? 0);
      upper.push(`${xPos(m)},${yPos(top)}`);
      lower.unshift(`${xPos(m)},${yPos(base)}`);
    }
    return { name, color: PALETTE[sIdx % PALETTE.length], points: [...upper, ...lower].join(" ") };
  });

  const xTicks =
    n <= 5
      ? labels.map((l, i) => ({ i, label: l }))
      : [0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const i = Math.round(frac * (n - 1));
          return { i, label: labels[i] };
        });

  return (
    <figure className="pb-chart-card">
      <p className="pb-chart-title">{title}</p>
      <svg className="pb-chart-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-labelledby={titleId}>
        <title id={titleId}>{title}</title>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = maxY * t;
          const y = yPos(val);
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="var(--tk-border)" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--tk-muted)">
                {compact(val)}
              </text>
            </g>
          );
        })}
        {polygons.map((poly) => (
          <polygon key={poly.name} points={poly.points} fill={poly.color} fillOpacity="0.82" stroke="var(--tk-surface)" strokeWidth="1">
            <title>{poly.name}</title>
          </polygon>
        ))}
        {xTicks.map((t, idx) => (
          <text key={`${t.label}-${idx}`} x={xPos(t.i)} y={h - 10} textAnchor="middle" fontSize="11" fill="var(--tk-muted)">
            {t.label}
          </text>
        ))}
      </svg>
      <div className="pb-chart-legend">
        {polygons.map((p) => (
          <span key={p.name} className="pb-legend-item">
            <span className="pb-legend-swatch" style={{ background: p.color }} />
            <span>{p.name}</span>
          </span>
        ))}
      </div>
      {caption && <figcaption className="tk-muted">{caption}</figcaption>}
    </figure>
  );
}

"use client";

import { useState, type ReactNode } from "react";
import { DataTable, Field, Results, useNumber } from "#shared/ui";
import { fmt, type LinearUnit } from "../../lib/unitdesk/local";

/** Value + "from" unit -> main result in "to" unit and a table of every unit. Shared by the converter pages. */
export function UnitConverter({
  units,
  from: initialFrom,
  to: initialTo,
  extraFields,
  children,
}: {
  units: LinearUnit[];
  from: string;
  to: string;
  extraFields?: ReactNode;
  /** Gets the value in the base unit; renders under the results. */
  children?: (base: number) => ReactNode;
}) {
  const value = useNumber(1);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const f = units.find((u) => u.id === from) ?? units[0];
  const t = units.find((u) => u.id === to) ?? units[1];
  const base = value.value * f.factor;
  const ok = Number.isFinite(value.value) && value.value >= 0;

  const select = (v: string, set: (s: string) => void) => (
    <select value={v} onChange={(e) => set(e.target.value)}>
      {units.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name}
        </option>
      ))}
    </select>
  );

  return (
    <div>
      <div className="tk-fields">
        {extraFields}
        <Field label="Value">
          <input {...value.props} min={0} />
        </Field>
        <Field label="From">{select(f.id, setFrom)}</Field>
        <Field label="To">{select(t.id, setTo)}</Field>
      </div>
      <div className="tk-actions">
        <button
          className="tk-btn tk-btn-ghost tk-btn-sm"
          type="button"
          onClick={() => {
            setFrom(t.id);
            setTo(f.id);
          }}
        >
          Swap units
        </button>
      </div>
      {!ok && <p className="tk-error">Enter a value of 0 or more.</p>}
      {ok && (
        <>
          <Results items={[{ label: `${fmt(value.value)} ${f.name} =`, value: `${fmt(base / t.factor)} ${t.name}`, main: true }]} />
          <DataTable columns={["Unit", "Value"]} rows={units.map((u) => [u.name, fmt(base / u.factor)])} />
          {children?.(base)}
        </>
      )}
    </div>
  );
}

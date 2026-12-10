"use client";

import { useState } from "react";
import { formatNumber as f } from "#shared/core";
import {
  CopyButton,
  DataTable,
  Field,
  ShareLinkButton,
  Toggle,
  useLocalState,
} from "#shared/ui";
import {
  UNIT_DISPLAY,
  UNITS,
  effectivePackUnitPrice,
  parsePackExpression,
  type UnitGroup,
} from "../../lib/dukandesk/shop";

type PackRow = {
  id: number;
  name: string;
  price: string;
  packCount: string;
  sizePerPack: string;
  unit: string;
  bonusPercent: string;
};

type SavedComparison = {
  id: string;
  title: string;
  rows: PackRow[];
};

const DEFAULT_ROWS: PackRow[] = [
  { id: 1, name: "Standard Pack", price: "260", packCount: "1", sizePerPack: "500", unit: "g", bonusPercent: "0" },
  { id: 2, name: "Family Pack", price: "480", packCount: "1", sizePerPack: "1", unit: "kg", bonusPercent: "0" },
  { id: 3, name: "3-Pack Promo (+20% free)", price: "690", packCount: "3", sizePerPack: "500", unit: "g", bonusPercent: "20" },
];

const UNIT_GROUPS: { label: string; keys: string[] }[] = [
  { label: "Weight (incl. Seer / Maund)", keys: ["mg", "g", "kg", "oz", "lb", "seer", "maund", "maund (40kg)"] },
  { label: "Volume", keys: ["ml", "cl", "l", "fl oz", "gal"] },
  { label: "Length", keys: ["cm", "m", "ft", "yd"] },
  { label: "Area", keys: ["sq ft", "sq m"] },
  { label: "Count & Price Per Use", keys: ["piece", "dozen", "roll", "sheet", "wash", "tablet", "use"] },
];

let nextId = 20;

export function Tool() {
  const [rows, setRows] = useLocalState<PackRow[]>("shop-split:unit-rows:v2", DEFAULT_ROWS);
  const [savedLists, setSavedLists] = useLocalState<SavedComparison[]>("shop-split:unit-lists:v1", []);
  const [per100, setPer100] = useLocalState<boolean>("shop-split:unit-per100:v1", false);
  const [listTitle, setListTitle] = useState("");
  const [quickExpr, setQuickExpr] = useState("");
  const [quickPrice, setQuickPrice] = useState("");
  const [quickName, setQuickName] = useState("");
  const [quickError, setQuickError] = useState("");

  const update = (id: number, patch: Partial<PackRow>) =>
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const items = rows.map((r) => {
    const price = r.price.trim() === "" ? NaN : Number(r.price);
    const packCount = r.packCount.trim() === "" ? NaN : Number(r.packCount);
    const size = r.sizePerPack.trim() === "" ? NaN : Number(r.sizePerPack);
    const bonus = r.bonusPercent.trim() === "" ? 0 : Number(r.bonusPercent);
    const calc =
      Number.isFinite(price) &&
      Number.isFinite(packCount) &&
      Number.isFinite(size) &&
      Number.isFinite(bonus)
        ? effectivePackUnitPrice({
            price,
            packCount,
            sizePerPack: size,
            unit: r.unit,
            bonusPercent: bonus,
          })
        : null;

    return { ...r, priceNum: price, packNum: packCount, sizeNum: size, bonusNum: bonus, calc };
  });

  const filled = items.filter((i) => i.calc !== null);
  const groups = new Set(filled.map((i) => i.calc?.group).filter((g): g is UnitGroup => Boolean(g)));
  const mixed = groups.size > 1;
  const activeGroup: UnitGroup | undefined = !mixed ? filled[0]?.calc?.group : undefined;
  const sortedFilled = [...filled].sort((a, b) => (a.calc?.perBaseUnit ?? 0) - (b.calc?.perBaseUnit ?? 0));
  const best = !mixed ? sortedFilled[0] : undefined;

  const displaySpec = activeGroup ? UNIT_DISPLAY[activeGroup] : undefined;
  const useAlt = Boolean(per100 && displaySpec?.altLabel && displaySpec.altFactor);
  const displayFactor = useAlt && displaySpec?.altFactor ? displaySpec.altFactor : displaySpec?.normalFactor ?? 1;
  const displayLabel = useAlt && displaySpec?.altLabel ? displaySpec.altLabel : displaySpec?.normalLabel ?? "per unit";

  const addQuickItem = () => {
    const parsed = parsePackExpression(quickExpr);
    const p = quickPrice.trim() === "" ? NaN : Number(quickPrice);
    if (!parsed || !Number.isFinite(p) || p < 0) {
      setQuickError("Enter a price and a pack size like \"3 x 500 g + 20%\" or \"2x1.5 l\".");
      return;
    }
    setQuickError("");
    setRows((prev) => [
      ...prev,
      {
        id: nextId++,
        name: quickName.trim() || `Pack ${prev.length + 1}`,
        price: quickPrice.trim(),
        packCount: String(parsed.packCount),
        sizePerPack: String(parsed.sizePerPack),
        unit: parsed.unit ?? prev.at(-1)?.unit ?? "g",
        bonusPercent: String(parsed.bonusPercent),
      },
    ]);
    setQuickExpr("");
    setQuickPrice("");
    setQuickName("");
  };

  const sortByValue = () => {
    if (mixed) return;
    setRows((prev) => {
      const rank = new Map(sortedFilled.map((it, idx) => [it.id, idx]));
      return [...prev].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
    });
  };

  const applyModePreset = (preset: "grocery" | "uses") => {
    if (preset === "uses") {
      setRows([
        { id: nextId++, name: "Detergent Small (25 washes)", price: "650", packCount: "1", sizePerPack: "25", unit: "wash", bonusPercent: "0" },
        { id: nextId++, name: "Detergent Jumbo (60 washes)", price: "1380", packCount: "1", sizePerPack: "60", unit: "wash", bonusPercent: "0" },
      ]);
      return;
    }
    setRows(DEFAULT_ROWS);
  };

  const summaryText =
    best && best.calc
      ? `Best value: ${best.name || "Best item"} at ${f(best.calc.perBaseUnit * displayFactor, 4)} ${displayLabel}`
      : "";

  return (
    <div className="ss-stack">
      <div className="ss-panel">
        <div className="ss-panel-head">
          <h2 className="ss-panel-title">Quick Entry &amp; Mode</h2>
          <div className="tk-actions">
            <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => applyModePreset("grocery")}>
              Weight / multipack example
            </button>
            <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => applyModePreset("uses")}>
              Price per use / wash mode
            </button>
          </div>
        </div>
        <div className="ss-row-inline">
          <Field label="Item name (optional)">
            <input
              placeholder="e.g. Cooking oil"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
            />
          </Field>
          <Field label="Price">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="e.g. 690"
              value={quickPrice}
              onChange={(e) => setQuickPrice(e.target.value)}
            />
          </Field>
          <Field label="Pack expression" hint='e.g. "3 x 500 g + 20%" or "40 washes"'>
            <input
              placeholder="3 x 500 g + 20%"
              value={quickExpr}
              onChange={(e) => setQuickExpr(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addQuickItem()}
            />
          </Field>
          <button type="button" className="tk-btn tk-btn-sm" onClick={addQuickItem}>
            + Quick add
          </button>
        </div>
        {quickError && (
          <p className="tk-error" role="alert">
            {quickError}
          </p>
        )}
      </div>

      {rows.map((row, i) => {
        const item = items[i];
        const isBest = Boolean(best && item?.id === best.id);
        return (
          <fieldset className={`ss-fieldset${isBest ? " is-highlight" : ""}`} key={row.id}>
            <legend>
              Item {i + 1} {isBest ? "— Best Value" : ""}
            </legend>
            <div className="ss-row-inline">
              <Field label="Name">
                <input
                  value={row.name}
                  onChange={(e) => update(row.id, { name: e.target.value })}
                />
              </Field>
              <Field label="Price">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={row.price}
                  onChange={(e) => update(row.id, { price: e.target.value })}
                />
              </Field>
              <Field label="Packs (count ×)">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={row.packCount}
                  onChange={(e) => update(row.id, { packCount: e.target.value })}
                />
              </Field>
              <Field label="Size per pack">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={row.sizePerPack}
                  onChange={(e) => update(row.id, { sizePerPack: e.target.value })}
                />
              </Field>
              <Field label="Unit">
                <select value={row.unit} onChange={(e) => update(row.id, { unit: e.target.value })}>
                  {UNIT_GROUPS.map((grp) => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.keys.map((u) => (
                        <option key={u} value={u}>
                          {UNITS[u]?.label ?? u}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
              <Field label="Free extra" unit="%">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={row.bonusPercent}
                  onChange={(e) => update(row.id, { bonusPercent: e.target.value })}
                />
              </Field>
              {rows.length > 2 && (
                <button
                  className="tk-btn tk-btn-ghost tk-btn-sm"
                  type="button"
                  onClick={() => setRows((p) => p.filter((x) => x.id !== row.id))}
                  aria-label={`Remove item ${i + 1}`}
                >
                  Remove
                </button>
              )}
            </div>
          </fieldset>
        );
      })}

      <div className="ss-row-inline">
        <div className="tk-actions">
          <button
            className="tk-btn tk-btn-ghost tk-btn-sm"
            type="button"
            onClick={() =>
              setRows((p) => [
                ...p,
                {
                  id: nextId++,
                  name: `Pack ${p.length + 1}`,
                  price: "",
                  packCount: "1",
                  sizePerPack: "",
                  unit: p.at(-1)?.unit ?? "g",
                  bonusPercent: "0",
                },
              ])
            }
          >
            + Add item
          </button>
          <button
            className="tk-btn tk-btn-ghost tk-btn-sm"
            type="button"
            disabled={mixed || filled.length < 2}
            onClick={sortByValue}
          >
            Sort by best value
          </button>
          {summaryText && <CopyButton text={summaryText} label="Copy best deal" />}
          <ShareLinkButton />
        </div>
        <Toggle
          label="Show per 100 g / per 100 ml"
          hint="Useful for small spice, coffee, or skincare packs"
          checked={per100}
          onChange={setPer100}
        />
      </div>

      {filled.length < items.length && (
        <p className="tk-error" role="alert">
          Each item needs a price of 0 or more, pack count above 0, size above 0, and bonus % of 0 or more.
        </p>
      )}

      {mixed && (
        <p className="tk-error" role="alert">
          Compare items of the same measurement type: weight with weight, volume with volume, length with length, area with area, or matching counts/uses.
        </p>
      )}

      {best && best.calc && (
        <div className="ss-success" role="status" aria-live="polite">
          <strong>{best.name || "This item"}</strong> is the best value at{" "}
          {best.priceNum === 0 ? "0 (Free!)" : `${f(best.calc.perBaseUnit * displayFactor, 4)} ${displayLabel}`}.
        </div>
      )}

      <DataTable
        caption="Unit price comparison"
        columns={["Item", "Price", "Effective size", `Unit price (${displayLabel})`, "vs best"]}
        rows={filled.map((item) => {
          const calc = item.calc;
          if (!calc) return [item.name, "—", "—", "—", "—"];
          const unitVal = calc.perBaseUnit * displayFactor;
          const packStr =
            item.packNum > 1 ? `${f(item.packNum, 0)} × ${f(item.sizeNum)} ${item.unit}` : `${f(item.sizeNum)} ${item.unit}`;
          const bonusStr = item.bonusNum > 0 ? ` (+${f(item.bonusNum)}% free)` : "";

          let vsBest = "—";
          if (best?.calc) {
            if (item.id === best.id || Math.abs(calc.perBaseUnit - best.calc.perBaseUnit) < 1e-9) {
              vsBest = "Best";
            } else if (best.calc.perBaseUnit === 0) {
              vsBest = "Higher (best is free)";
            } else {
              vsBest = `+${f((calc.perBaseUnit / best.calc.perBaseUnit - 1) * 100)}%`;
            }
          }

          return [
            item.name || "Unnamed",
            item.priceNum === 0 ? "0 (Free)" : f(item.priceNum),
            `${packStr}${bonusStr}`,
            `${f(unitVal, 4)} ${displayLabel}`,
            vsBest,
          ];
        })}
        csvName="unit-price-comparison.csv"
      />

      {/* Save / Load Comparison Lists */}
      <section className="ss-panel" aria-label="Saved comparison lists">
        <h2 className="ss-panel-title">Save Comparison List</h2>
        <div className="ss-row-inline" style={{ marginTop: 10 }}>
          <Field label="List name">
            <input
              placeholder="e.g. Monthly Grocery Oil"
              value={listTitle}
              onChange={(e) => setListTitle(e.target.value)}
            />
          </Field>
          <button
            type="button"
            className="tk-btn tk-btn-sm"
            onClick={() => {
              const title = listTitle.trim() || `Comparison ${savedLists.length + 1}`;
              setSavedLists((prev) => [{ id: `cmp-${Date.now()}`, title, rows }, ...prev].slice(0, 15));
              setListTitle("");
            }}
          >
            Save current list
          </button>
        </div>
        {savedLists.length > 0 && (
          <ul className="tk-list">
            {savedLists.map((lst) => (
              <li key={lst.id}>
                <span className="tk-name">
                  {lst.title} ({lst.rows.length} items)
                </span>
                <button
                  type="button"
                  className="tk-btn tk-btn-ghost tk-btn-sm"
                  onClick={() => setRows(lst.rows)}
                >
                  Load
                </button>
                <button
                  type="button"
                  className="tk-btn tk-btn-ghost tk-btn-sm"
                  onClick={() => setSavedLists((prev) => prev.filter((x) => x.id !== lst.id))}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

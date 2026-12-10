"use client";

import { lazy, Suspense, useState } from "react";
import { formatNumber, loadOnce, valid } from "#shared/core";
import {
  CopyButton,
  DataTable,
  Field,
  Results,
  Toggle,
  useLocalState,
} from "#shared/ui";
import {
  detailedTripCost,
  type TripCustomItem,
  type TripLeg,
} from "../../lib/life-cost/life";
import { defaultsForCurrency, formatMoney, type CurrencyCode } from "../../lib/life-cost/money";
import { CurrencyToolbar, useMoneyPrefs } from "../_components/life-cost/CurrencyToolbar";

const loadCharts = loadOnce(() => import("../_components/life-cost/Charts"));
const loadPresets = loadOnce(() => import("../../lib/life-cost/presets"));

const LazyDonutChart = lazy(() => loadCharts().then((m) => ({ default: m.DonutChart })));

const STORAGE_KEY = "trip-cost.v2";

type TripState = {
  travellers: number;
  days: number;
  nights: number;
  legs: TripLeg[];
  roomRate: number;
  rooms: number;
  roomActual: number;
  roomInForeign: boolean;
  foodPerPersonDay: number;
  foodActual: number;
  foodInForeign: boolean;
  activities: number;
  activitiesActual: number;
  activitiesInForeign: boolean;
  customItems: TripCustomItem[];
  foreignEnabled: boolean;
  foreignCurrency: string;
  fxRate: number;
  actualMode: boolean;
};

function defaultTripState(code: CurrencyCode): TripState {
  const d = defaultsForCurrency(code).trip;
  const days = 4;
  const nights = 3;
  const travellers = 2;
  return {
    travellers,
    days,
    nights,
    legs: [
      {
        id: "leg-1",
        label: "Road Drive",
        kind: "drive",
        distanceKm: 800,
        efficiency: 14,
        fuelPrice: d.fuelPrice,
        tolls: d.tolls,
        ticketsPerPerson: 0,
        inForeignCurrency: false,
      },
    ],
    roomRate: d.roomRate,
    rooms: 1,
    roomActual: d.roomRate * 1 * nights,
    roomInForeign: false,
    foodPerPersonDay: d.foodPerPersonDay,
    foodActual: d.foodPerPersonDay * travellers * days,
    foodInForeign: false,
    activities: d.activities,
    activitiesActual: d.activities,
    activitiesInForeign: false,
    customItems: [
      {
        id: "ci-1",
        name: "Souvenirs & misc",
        planned: d.other,
        actual: d.other,
        split: "shared",
        inForeignCurrency: false,
      },
    ],
    foreignEnabled: false,
    foreignCurrency: "USD",
    fxRate: code === "PKR" ? 280 : 1,
    actualMode: false,
  };
}

export function Tool() {
  const { prefs, setCurrency, setGrouping } = useMoneyPrefs();
  const [trip, setTrip] = useLocalState<TripState>(STORAGE_KEY, defaultTripState(prefs.currency));
  const [presetHint, setPresetHint] = useState<string>("");

  const applyPreset = async (presetId: string) => {
    const mod = await loadPresets();
    const found = mod.tripPresets(prefs.currency).find((p) => p.id === presetId);
    if (!found) return;
    const inp = found.inputs;
    setPresetHint(found.description);
    setTrip({
      travellers: inp.travellers,
      days: inp.days,
      nights: inp.nights,
      legs: inp.legs.map((l) => ({ ...l })),
      roomRate: inp.roomRate,
      rooms: inp.rooms,
      roomActual: inp.roomRate * inp.rooms * inp.nights,
      roomInForeign: Boolean(inp.roomInForeign),
      foodPerPersonDay: inp.foodPerPersonDay,
      foodActual: inp.foodPerPersonDay * inp.travellers * inp.days,
      foodInForeign: Boolean(inp.foodInForeign),
      activities: inp.activities,
      activitiesActual: inp.activities,
      activitiesInForeign: Boolean(inp.activitiesInForeign),
      customItems: inp.customItems.map((c) => ({ ...c })),
      foreignEnabled: inp.fxRate !== 1 || found.id === "umrah",
      foreignCurrency: found.foreignCurrency,
      fxRate: inp.fxRate,
      actualMode: false,
    });
  };

  const resetToCurrency = (code: CurrencyCode) => {
    setPresetHint("");
    setTrip(defaultTripState(code));
  };

  const updateLeg = (id: string, patch: Partial<TripLeg>) => {
    setTrip((prev) => ({
      ...prev,
      legs: prev.legs.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const addLeg = (kind: "drive" | "transit") => {
    const d = defaultsForCurrency(prefs.currency).trip;
    setTrip((prev) => ({
      ...prev,
      legs: [
        ...prev.legs,
        {
          id: `leg-${Date.now()}`,
          label: kind === "drive" ? "Driving leg" : "Flight / Train",
          kind,
          distanceKm: kind === "drive" ? 300 : 0,
          efficiency: 14,
          fuelPrice: d.fuelPrice,
          tolls: 0,
          ticketsPerPerson: kind === "transit" ? d.roomRate : 0,
          inForeignCurrency: false,
        },
      ],
    }));
  };

  const removeLeg = (id: string) => {
    setTrip((prev) => ({
      ...prev,
      legs: prev.legs.filter((l) => l.id !== id),
    }));
  };

  const addCustomItem = () => {
    setTrip((prev) => ({
      ...prev,
      customItems: [
        ...prev.customItems,
        {
          id: `ci-${Date.now()}`,
          name: "Custom expense",
          planned: 0,
          actual: 0,
          split: "shared",
          inForeignCurrency: false,
        },
      ],
    }));
  };

  const updateCustomItem = (id: string, patch: Partial<TripCustomItem>) => {
    setTrip((prev) => ({
      ...prev,
      customItems: prev.customItems.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const removeCustomItem = (id: string) => {
    setTrip((prev) => ({
      ...prev,
      customItems: prev.customItems.filter((c) => c.id !== id),
    }));
  };

  const baseNums = [
    trip.travellers, trip.days, trip.nights, trip.roomRate, trip.rooms,
    trip.foodPerPersonDay, trip.activities, trip.fxRate,
  ];
  const legsValid = trip.legs.every(
    (l) =>
      valid(l.distanceKm, l.efficiency, l.fuelPrice, l.tolls, l.ticketsPerPerson) &&
      l.distanceKm >= 0 &&
      l.fuelPrice >= 0 &&
      l.tolls >= 0 &&
      l.ticketsPerPerson >= 0 &&
      (l.kind !== "drive" || l.distanceKm === 0 || l.efficiency > 0),
  );
  const customValid = trip.customItems.every(
    (c) => valid(c.planned, c.actual) && c.planned >= 0 && c.actual >= 0,
  );
  const ok =
    valid(...baseNums) &&
    trip.travellers >= 1 &&
    trip.days >= 1 &&
    trip.nights >= 0 &&
    trip.roomRate >= 0 &&
    trip.rooms >= 0 &&
    trip.foodPerPersonDay >= 0 &&
    trip.activities >= 0 &&
    (!trip.foreignEnabled || trip.fxRate > 0) &&
    legsValid &&
    customValid;

  const res = ok
    ? detailedTripCost({
        travellers: trip.travellers,
        days: trip.days,
        nights: trip.nights,
        legs: trip.legs,
        roomRate: trip.roomRate,
        rooms: trip.rooms,
        roomActual: trip.actualMode ? trip.roomActual : undefined,
        roomInForeign: trip.foreignEnabled && trip.roomInForeign,
        foodPerPersonDay: trip.foodPerPersonDay,
        foodActual: trip.actualMode ? trip.foodActual : undefined,
        foodInForeign: trip.foreignEnabled && trip.foodInForeign,
        activities: trip.activities,
        activitiesActual: trip.actualMode ? trip.activitiesActual : undefined,
        activitiesInForeign: trip.foreignEnabled && trip.activitiesInForeign,
        customItems: trip.customItems.map((c) => ({
          ...c,
          actual: trip.actualMode ? c.actual : c.planned,
          inForeignCurrency: trip.foreignEnabled && c.inForeignCurrency,
        })),
        fxRate: trip.foreignEnabled ? trip.fxRate : 1,
      })
    : null;

  const summaryText = res
    ? [
        `Trip Budget (${trip.travellers} travellers, ${trip.days} days / ${trip.nights} nights)`,
        `Total planned: ${formatMoney(res.totalPlannedHome, prefs)}`,
        ...(trip.actualMode ? [`Total actual: ${formatMoney(res.totalActualHome, prefs)}`] : []),
        `Per person: ${formatMoney(res.costPerPersonHome, prefs)}`,
        `Shared costs: ${formatMoney(res.sharedPlannedHome, prefs)} (${formatMoney(res.sharedPlannedHome / Math.max(1, trip.travellers), prefs)} each)`,
        ...res.lines.map((l) => `- ${l.name}: ${formatMoney(l.plannedHome, prefs)}`),
      ].join("\n")
    : "";

  return (
    <div>
      <CurrencyToolbar
        prefs={prefs}
        onCurrencyChange={(code) => {
          setCurrency(code);
          resetToCurrency(code);
        }}
        onGroupingChange={setGrouping}
        onResetDefaults={() => resetToCurrency(prefs.currency)}
        extraActions={res ? <CopyButton text={summaryText} label="Copy summary" /> : undefined}
      />

      <div className="lc-presets">
        <span className="lc-presets-label">Trip presets:</span>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void applyPreset("northern-road")}>
          Northern Areas Road Trip
        </button>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void applyPreset("umrah")}>
          Umrah Trip
        </button>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void applyPreset("city-break")}>
          City Break
        </button>
      </div>
      {presetHint && (
        <p className="tk-muted" style={{ marginTop: "-8px" }}>
          Preset loaded: {presetHint}{" "}
        </p>
      )}

      <div className="tk-fields">
        <Field label="Travellers">
          <input
            type="number"
            min={1}
            step={1}
            value={trip.travellers}
            onChange={(e) => setTrip((p) => ({ ...p, travellers: Math.max(1, Number(e.target.value) || 1) }))}
          />
        </Field>
        <Field label="Days">
          <input
            type="number"
            min={1}
            step={1}
            value={trip.days}
            onChange={(e) => setTrip((p) => ({ ...p, days: Math.max(1, Number(e.target.value) || 1) }))}
          />
        </Field>
        <Field label="Nights">
          <input
            type="number"
            min={0}
            step={1}
            value={trip.nights}
            onChange={(e) => setTrip((p) => ({ ...p, nights: Math.max(0, Number(e.target.value) || 0) }))}
          />
        </Field>
      </div>

      {trip.nights > trip.days && (
        <p className="lc-warn" role="status">
          Nights ({trip.nights}) exceed days ({trip.days}) — double-check your hotel night count.
        </p>
      )}

      <div className="lc-two-col">
        <div className="lc-card" style={{ marginTop: 0 }}>
          <Toggle
            label="Foreign trip currency conversion"
            checked={trip.foreignEnabled}
            onChange={(checked) => setTrip((p) => ({ ...p, foreignEnabled: checked }))}
            hint="Enter foreign items (hotel, tickets, food) and convert automatically"
          />
          {trip.foreignEnabled && (
            <div className="tk-fields" style={{ marginBottom: 0 }}>
              <Field label="Foreign currency code">
                <input
                  type="text"
                  maxLength={6}
                  value={trip.foreignCurrency}
                  onChange={(e) => setTrip((p) => ({ ...p, foreignCurrency: e.target.value.toUpperCase() }))}
                />
              </Field>
              <Field
                label={`1 ${trip.foreignCurrency || "FX"} =`}
                unit={prefs.currency}
              >
                <input
                  type="number"
                  min={0.0001}
                  step="any"
                  value={trip.fxRate}
                  onChange={(e) => setTrip((p) => ({ ...p, fxRate: Number(e.target.value) || 0 }))}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="lc-card" style={{ marginTop: 0 }}>
          <Toggle
            label="Budget vs Actual tracking mode"
            checked={trip.actualMode}
            onChange={(checked) => setTrip((p) => ({ ...p, actualMode: checked }))}
            hint="Track real spending alongside planned costs (saved in this browser)"
          />
        </div>
      </div>

      <h3 className="lc-section-title">1. Transport Legs (Drive + Flight / Train)</h3>
      <div className="tk-table-wrap">
        <table className="tk-table">
          <thead>
            <tr>
              <th scope="col">Leg</th>
              <th scope="col">Type</th>
              <th scope="col">Distance (km) / Ticket per person</th>
              <th scope="col">Economy (km/L)</th>
              <th scope="col">Fuel price / Tolls</th>
              {trip.foreignEnabled && <th scope="col">In {trip.foreignCurrency}?</th>}
              <th scope="col">Remove</th>
            </tr>
          </thead>
          <tbody>
            {trip.legs.map((leg) => (
              <tr key={leg.id}>
                <td>
                  <input
                    className="lc-cell-input"
                    aria-label="Leg label"
                    value={leg.label}
                    onChange={(e) => updateLeg(leg.id, { label: e.target.value })}
                  />
                </td>
                <td>
                  <select
                    className="lc-cell-select"
                    aria-label="Leg type"
                    value={leg.kind}
                    onChange={(e) => updateLeg(leg.id, { kind: e.target.value as "drive" | "transit" })}
                  >
                    <option value="drive">Drive</option>
                    <option value="transit">Flight / Bus / Train</option>
                  </select>
                </td>
                <td>
                  {leg.kind === "drive" ? (
                    <input
                      className="lc-cell-input"
                      type="number"
                      min={0}
                      step="any"
                      aria-label={`${leg.label} distance km`}
                      value={leg.distanceKm}
                      onChange={(e) => updateLeg(leg.id, { distanceKm: Number(e.target.value) || 0 })}
                    />
                  ) : (
                    <input
                      className="lc-cell-input"
                      type="number"
                      min={0}
                      step="any"
                      aria-label={`${leg.label} ticket per person`}
                      value={leg.ticketsPerPerson}
                      onChange={(e) => updateLeg(leg.id, { ticketsPerPerson: Number(e.target.value) || 0 })}
                    />
                  )}
                </td>
                <td>
                  {leg.kind === "drive" ? (
                    <input
                      className="lc-cell-input"
                      type="number"
                      min={0}
                      step="any"
                      aria-label={`${leg.label} fuel economy`}
                      value={leg.efficiency}
                      onChange={(e) => updateLeg(leg.id, { efficiency: Number(e.target.value) || 0 })}
                    />
                  ) : (
                    <span className="tk-muted">—</span>
                  )}
                </td>
                <td>
                  {leg.kind === "drive" ? (
                    <div style={{ display: "flex", gap: "6px" }}>
                      <input
                        className="lc-cell-input"
                        type="number"
                        min={0}
                        step="any"
                        aria-label={`${leg.label} fuel price`}
                        value={leg.fuelPrice}
                        onChange={(e) => updateLeg(leg.id, { fuelPrice: Number(e.target.value) || 0 })}
                      />
                      <input
                        className="lc-cell-input"
                        type="number"
                        min={0}
                        step="any"
                        aria-label={`${leg.label} tolls`}
                        value={leg.tolls}
                        onChange={(e) => updateLeg(leg.id, { tolls: Number(e.target.value) || 0 })}
                      />
                    </div>
                  ) : (
                    <span className="tk-muted">Per person</span>
                  )}
                </td>
                {trip.foreignEnabled && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${leg.label} in ${trip.foreignCurrency}`}
                      checked={Boolean(leg.inForeignCurrency)}
                      onChange={(e) => updateLeg(leg.id, { inForeignCurrency: e.target.checked })}
                    />
                  </td>
                )}
                <td>
                  <button
                    type="button"
                    className="tk-btn tk-btn-ghost tk-btn-sm"
                    aria-label={`Remove ${leg.label}`}
                    onClick={() => removeLeg(leg.id)}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tk-actions" style={{ marginTop: "10px" }}>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => addLeg("drive")}>
          + Add driving leg
        </button>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => addLeg("transit")}>
          + Add flight / train / bus leg
        </button>
      </div>

      <h3 className="lc-section-title">2. Stay, Food &amp; Activities</h3>
      <div className="tk-fields">
        <Field label={`Room rate (${trip.foreignEnabled && trip.roomInForeign ? trip.foreignCurrency : prefs.currency})`} unit="/ night">
          <input
            type="number"
            min={0}
            step="any"
            value={trip.roomRate}
            onChange={(e) => setTrip((p) => ({ ...p, roomRate: Number(e.target.value) || 0 }))}
          />
        </Field>
        <Field label="Rooms">
          <input
            type="number"
            min={0}
            step={1}
            value={trip.rooms}
            onChange={(e) => setTrip((p) => ({ ...p, rooms: Math.max(0, Number(e.target.value) || 0) }))}
          />
        </Field>
        {trip.actualMode && (
          <Field label="Actual hotel spent">
            <input
              type="number"
              min={0}
              step="any"
              value={trip.roomActual}
              onChange={(e) => setTrip((p) => ({ ...p, roomActual: Number(e.target.value) || 0 }))}
            />
          </Field>
        )}
        <Field label={`Food per person (${trip.foreignEnabled && trip.foodInForeign ? trip.foreignCurrency : prefs.currency})`} unit="/ day">
          <input
            type="number"
            min={0}
            step="any"
            value={trip.foodPerPersonDay}
            onChange={(e) => setTrip((p) => ({ ...p, foodPerPersonDay: Number(e.target.value) || 0 }))}
          />
        </Field>
        {trip.actualMode && (
          <Field label="Actual food spent">
            <input
              type="number"
              min={0}
              step="any"
              value={trip.foodActual}
              onChange={(e) => setTrip((p) => ({ ...p, foodActual: Number(e.target.value) || 0 }))}
            />
          </Field>
        )}
        <Field label={`Activities (${trip.foreignEnabled && trip.activitiesInForeign ? trip.foreignCurrency : prefs.currency})`} unit="total">
          <input
            type="number"
            min={0}
            step="any"
            value={trip.activities}
            onChange={(e) => setTrip((p) => ({ ...p, activities: Number(e.target.value) || 0 }))}
          />
        </Field>
        {trip.actualMode && (
          <Field label="Actual activities spent">
            <input
              type="number"
              min={0}
              step="any"
              value={trip.activitiesActual}
              onChange={(e) => setTrip((p) => ({ ...p, activitiesActual: Number(e.target.value) || 0 }))}
            />
          </Field>
        )}
      </div>

      {trip.foreignEnabled && (
        <div className="lc-presets">
          <span className="lc-presets-label">Entered in {trip.foreignCurrency}:</span>
          <label className="lc-select-inline">
            <input
              type="checkbox"
              checked={trip.roomInForeign}
              onChange={(e) => setTrip((p) => ({ ...p, roomInForeign: e.target.checked }))}
            />
            <span>Hotel</span>
          </label>
          <label className="lc-select-inline">
            <input
              type="checkbox"
              checked={trip.foodInForeign}
              onChange={(e) => setTrip((p) => ({ ...p, foodInForeign: e.target.checked }))}
            />
            <span>Food</span>
          </label>
          <label className="lc-select-inline">
            <input
              type="checkbox"
              checked={trip.activitiesInForeign}
              onChange={(e) => setTrip((p) => ({ ...p, activitiesInForeign: e.target.checked }))}
            />
            <span>Activities</span>
          </label>
        </div>
      )}

      <h3 className="lc-section-title">3. Custom Line Items &amp; Split Mode</h3>
      <div className="tk-table-wrap">
        <table className="tk-table">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Split</th>
              <th scope="col">Planned</th>
              {trip.actualMode && <th scope="col">Actual</th>}
              {trip.foreignEnabled && <th scope="col">In {trip.foreignCurrency}?</th>}
              <th scope="col">Remove</th>
            </tr>
          </thead>
          <tbody>
            {trip.customItems.map((item) => (
              <tr key={item.id}>
                <td>
                  <input
                    className="lc-cell-input"
                    aria-label="Custom item name"
                    value={item.name}
                    onChange={(e) => updateCustomItem(item.id, { name: e.target.value })}
                  />
                </td>
                <td>
                  <select
                    className="lc-cell-select"
                    aria-label={`${item.name} split`}
                    value={item.split}
                    onChange={(e) => updateCustomItem(item.id, { split: e.target.value as "shared" | "perPerson" })}
                  >
                    <option value="shared">Shared (group total)</option>
                    <option value="perPerson">Per person</option>
                  </select>
                </td>
                <td>
                  <input
                    className="lc-cell-input"
                    type="number"
                    min={0}
                    step="any"
                    aria-label={`${item.name} planned`}
                    value={item.planned}
                    onChange={(e) => updateCustomItem(item.id, { planned: Number(e.target.value) || 0 })}
                  />
                </td>
                {trip.actualMode && (
                  <td>
                    <input
                      className="lc-cell-input"
                      type="number"
                      min={0}
                      step="any"
                      aria-label={`${item.name} actual`}
                      value={item.actual}
                      onChange={(e) => updateCustomItem(item.id, { actual: Number(e.target.value) || 0 })}
                    />
                  </td>
                )}
                {trip.foreignEnabled && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${item.name} in ${trip.foreignCurrency}`}
                      checked={Boolean(item.inForeignCurrency)}
                      onChange={(e) => updateCustomItem(item.id, { inForeignCurrency: e.target.checked })}
                    />
                  </td>
                )}
                <td>
                  <button
                    type="button"
                    className="tk-btn tk-btn-ghost tk-btn-sm"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeCustomItem(item.id)}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tk-actions" style={{ marginTop: "10px" }}>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={addCustomItem}>
          + Add custom item
        </button>
      </div>

      {!ok && (
        <p className="tk-error" role="alert">
          Enter at least 1 traveller and 1 day, fuel economy above 0 for driving legs with distance &gt; 0, positive FX rate, and non-negative amounts.
        </p>
      )}

      {res && (
        <>
          <Results
            items={[
              {
                label: "Total trip budget",
                value: formatMoney(res.totalPlannedHome, prefs),
                main: true,
                hint: trip.foreignEnabled
                  ? `${trip.foreignCurrency} ${formatNumber(res.totalPlannedForeign, 2)}`
                  : undefined,
              },
              { label: "Cost per person", value: formatMoney(res.costPerPersonHome, prefs) },
              { label: "Cost per day", value: formatMoney(res.costPerDayHome, prefs) },
              {
                label: "Shared group pool",
                value: formatMoney(res.sharedPlannedHome, prefs),
                hint: `${formatMoney(res.sharedPlannedHome / Math.max(1, trip.travellers), prefs)} per person`,
              },
              {
                label: "Per-person direct items",
                value: formatMoney(res.perPersonDirectHome, prefs),
                hint: `${formatMoney(res.perPersonDirectHome / Math.max(1, trip.travellers), prefs)} each`,
              },
              ...(trip.actualMode
                ? [
                    {
                      label: "Actual spent",
                      value: formatMoney(res.totalActualHome, prefs),
                      hint:
                        res.varianceHome >= 0
                          ? `Under budget by ${formatMoney(res.varianceHome, prefs)}`
                          : `Over budget by ${formatMoney(Math.abs(res.varianceHome), prefs)}`,
                    },
                  ]
                : []),
            ]}
          />

          <p className="lc-cross-link">
            Splitting shared hotel, fuel &amp; food bills with friends?{" "}
            <a href="/trip-bill-splitter/">Settle up balances in the Trip bill splitter →</a>
          </p>

          <Suspense fallback={<p className="tk-muted">Loading breakdown chart…</p>}>
            <LazyDonutChart
              title="Trip Budget Breakdown"
              slices={res.lines.map((l) => ({ label: l.name, value: l.plannedHome }))}
              centerLabel="Per Person"
              centerValue={formatMoney(res.costPerPersonHome, prefs)}
              prefs={prefs}
            />
          </Suspense>

          <DataTable
            columns={[
              "Item",
              "Split",
              `Planned (${prefs.currency})`,
              ...(trip.actualMode ? [`Actual (${prefs.currency})`, "Variance"] : []),
              ...(trip.foreignEnabled ? [`Planned (${trip.foreignCurrency})`] : []),
              "Share",
            ]}
            rows={res.lines.map((l) => [
              l.name,
              l.split === "shared" ? "Shared" : "Per person",
              formatMoney(l.plannedHome, prefs),
              ...(trip.actualMode
                ? [formatMoney(l.actualHome, prefs), formatMoney(l.plannedHome - l.actualHome, prefs)]
                : []),
              ...(trip.foreignEnabled ? [formatNumber(l.plannedForeign, 2)] : []),
              res.totalPlannedHome > 0
                ? `${formatNumber((l.plannedHome / res.totalPlannedHome) * 100, 1)}%`
                : "—",
            ])}
            csvName="trip-cost.csv"
          />
        </>
      )}
    </div>
  );
}

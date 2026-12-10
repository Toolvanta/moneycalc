"use client";

import { lazy, Suspense, useCallback, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { downloadText, loadOnce, safeStorage } from "#shared/core";
import { DataTable, Field, Results, Tabs } from "#shared/ui";
import {
  applyAllocationPercentages,
  buildScheduleIcs,
  cateringCostForEvent,
  DEFAULT_ALLOCATIONS,
  eventBudgetTotals,
  eventGuestCount,
  lineBalanceDue,
  parseEventBudget,
  paymentSchedule,
  signedLineAmounts,
  type EventBudgetLine,
  type EventBudgetState,
  type WeddingEvent,
} from "../../lib/life-cost/life";
import { defaultsForCurrency, formatMoney, type CurrencyCode } from "../../lib/life-cost/money";
import type { EventTemplateId } from "../../lib/life-cost/presets";
import { CurrencyToolbar, useMoneyPrefs } from "../_components/life-cost/CurrencyToolbar";

const loadCharts = loadOnce(() => import("../_components/life-cost/Charts"));
const loadPresets = loadOnce(() => import("../../lib/life-cost/presets"));

const LazyDonutChart = lazy(() => loadCharts().then((m) => ({ default: m.DonutChart })));
const LazyGroupedBarChart = lazy(() => loadCharts().then((m) => ({ default: m.GroupedBarChart })));

const V2_KEY = "event-budget.v2";
const V1_KEY = "event-budget.v1";

function initialBudgetForCurrency(code: CurrencyCode): EventBudgetState {
  const w = defaultsForCurrency(code).wedding;
  const isPk = code === "PKR";
  if (isPk) {
    return {
      version: 2,
      overallBudget: w.overallBudget,
      events: [
        { id: "ev-mehndi", name: "Mehndi", date: "", brideGuests: 80, groomGuests: 60, sharedGuests: 20, perHeadRate: 2600 },
        { id: "ev-barat", name: "Barat", date: "", brideGuests: 150, groomGuests: 130, sharedGuests: 40, perHeadRate: w.defaultPerHead },
        { id: "ev-walima", name: "Walima", date: "", brideGuests: 110, groomGuests: 170, sharedGuests: 40, perHeadRate: w.defaultPerHead },
      ],
      lines: [
        { id: "l-1", eventId: "ev-mehndi", name: "Catering", planned: 416_000, actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-2", eventId: "ev-mehndi", name: "Venue & Decor", planned: 250_000, actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-3", eventId: "ev-barat", name: "Catering", planned: 1_024_000, actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-4", eventId: "ev-barat", name: "Marquee / Hall", planned: 300_000, actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-5", eventId: "ev-barat", name: "Attire & Jewellery", planned: 420_000, actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-6", eventId: "ev-walima", name: "Catering", planned: 1_024_000, actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-7", eventId: "ev-walima", name: "Photography & Video", planned: 180_000, actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      ],
      allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
    };
  }
  return {
    version: 2,
    overallBudget: w.overallBudget,
    events: [
      { id: "ev-ceremony", name: "Ceremony", date: "", brideGuests: 50, groomGuests: 50, sharedGuests: 20, perHeadRate: 0 },
      { id: "ev-reception", name: "Reception", date: "", brideGuests: 50, groomGuests: 50, sharedGuests: 20, perHeadRate: w.defaultPerHead },
    ],
    lines: [
      { id: "l-1", eventId: "ev-ceremony", name: "Venue & Officiant", planned: Math.round(w.overallBudget * 0.12), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      { id: "l-2", eventId: "ev-reception", name: "Catering", planned: 120 * w.defaultPerHead, actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
      { id: "l-3", eventId: "ev-reception", name: "Venue", planned: Math.round(w.overallBudget * 0.18), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      { id: "l-4", eventId: "ev-reception", name: "Attire & Rings", planned: Math.round(w.overallBudget * 0.15), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      { id: "l-5", eventId: "ev-reception", name: "Photography & Music", planned: Math.round(w.overallBudget * 0.12), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
    ],
    allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
  };
}

const listeners = new Set<() => void>();
let cacheKey: string | null = null;
let cacheValue: EventBudgetState | null = null;

function emitBudgetStorage() {
  cacheKey = null;
  listeners.forEach((fn) => fn());
}

function subscribeBudgetStorage(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === V2_KEY || e.key === V1_KEY) emitBudgetStorage();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function useEventBudgetStorage(fallback: EventBudgetState): [EventBudgetState, (next: EventBudgetState | ((prev: EventBudgetState) => EventBudgetState)) => void] {
  const fallbackRef = useRef(fallback);

  const getSnapshot = useCallback((): EventBudgetState => {
    const rawV2 = safeStorage.get(V2_KEY);
    const rawV1 = rawV2 === null ? safeStorage.get(V1_KEY) : null;
    const sig = `${rawV2 ?? ""}|${rawV1 ?? ""}`;
    if (cacheKey === sig && cacheValue) return cacheValue;
    const parsed = parseEventBudget(rawV2) ?? parseEventBudget(rawV1) ?? fallbackRef.current;
    cacheKey = sig;
    cacheValue = parsed;
    return parsed;
  }, []);

  const getServerSnapshot = useCallback((): EventBudgetState => fallbackRef.current, []);

  const value = useSyncExternalStore(subscribeBudgetStorage, getSnapshot, getServerSnapshot);

  const update = useCallback(
    (next: EventBudgetState | ((prev: EventBudgetState) => EventBudgetState)) => {
      const curr = getSnapshot();
      const resolved = typeof next === "function" ? next(curr) : next;
      safeStorage.set(V2_KEY, JSON.stringify(resolved));
      emitBudgetStorage();
    },
    [getSnapshot],
  );

  return [value, update];
}

/** Keeps raw text per cell so typing "0", "0.5", or clearing never fights the user. */
function CellNumberInput({
  label,
  value,
  onCommit,
  allowNegative = false,
}: {
  label: string;
  value: number;
  onCommit: (n: number) => void;
  allowNegative?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className="lc-cell-input"
      aria-label={label}
      type="text"
      inputMode="decimal"
      value={draft ?? String(value)}
      onFocus={() => setDraft(String(value))}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === "" || raw === "-" || raw.endsWith(".")) return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          onCommit(allowNegative ? parsed : Math.max(0, parsed));
        }
      }}
      onBlur={() => {
        if (draft !== null) {
          const parsed = Number(draft);
          if (draft.trim() === "" || !Number.isFinite(parsed)) {
            onCommit(0);
          } else {
            onCommit(allowNegative ? parsed : Math.max(0, parsed));
          }
        }
        setDraft(null);
      }}
    />
  );
}

export function Tool() {
  const { prefs, setCurrency, setGrouping } = useMoneyPrefs();
  const [state, setState] = useEventBudgetStorage(initialBudgetForCurrency(prefs.currency));
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [importError, setImportError] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadTemplate = async (templateId: EventTemplateId) => {
    const mod = await loadPresets();
    setState(mod.buildEventTemplate(templateId, prefs.currency));
    setEventFilter("all");
  };

  const updateLine = (id: string, patch: Partial<EventBudgetLine>) => {
    setState((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const addLine = () => {
    const targetEventId = eventFilter !== "all" ? eventFilter : state.events[0]?.id ?? "ev-main";
    setState((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          eventId: targetEventId,
          name: "New item",
          planned: 0,
          actual: 0,
          advancePaid: 0,
          vendor: "",
          dueDate: "",
          isRefund: false,
        },
      ],
    }));
  };

  const removeLine = (id: string) => {
    setState((prev) => ({
      ...prev,
      lines: prev.lines.filter((l) => l.id !== id),
    }));
  };

  const updateEvent = (id: string, patch: Partial<WeddingEvent>) => {
    setState((prev) => {
      const events = prev.events.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev));
      const updatedEv = events.find((e) => e.id === id);
      const lines = updatedEv
        ? prev.lines.map((l) =>
            l.eventId === id && l.linkedToCatering
              ? { ...l, planned: cateringCostForEvent(updatedEv) }
              : l,
          )
        : prev.lines;
      return { ...prev, events, lines };
    });
  };

  const addEvent = () => {
    const id = `ev-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      events: [
        ...prev.events,
        {
          id,
          name: `Function ${prev.events.length + 1}`,
          date: "",
          brideGuests: 50,
          groomGuests: 50,
          sharedGuests: 20,
          perHeadRate: defaultsForCurrency(prefs.currency).wedding.defaultPerHead,
        },
      ],
    }));
  };

  const removeEvent = (id: string) => {
    if (state.events.length <= 1) return;
    setState((prev) => {
      const remaining = prev.events.filter((e) => e.id !== id);
      const fallbackId = remaining[0].id;
      return {
        ...prev,
        events: remaining,
        lines: prev.lines.map((l) => (l.eventId === id ? { ...l, eventId: fallbackId } : l)),
      };
    });
    if (eventFilter === id) setEventFilter("all");
  };

  const applyAllocationsToEvent = () => {
    const targetEventId = eventFilter !== "all" ? eventFilter : state.events[0]?.id;
    if (!targetEventId || state.overallBudget <= 0) return;
    const allocated = applyAllocationPercentages(state.overallBudget, state.allocations);
    const newLines: EventBudgetLine[] = allocated.map((a, idx) => ({
      id: `l-alloc-${Date.now()}-${idx}`,
      eventId: targetEventId,
      name: a.name,
      planned: a.amount,
      actual: 0,
      advancePaid: 0,
      vendor: "",
      dueDate: "",
    }));
    setState((prev) => ({
      ...prev,
      lines: [...prev.lines.filter((l) => l.eventId !== targetEventId), ...newLines],
    }));
  };

  const handleJsonImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : null;
      const parsed = parseEventBudget(text);
      if (!parsed) {
        setImportError("Could not restore JSON: invalid event budget format.");
      } else {
        setImportError("");
        setState(parsed);
        setEventFilter("all");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const totals = eventBudgetTotals(state);
  const visibleLines =
    eventFilter === "all" ? state.lines : state.lines.filter((l) => l.eventId === eventFilter);
  const schedule = paymentSchedule(state);
  const allocationPreview = applyAllocationPercentages(state.overallBudget, state.allocations);
  const allocationPctSum = state.allocations.reduce((s, a) => s + a.pct, 0);

  return (
    <div>
      <CurrencyToolbar
        prefs={prefs}
        onCurrencyChange={(code) => {
          setCurrency(code);
        }}
        onGroupingChange={setGrouping}
        onResetDefaults={() => {
          setState(initialBudgetForCurrency(prefs.currency));
          setEventFilter("all");
        }}
        extraActions={
          <>
            <button
              type="button"
              className="tk-btn tk-btn-ghost tk-btn-sm"
              onClick={() => downloadText(JSON.stringify(state, null, 2), "wedding-budget-backup.json", "application/json")}
            >
              Backup JSON
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-ghost tk-btn-sm"
              onClick={() => fileRef.current?.click()}
            >
              Restore JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: "none" }}
              aria-label="Restore budget JSON file"
              onChange={handleJsonImport}
            />
          </>
        }
      />

      {importError && (
        <p className="tk-error" role="alert">
          {importError}
        </p>
      )}

      <div className="lc-presets">
        <span className="lc-presets-label">Templates:</span>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void loadTemplate("pk-full")}>
          PK Wedding (Nikah, Mehndi, Barat, Walima)
        </button>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void loadTemplate("pk-compact")}>
          Compact PK (Nikah + Walima)
        </button>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void loadTemplate("generic-wedding")}>
          Ceremony + Reception
        </button>
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void loadTemplate("generic-event")}>
          Single Event
        </button>
      </div>

      <div className="tk-fields">
        <Field label={`Target overall budget (${prefs.currency})`}>
          <CellNumberInput
            label="Overall budget"
            value={state.overallBudget}
            onCommit={(n) => setState((prev) => ({ ...prev, overallBudget: n }))}
          />
        </Field>
      </div>

      <Results
        items={[
          { label: "Total planned", value: formatMoney(totals.planned, prefs), main: true },
          { label: "Total actual spent", value: formatMoney(totals.actual, prefs) },
          { label: "Advance paid", value: formatMoney(totals.totalAdvance, prefs) },
          { label: "Balance due to vendors", value: formatMoney(totals.totalBalanceDue, prefs), main: true },
          ...(state.overallBudget > 0
            ? [
                {
                  label: "Planned vs target budget",
                  value:
                    totals.planned <= state.overallBudget
                      ? `${formatMoney(state.overallBudget - totals.planned, prefs)} spare`
                      : `Over by ${formatMoney(totals.planned - state.overallBudget, prefs)}`,
                },
              ]
            : []),
        ]}
      />

      <Tabs
        label="Wedding and event budget sections"
        items={[
          {
            id: "lines",
            label: `Line Items (${state.lines.length})`,
            content: (
              <div>
                <div className="lc-presets">
                  <span className="lc-presets-label">Filter event:</span>
                  <button
                    type="button"
                    className={`tk-btn tk-btn-sm ${eventFilter === "all" ? "" : "tk-btn-ghost"}`}
                    onClick={() => setEventFilter("all")}
                  >
                    All ({state.lines.length})
                  </button>
                  {state.events.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className={`tk-btn tk-btn-sm ${eventFilter === ev.id ? "" : "tk-btn-ghost"}`}
                      onClick={() => setEventFilter(ev.id)}
                    >
                      {ev.name}
                    </button>
                  ))}
                </div>

                <div className="tk-table-wrap">
                  <table className="tk-table">
                    <thead>
                      <tr>
                        <th scope="col">Event</th>
                        <th scope="col">Category</th>
                        <th scope="col">Vendor</th>
                        <th scope="col">Planned</th>
                        <th scope="col">Actual</th>
                        <th scope="col">Advance</th>
                        <th scope="col">Balance due</th>
                        <th scope="col">Due date</th>
                        <th scope="col">Refund?</th>
                        <th scope="col">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleLines.map((l) => {
                        const bal = lineBalanceDue(l);
                        const signed = signedLineAmounts(l);
                        return (
                          <tr key={l.id}>
                            <td>
                              <select
                                className="lc-cell-select"
                                aria-label={`${l.name} event`}
                                value={l.eventId}
                                onChange={(e) => updateLine(l.id, { eventId: e.target.value })}
                              >
                                {state.events.map((ev) => (
                                  <option key={ev.id} value={ev.id}>
                                    {ev.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input
                                className="lc-cell-input"
                                aria-label="Category"
                                value={l.name}
                                onChange={(e) => updateLine(l.id, { name: e.target.value })}
                              />
                              {l.linkedToCatering && (
                                <small className="tk-muted" style={{ display: "block" }}>
                                  Synced to guest × rate
                                </small>
                              )}
                            </td>
                            <td>
                              <input
                                className="lc-cell-input"
                                aria-label={`${l.name} vendor`}
                                placeholder="Vendor name"
                                value={l.vendor}
                                onChange={(e) => updateLine(l.id, { vendor: e.target.value })}
                              />
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${l.name} planned`}
                                value={l.planned}
                                allowNegative
                                onCommit={(n) => updateLine(l.id, { planned: n, linkedToCatering: false })}
                              />
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${l.name} actual`}
                                value={l.actual}
                                allowNegative
                                onCommit={(n) => updateLine(l.id, { actual: n })}
                              />
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${l.name} advance`}
                                value={l.advancePaid}
                                onCommit={(n) => updateLine(l.id, { advancePaid: n })}
                              />
                            </td>
                            <td>
                              {l.isRefund || signed.planned < 0 || signed.actual < 0 ? (
                                <span className="lc-badge is-refund">Refund</span>
                              ) : (
                                formatMoney(bal, prefs)
                              )}
                            </td>
                            <td>
                              <input
                                className="lc-cell-input"
                                type="date"
                                aria-label={`${l.name} due date`}
                                value={l.dueDate}
                                onChange={(e) => updateLine(l.id, { dueDate: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                type="checkbox"
                                aria-label={`Mark ${l.name} as refund`}
                                checked={Boolean(l.isRefund)}
                                onChange={(e) => updateLine(l.id, { isRefund: e.target.checked })}
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="tk-btn tk-btn-ghost tk-btn-sm"
                                aria-label={`Remove ${l.name}`}
                                onClick={() => removeLine(l.id)}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="tk-actions" style={{ marginTop: "12px" }}>
                  <button type="button" className="tk-btn" onClick={addLine}>
                    + Add budget line
                  </button>
                </div>

                <DataTable
                  columns={["Event", "Category", "Vendor", "Planned", "Actual", "Advance", "Balance Due", "Due Date"]}
                  rows={state.lines.map((l) => {
                    const evName = state.events.find((e) => e.id === l.eventId)?.name ?? "Event";
                    const s = signedLineAmounts(l);
                    return [
                      evName,
                      l.name + (l.isRefund ? " (Refund)" : ""),
                      l.vendor || "—",
                      formatMoney(s.planned, prefs),
                      formatMoney(s.actual, prefs),
                      formatMoney(l.advancePaid, prefs),
                      formatMoney(lineBalanceDue(l), prefs),
                      l.dueDate || "—",
                    ];
                  })}
                  csvName="wedding-event-budget.csv"
                />
              </div>
            ),
          },
          {
            id: "events",
            label: `Events & Guests (${state.events.length})`,
            content: (
              <div>
                <p className="tk-muted">
                  Set Bride side, Groom side, and Shared guests per function. Catering lines linked to an event update automatically when guest counts or per-head rates change.
                </p>
                <div className="tk-table-wrap">
                  <table className="tk-table">
                    <thead>
                      <tr>
                        <th scope="col">Function</th>
                        <th scope="col">Date</th>
                        <th scope="col">Bride side</th>
                        <th scope="col">Groom side</th>
                        <th scope="col">Shared</th>
                        <th scope="col">Total guests</th>
                        <th scope="col">Per-head rate</th>
                        <th scope="col">Est. catering</th>
                        <th scope="col">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {state.events.map((ev) => {
                        const guests = eventGuestCount(ev);
                        const catering = cateringCostForEvent(ev);
                        return (
                          <tr key={ev.id}>
                            <td>
                              <input
                                className="lc-cell-input"
                                aria-label="Event name"
                                value={ev.name}
                                onChange={(e) => updateEvent(ev.id, { name: e.target.value })}
                              />
                            </td>
                            <td>
                              <input
                                className="lc-cell-input"
                                type="date"
                                aria-label={`${ev.name} date`}
                                value={ev.date}
                                onChange={(e) => updateEvent(ev.id, { date: e.target.value })}
                              />
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${ev.name} bride guests`}
                                value={ev.brideGuests}
                                onCommit={(n) => updateEvent(ev.id, { brideGuests: Math.round(n) })}
                              />
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${ev.name} groom guests`}
                                value={ev.groomGuests}
                                onCommit={(n) => updateEvent(ev.id, { groomGuests: Math.round(n) })}
                              />
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${ev.name} shared guests`}
                                value={ev.sharedGuests}
                                onCommit={(n) => updateEvent(ev.id, { sharedGuests: Math.round(n) })}
                              />
                            </td>
                            <td>
                              <strong>{guests}</strong>
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${ev.name} per-head rate`}
                                value={ev.perHeadRate}
                                onCommit={(n) => updateEvent(ev.id, { perHeadRate: n })}
                              />
                            </td>
                            <td>{formatMoney(catering, prefs)}</td>
                            <td>
                              <button
                                type="button"
                                className="tk-btn tk-btn-ghost tk-btn-sm"
                                disabled={state.events.length <= 1}
                                aria-label={`Remove ${ev.name}`}
                                onClick={() => removeEvent(ev.id)}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="tk-actions" style={{ marginTop: "12px" }}>
                  <button type="button" className="tk-btn" onClick={addEvent}>
                    + Add function / event
                  </button>
                </div>
              </div>
            ),
          },
          {
            id: "charts",
            label: "Charts & Allocation %",
            content: (
              <div>
                <div className="lc-two-col">
                  <Suspense fallback={<p className="tk-muted">Loading event chart…</p>}>
                    <LazyGroupedBarChart
                      title="Spend by Event (Planned vs Actual)"
                      groups={totals.byEvent.map((e) => ({
                        label: e.name,
                        primary: e.planned,
                        secondary: e.actual,
                      }))}
                      primaryLabel="Planned"
                      secondaryLabel="Actual"
                      prefs={prefs}
                    />
                  </Suspense>
                  <Suspense fallback={<p className="tk-muted">Loading category chart…</p>}>
                    <LazyDonutChart
                      title="Planned Spend by Category"
                      slices={totals.byCategory.map((c) => ({ label: c.name, value: c.planned }))}
                      centerLabel="Total Planned"
                      centerValue={formatMoney(totals.planned, prefs)}
                      prefs={prefs}
                    />
                  </Suspense>
                </div>

                <div className="lc-card">
                  <h4>Suggested Category Allocation % (from Target Overall Budget)</h4>
                  <p className="tk-muted">
                    Adjust category shares (currently {allocationPctSum.toFixed(0)}%) and apply them to populate planned lines for{" "}
                    {eventFilter !== "all"
                      ? state.events.find((e) => e.id === eventFilter)?.name
                      : state.events[0]?.name}
                    .
                  </p>
                  <div className="tk-table-wrap">
                    <table className="tk-table">
                      <thead>
                        <tr>
                          <th scope="col">Category</th>
                          <th scope="col">Share (%)</th>
                          <th scope="col">Suggested Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allocationPreview.map((a, idx) => (
                          <tr key={idx}>
                            <td>
                              <input
                                className="lc-cell-input"
                                aria-label="Allocation category"
                                value={a.name}
                                onChange={(e) =>
                                  setState((prev) => ({
                                    ...prev,
                                    allocations: prev.allocations.map((row, j) =>
                                      j === idx ? { ...row, name: e.target.value } : row,
                                    ),
                                  }))
                                }
                              />
                            </td>
                            <td>
                              <CellNumberInput
                                label={`${a.name} share %`}
                                value={a.pct}
                                onCommit={(n) =>
                                  setState((prev) => ({
                                    ...prev,
                                    allocations: prev.allocations.map((row, j) =>
                                      j === idx ? { ...row, pct: n } : row,
                                    ),
                                  }))
                                }
                              />
                            </td>
                            <td>{formatMoney(a.amount, prefs)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="tk-actions" style={{ marginTop: "12px" }}>
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      disabled={state.overallBudget <= 0}
                      onClick={applyAllocationsToEvent}
                    >
                      Apply % allocation to event
                    </button>
                  </div>
                </div>
              </div>
            ),
          },
          {
            id: "schedule",
            label: `Payment Schedule (${schedule.length})`,
            content: (
              <div className="lc-card" style={{ marginTop: 0 }}>
                <div className="lc-chart-head">
                  <h4>Upcoming Vendor Payments (sorted by due date)</h4>
                  <button
                    type="button"
                    className="tk-btn tk-btn-sm"
                    disabled={!schedule.some((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.dueDate))}
                    onClick={() => downloadText(buildScheduleIcs(schedule), "event-payment-schedule.ics", "text/calendar")}
                  >
                    Export Calendar (.ics)
                  </button>
                </div>
                {schedule.length === 0 ? (
                  <p className="tk-muted">
                    Add due dates or pending vendor balances on your budget lines to see your payment schedule here.
                  </p>
                ) : (
                  <DataTable
                    columns={["Due Date", "Event", "Category", "Vendor", "Total", "Advance", "Balance Due"]}
                    rows={schedule.map((s) => [
                      s.dueDate || "No date",
                      s.eventName,
                      s.category,
                      s.vendor,
                      formatMoney(s.effectiveTotal, prefs),
                      formatMoney(s.advancePaid, prefs),
                      formatMoney(s.balanceDue, prefs),
                    ])}
                    csvName="vendor-payment-schedule.csv"
                  />
                )}
              </div>
            ),
          },
        ]}
      />
      <p className="tk-muted" style={{ marginTop: "14px" }}>
        All events, guest counts, vendor advances and line items are saved automatically in your browser.
      </p>
    </div>
  );
}

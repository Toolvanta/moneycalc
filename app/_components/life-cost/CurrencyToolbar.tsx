"use client";

import { useCallback } from "react";
import { PrintButton, ShareLinkButton, useLocalState } from "#shared/ui";
import {
  CURRENCIES,
  currencyInfo,
  DEFAULT_MONEY_PREFS,
  MONEY_STORAGE_KEY,
  type CurrencyCode,
  type GroupingMode,
  type MoneyPrefs,
} from "../../../lib/life-cost/money";

export function useMoneyPrefs() {
  const [prefs, setPrefs] = useLocalState<MoneyPrefs>(MONEY_STORAGE_KEY, DEFAULT_MONEY_PREFS);

  const setCurrency = useCallback(
    (code: CurrencyCode) => {
      const info = currencyInfo(code);
      setPrefs({ currency: code, grouping: info.defaultGrouping });
    },
    [setPrefs],
  );

  const setGrouping = useCallback(
    (grouping: GroupingMode) => {
      setPrefs((prev) => ({ ...prev, grouping }));
    },
    [setPrefs],
  );

  return { prefs, setCurrency, setGrouping };
}

export function CurrencyToolbar({
  prefs,
  onCurrencyChange,
  onGroupingChange,
  onResetDefaults,
  extraActions,
}: {
  prefs: MoneyPrefs;
  onCurrencyChange: (code: CurrencyCode) => void;
  onGroupingChange: (grouping: GroupingMode) => void;
  onResetDefaults?: () => void;
  extraActions?: React.ReactNode;
}) {
  return (
    <div className="lc-toolbar" role="region" aria-label="Currency and sharing controls">
      <div className="lc-toolbar-group">
        <label className="lc-select-inline">
          <span>Currency</span>
          <select
            aria-label="Currency"
            value={prefs.currency}
            onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="lc-select-inline">
          <span>Format</span>
          <select
            aria-label="Number grouping"
            value={prefs.grouping}
            onChange={(e) => onGroupingChange(e.target.value as GroupingMode)}
          >
            <option value="lakh">Lakh / Crore</option>
            <option value="intl">Thousands (1,000,000)</option>
          </select>
        </label>
      </div>

      <div className="lc-toolbar-group">
        {extraActions}
        {onResetDefaults && (
          <button
            type="button"
            className="tk-btn tk-btn-ghost tk-btn-sm"
            onClick={onResetDefaults}
          >
            Load {prefs.currency} defaults
          </button>
        )}
        <ShareLinkButton />
        <PrintButton />
      </div>
    </div>
  );
}

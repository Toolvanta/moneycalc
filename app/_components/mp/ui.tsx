"use client";

// Small building blocks shared by every Money Planner tool: amount inputs, the "Example loaded" bar,
// the stamped headline result under the coin edge, the export bar and opt-in local saving.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { downloadText, safeStorage, toCsv } from "#shared/core";
import { parseAmount } from "../../../lib/common/numbers";

/** Text-backed number input that accepts Urdu or Arabic-Indic digits and any grouping. value is NaN when blank. */
export function useAmount(initial: number | "") {
  const [text, setText] = useState(initial === "" ? "" : String(initial));
  const value = parseAmount(text);
  return {
    text,
    value,
    setText,
    set: (n: number | "") => setText(n === "" ? "" : String(n)),
    props: {
      type: "text",
      inputMode: "decimal" as const,
      autoComplete: "off",
      value: text,
      onChange: (e: { target: { value: string } }) => setText(e.target.value),
    },
  };
}

/** Shows that a worked example is loaded, with a button to clear it. */
export function ExampleBanner({ onClear, label = "Example loaded" }: { onClear: () => void; label?: string }) {
  return (
    <div className="mp-example" role="status">
      <span>{label}</span>
      <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={onClear}>
        Clear and start mine
      </button>
    </div>
  );
}

/** The coin-edge divider followed by the headline figure. Announced to screen readers. */
export function Headline({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  tone?: "ok" | "warn" | "bad";
}) {
  return (
    <div className={`mp-headline${tone ? ` is-${tone}` : ""}`} aria-live="polite" aria-atomic="true">
      <div className="mp-coin" key={value} aria-hidden="true" />
      <p className="mp-headline-label">{label}</p>
      <p className="mp-figure">{value}</p>
      {sub && <div className="mp-headline-sub">{sub}</div>}
    </div>
  );
}

type Rows = (string | number)[][];

/** Copy, WhatsApp, CSV, Print and Share link. Each action is optional. The share URL is built only on click. */
export function ExportBar({
  text,
  csvName,
  csvRows,
  shareUrl,
}: {
  text?: () => string;
  csvName?: string;
  csvRows?: () => Rows;
  shareUrl?: () => string;
}) {
  const [done, setDone] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const flash = (msg: string) => {
    setDone(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(""), 2000);
  };
  const copy = async (value: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(value);
      flash(msg);
    } catch {
      flash("Copy failed. Select the text and copy it by hand.");
    }
  };
  return (
    <div className="mp-export" role="group" aria-label="Export">
      {text && (
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void copy(text(), "Copied")}>
          Copy
        </button>
      )}
      {text && (
        <a
          className="tk-btn tk-btn-ghost tk-btn-sm"
          href={`https://wa.me/?text=${encodeURIComponent(text())}`}
          target="_blank"
          rel="noopener"
        >
          WhatsApp text
        </a>
      )}
      {csvName && csvRows && (
        <button
          type="button"
          className="tk-btn tk-btn-ghost tk-btn-sm"
          onClick={() => downloadText(toCsv(csvRows()), csvName, "text/csv")}
        >
          CSV
        </button>
      )}
      <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => window.print()}>
        Print
      </button>
      {shareUrl && (
        <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => void copy(shareUrl(), "Link copied")}>
          Share link
        </button>
      )}
      <span className="mp-export-done" aria-live="polite">
        {done}
      </span>
    </div>
  );
}

/**
 * State that is kept in memory and written to localStorage only while `remember` is true.
 * Used by the sensitive tools (Zakat, inheritance, partners) that save only after a tick.
 */
export function useOptInStore<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(initial);
  const [remember, setRemember] = useState(false);
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const raw = safeStorage.get(key);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as T;
      // Reading saved data once after mount keeps the server HTML and the first client render identical.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState(parsed);
      setRemember(true);
    } catch {
      safeStorage.remove(key);
    }
  }, [key]);
  useEffect(() => {
    if (remember) safeStorage.set(key, JSON.stringify(state));
  }, [key, remember, state]);
  const toggleRemember = (on: boolean) => {
    setRemember(on);
    if (!on) safeStorage.remove(key);
  };
  return { state, setState, remember, setRemember: toggleRemember };
}

/** Plain localStorage-backed state, read once after mount (no hydration mismatch). */
export function useStored<T>(key: string, initial: T, migrate?: (raw: unknown) => T | null) {
  const [state, setState] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const raw = safeStorage.get(key);
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        const value = migrate ? migrate(parsed) : (parsed as T);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (value !== null) setState(value);
      } catch {
        safeStorage.remove(key);
      }
    }
    setReady(true);
  }, [key, migrate]);
  useEffect(() => {
    if (ready) safeStorage.set(key, JSON.stringify(state));
  }, [key, ready, state]);
  const reset = (next: T) => {
    safeStorage.remove(key);
    setState(next);
  };
  return { state, setState, ready, reset };
}

/** Reads a query parameter once on mount (share links). */
export function readQuery(): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

/** Builds a share URL for the current page from a set of parameters. */
export function shareUrlFor(params: Record<string, string | number | boolean | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === false) continue;
    q.set(k, String(v));
  }
  const { origin, pathname } = window.location;
  const s = q.toString();
  return `${origin}${pathname}${s ? `?${s}` : ""}`;
}

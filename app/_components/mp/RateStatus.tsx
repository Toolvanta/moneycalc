import { RATES_FILE_REVIEWED, statusLabel, type Verification } from "../../../lib/data/rates";

function longDate(iso: string): string {
  if (!iso) return "never";
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** Visible "last checked" panel for any figure that comes from lib/data/rates.ts. Server component. */
export function RateStatus({ items }: { items: { label: string; status: Verification; source: string; lastChecked: string }[] }) {
  return (
    <aside className="mp-panel mp-rates" aria-label="Data sources and last checked dates">
      <p style={{ margin: "0 0 8px" }}>
        <strong>Sources and dates.</strong> Data file last reviewed {longDate(RATES_FILE_REVIEWED)}.
      </p>
      <ul style={{ margin: 0, paddingInlineStart: 20 }}>
        {items.map((i) => (
          <li key={i.label}>
            {i.label}: {i.source}. {statusLabel(i.status)}
            {i.lastChecked ? `, last checked ${longDate(i.lastChecked)}` : ""}.
          </li>
        ))}
      </ul>
    </aside>
  );
}

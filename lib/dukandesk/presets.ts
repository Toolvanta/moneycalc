export type TaxPreset = {
  id: string;
  label: string;
  country: string;
  rate: number;
  furtherTax?: number;
  splitHalf?: boolean;
  note: string;
  asOf: string;
};

/**
 * Editable dated sales tax, GST, and VAT presets.
 * Rates change with finance acts and notifications — always verify against your invoice or local tax authority.
 */
export const TAX_PRESETS: TaxPreset[] = [
  {
    id: "pk-gst-18",
    label: "Pakistan GST (Goods) — 18%",
    country: "Pakistan",
    rate: 18,
    furtherTax: 4,
    note: "FBR standard General Sales Tax on goods (18%). Unregistered buyers may attract 4% further tax under Sec 3(1A).",
    asOf: "2026-01",
  },
  {
    id: "pk-pra-16",
    label: "Punjab Services Tax (PRA) — 16%",
    country: "Pakistan (Punjab)",
    rate: 16,
    note: "Punjab Revenue Authority standard rate on services (reduced rates 5%–15% apply to selected sectors).",
    asOf: "2026-01",
  },
  {
    id: "pk-srb-15",
    label: "Sindh Services Tax (SRB) — 15%",
    country: "Pakistan (Sindh)",
    rate: 15,
    note: "Sindh Revenue Board standard rate on services (telecom carries 19.5%; reduced schedules vary by service).",
    asOf: "2026-01",
  },
  {
    id: "pk-kpra-15",
    label: "KP Services Tax (KPRA) — 15%",
    country: "Pakistan (KP)",
    rate: 15,
    note: "Khyber Pakhtunkhwa Revenue Authority standard rate on services.",
    asOf: "2026-01",
  },
  {
    id: "pk-bra-15",
    label: "Balochistan Services Tax (BRA) — 15%",
    country: "Pakistan (Balochistan)",
    rate: 15,
    note: "Balochistan Revenue Authority standard rate on services.",
    asOf: "2026-01",
  },
  {
    id: "pk-ict-15",
    label: "Islamabad Services Tax (ICT) — 15%",
    country: "Pakistan (ICT)",
    rate: 15,
    note: "FBR Islamabad Capital Territory standard services tax rate.",
    asOf: "2026-01",
  },
  {
    id: "ae-vat-5",
    label: "UAE VAT — 5%",
    country: "UAE",
    rate: 5,
    note: "Federal Tax Authority standard Value Added Tax across the UAE.",
    asOf: "2026-01",
  },
  {
    id: "sa-vat-15",
    label: "Saudi Arabia VAT — 15%",
    country: "Saudi Arabia",
    rate: 15,
    note: "ZATCA standard Value Added Tax rate in Saudi Arabia.",
    asOf: "2026-01",
  },
  {
    id: "uk-vat-20",
    label: "UK Standard VAT — 20%",
    country: "United Kingdom",
    rate: 20,
    note: "Standard UK VAT rate (5% reduced rate applies to domestic fuel/energy).",
    asOf: "2026-01",
  },
  {
    id: "in-gst-5",
    label: "India GST Merit Slab — 5%",
    country: "India",
    rate: 5,
    splitHalf: true,
    note: "India GST 2.0 (effective Sep 22, 2025) merit slab for mass-consumption goods & essentials. Splits 50/50 into 2.5% CGST + 2.5% SGST.",
    asOf: "2026-01",
  },
  {
    id: "in-gst-18",
    label: "India GST Standard Slab — 18%",
    country: "India",
    rate: 18,
    splitHalf: true,
    note: "India GST 2.0 (effective Sep 22, 2025) primary standard slab for most goods & services (9% CGST + 9% SGST).",
    asOf: "2026-01",
  },
  {
    id: "in-gst-40",
    label: "India GST Luxury / Demerit Slab — 40%",
    country: "India",
    rate: 40,
    splitHalf: true,
    note: "India GST 2.0 (effective Sep 22, 2025) special slab for luxury & demerit items (20% CGST + 20% SGST).",
    asOf: "2026-01",
  },
  {
    id: "in-gst-0",
    label: "India GST Nil / Exempt — 0%",
    country: "India",
    rate: 0,
    splitHalf: true,
    note: "Zero-rated / exempt essentials (including individual life & health insurance under GST 2.0).",
    asOf: "2026-01",
  },
  {
    id: "custom",
    label: "Custom rate",
    country: "Any",
    rate: 18,
    note: "Enter any percentage rate manually.",
    asOf: "2026-01",
  },
];

export type CurrencyPreset = {
  code: string;
  label: string;
  symbol: string;
  notes: number[];
  coins: number[];
  currencyName: string;
  subUnitName: string;
  defaultSystem: "south-asian" | "international";
};

export const CURRENCY_PRESETS: CurrencyPreset[] = [
  {
    code: "PKR",
    label: "PKR — Pakistani Rupee",
    symbol: "Rs",
    notes: [5000, 1000, 500, 100, 75, 50, 20, 10],
    coins: [10, 5, 2, 1],
    currencyName: "rupees",
    subUnitName: "paisa",
    defaultSystem: "south-asian",
  },
  {
    code: "USD",
    label: "USD — US Dollar",
    symbol: "$",
    notes: [100, 50, 20, 10, 5, 2, 1],
    coins: [0.5, 0.25, 0.1, 0.05, 0.01],
    currencyName: "dollars",
    subUnitName: "cents",
    defaultSystem: "international",
  },
  {
    code: "EUR",
    label: "EUR — Euro",
    symbol: "€",
    notes: [500, 200, 100, 50, 20, 10, 5],
    coins: [2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01],
    currencyName: "euros",
    subUnitName: "cents",
    defaultSystem: "international",
  },
  {
    code: "GBP",
    label: "GBP — British Pound",
    symbol: "£",
    notes: [50, 20, 10, 5],
    coins: [2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01],
    currencyName: "pounds",
    subUnitName: "pence",
    defaultSystem: "international",
  },
  {
    code: "AED",
    label: "AED — UAE Dirham",
    symbol: "AED",
    notes: [1000, 500, 200, 100, 50, 20, 10, 5],
    coins: [1, 0.5, 0.25],
    currencyName: "dirhams",
    subUnitName: "fils",
    defaultSystem: "international",
  },
  {
    code: "SAR",
    label: "SAR — Saudi Riyal",
    symbol: "SAR",
    notes: [500, 200, 100, 50, 20, 10, 5],
    coins: [2, 1, 0.5, 0.25, 0.1, 0.05],
    currencyName: "riyals",
    subUnitName: "halalas",
    defaultSystem: "international",
  },
  {
    code: "INR",
    label: "INR — Indian Rupee",
    symbol: "₹",
    notes: [500, 200, 100, 50, 20, 10],
    coins: [20, 10, 5, 2, 1],
    currencyName: "rupees",
    subUnitName: "paise",
    defaultSystem: "south-asian",
  },
];

export const QUICK_DISCOUNT_CHIPS = [10, 20, 25, 30, 40, 50, 70] as const;

export const SPLIT_CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR", "INR", "CAD", "AUD"] as const;

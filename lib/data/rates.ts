// The one dated data file for figures that change over time or need an outside source:
// Zakat nisab weights, electricity tariffs and Islamic inheritance rule metadata.
// Rule: anything not checked against its named source is marked "needs-verification".
// The pages show that status and the lastChecked date. Nothing here is fetched live.

export type Verification = "verified" | "needs-verification";

export type SourcedFigure<T> = {
  value: T;
  status: Verification;
  /** Who publishes the figure (type of source, named). */
  source: string;
  /** ISO date the figure was last compared with the source. Empty when never checked. */
  lastChecked: string;
};

/** Date this file was last reviewed as a whole. Shown on pages as "Data file last reviewed". */
export const RATES_FILE_REVIEWED = "2026-12-10";

// ---------------------------------------------------------------------------------------------
// Zakat
// ---------------------------------------------------------------------------------------------

export const ZAKAT_DATA = {
  /** One fortieth of net zakatable wealth (2.5%). Agreed across the schools. */
  rate: {
    value: 1 / 40,
    status: "verified",
    source: "Hadith collections (Sahih al-Bukhari, Book of Zakat) as taught in every school of fiqh",
    lastChecked: "2026-12-10",
  } satisfies SourcedFigure<number>,
  /**
   * Nisab by weight. Classical texts give 20 mithqal of gold and 200 dirham of silver; Pakistani
   * fatwas usually write these as 7.5 tola of gold and 52.5 tola of silver. Kept as needs-verification
   * until the owner confirms them with a named Darul Ifta or the Council of Islamic Ideology.
   * The calculator lets the user change both weights.
   */
  nisabGoldTola: {
    value: 7.5,
    status: "needs-verification",
    source: "Commonly cited Hanafi figure (20 mithqal); to confirm with a recognised Darul Ifta",
    lastChecked: "",
  } satisfies SourcedFigure<number>,
  nisabSilverTola: {
    value: 52.5,
    status: "needs-verification",
    source: "Commonly cited Hanafi figure (200 dirham); to confirm with a recognised Darul Ifta",
    lastChecked: "",
  } satisfies SourcedFigure<number>,
  /** Bank deduction on 1 Ramadan under the Zakat and Ushr rules. Wording only; no figures shown. */
  bankDeductionNote: {
    value:
      "Banks in Pakistan deduct Zakat on certain savings accounts on the first of Ramadan under rules published by the government. Who is exempt and how to file a declaration should be checked against the current official Zakat and Ushr notification.",
    status: "needs-verification",
    source: "Zakat and Ushr Ordinance 1980 and the yearly notification; to confirm the current rules",
    lastChecked: "",
  } satisfies SourcedFigure<string>,
} as const;

// ---------------------------------------------------------------------------------------------
// Electricity tariffs (NEPRA determinations and DISCO schedules of tariff)
// ---------------------------------------------------------------------------------------------

export type TariffMethod = "telescopic" | "single-slab";

export type TariffSlab = {
  /** Upper limit of the slab in kWh; null for the open top slab. */
  upTo: number | null;
  /** Rs per kWh. */
  rate: number;
};

export type ConsumerTariff = {
  id: string;
  label: string;
  method: TariffMethod;
  slabs: TariffSlab[];
  /** Rs per month regardless of units, if the schedule has one. */
  fixedCharge?: number;
};

export type SurchargeKind = "per-unit" | "percent-energy" | "percent-subtotal" | "fixed";

export type SurchargeLine = {
  id: string;
  label: string;
  kind: SurchargeKind;
  value: number;
  defaultOn: boolean;
};

export type CompanyTariff = {
  id: string;
  name: string;
  region: string;
  status: Verification;
  source: string;
  notificationRef: string;
  effectiveFrom: string;
  lastChecked: string;
  consumers: ConsumerTariff[];
  surcharges: SurchargeLine[];
};

/** Distribution companies by name. Names only: no rates are implied by this list. */
export const DISCOS = [
  { id: "lesco", name: "LESCO", region: "Lahore" },
  { id: "iesco", name: "IESCO", region: "Islamabad and Rawalpindi" },
  { id: "kelectric", name: "K-Electric", region: "Karachi" },
  { id: "gepco", name: "GEPCO", region: "Gujranwala" },
  { id: "fesco", name: "FESCO", region: "Faisalabad" },
  { id: "mepco", name: "MEPCO", region: "Multan" },
  { id: "pesco", name: "PESCO", region: "Peshawar" },
  { id: "hesco", name: "HESCO", region: "Hyderabad" },
  { id: "sepco", name: "SEPCO", region: "Sukkur" },
  { id: "qesco", name: "QESCO", region: "Quetta" },
  { id: "tesco", name: "TESCO", region: "Tribal districts" },
] as const;

/**
 * Verified tariffs only. Empty until the owner copies the current NEPRA notification and each DISCO's
 * schedule of tariff into this list with notificationRef and lastChecked filled in.
 * Companies with status "needs-verification" are never shown in the selector.
 */
export const ELECTRICITY_TARIFFS: CompanyTariff[] = [];

export function verifiedTariffs(list: CompanyTariff[] = ELECTRICITY_TARIFFS): CompanyTariff[] {
  return list.filter((t) => t.status === "verified" && t.lastChecked !== "" && t.notificationRef !== "");
}

// ---------------------------------------------------------------------------------------------
// Islamic inheritance
// ---------------------------------------------------------------------------------------------

export const INHERITANCE_DATA = {
  /** Bequest (wasiyyah) limit to non-heirs: one third of the estate after funeral costs and debts. */
  bequestCap: {
    value: 1 / 3,
    status: "needs-verification",
    source: "Hadith of Sa'd ibn Abi Waqqas (Sahih al-Bukhari); to confirm with a Darul Ifta",
    lastChecked: "",
  } satisfies SourcedFigure<number>,
  /** The rule set implemented in lib/inheritance. Hanafi only. */
  ruleSet: {
    value: "Hanafi (Sirajiyyah order of fixed shares, residuaries, aul and radd)",
    status: "needs-verification",
    source: "Standard Hanafi fara'id texts (al-Sirajiyyah); every rule and test case to be confirmed by a mufti",
    lastChecked: "",
  } satisfies SourcedFigure<string>,
} as const;

/** Human label for a verification status. */
export function statusLabel(status: Verification): string {
  return status === "verified" ? "Checked against source" : "Not yet verified by the site owner";
}

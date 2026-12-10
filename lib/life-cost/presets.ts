import type { CurrencyCode } from "./money.ts";
import {
  DEFAULT_ALLOCATIONS,
  type CarDetailedInputs,
  type DetailedTripInputs,
  type EventBudgetState,
  type MoveVolumeInputs,
} from "./life.ts";

/* ============================================================================
 * CAR COMPARISON PRESETS
 * ========================================================================== */

export type CarPreset = {
  id: string;
  label: string;
  inputs: CarDetailedInputs;
};

export function carComparisonPresets(currency: CurrencyCode): CarPreset[] {
  if (currency === "PKR") {
    return [
      {
        id: "pk-660",
        label: "660cc Kei / Alto",
        inputs: {
          price: 2_900_000,
          downPayment: 900_000,
          loanRate: 16,
          loanYears: 5,
          years: 5,
          resaleValue: 2_100_000,
          kmPerYear: 15_000,
          powertrain: "petrol",
          fuelUnit: "km_l",
          efficiency: 20,
          energyPrice: 260,
          insurancePct: 2.2,
          registrationTaxYearly: 8_000,
          servicingYearly: 30_000,
          tyreSetCost: 55_000,
          tyreIntervalKm: 45_000,
          parkingTollsYearly: 24_000,
          driverSalaryMonthly: 0,
        },
      },
      {
        id: "pk-sedan",
        label: "1300cc–1500cc Sedan",
        inputs: {
          price: 4_800_000,
          downPayment: 1_440_000,
          loanRate: 16,
          loanYears: 5,
          years: 5,
          resaleValue: 3_250_000,
          kmPerYear: 15_000,
          powertrain: "petrol",
          fuelUnit: "km_l",
          efficiency: 13.5,
          energyPrice: 260,
          insurancePct: 2.2,
          registrationTaxYearly: 18_000,
          servicingYearly: 50_000,
          tyreSetCost: 90_000,
          tyreIntervalKm: 50_000,
          parkingTollsYearly: 30_000,
          driverSalaryMonthly: 0,
        },
      },
      {
        id: "pk-ev",
        label: "Compact EV",
        inputs: {
          price: 6_500_000,
          downPayment: 2_000_000,
          loanRate: 16,
          loanYears: 5,
          years: 5,
          resaleValue: 3_900_000,
          kmPerYear: 15_000,
          powertrain: "ev",
          fuelUnit: "kwh_100km",
          efficiency: 15,
          energyPrice: 55,
          insurancePct: 2.4,
          registrationTaxYearly: 12_000,
          servicingYearly: 22_000,
          tyreSetCost: 110_000,
          tyreIntervalKm: 45_000,
          parkingTollsYearly: 30_000,
          driverSalaryMonthly: 0,
        },
      },
    ];
  }

  const mult = currency === "INR" ? 84 : currency === "AED" ? 3.67 : currency === "SAR" ? 3.75 : currency === "GBP" ? 0.79 : currency === "EUR" ? 0.92 : 1;
  const r = (usd: number) => Math.round(usd * mult);
  return [
    {
      id: "intl-petrol",
      label: "Compact Petrol",
      inputs: {
        price: r(24_000),
        downPayment: r(4_800),
        loanRate: 6.5,
        loanYears: 5,
        years: 5,
        resaleValue: r(12_000),
        kmPerYear: 15_000,
        powertrain: "petrol",
        fuelUnit: "l_100km",
        efficiency: 7.2,
        energyPrice: currency === "USD" ? 1.05 : r(1.45),
        insurancePct: 3.2,
        registrationTaxYearly: r(300),
        servicingYearly: r(650),
        tyreSetCost: r(600),
        tyreIntervalKm: 55_000,
        parkingTollsYearly: r(400),
        driverSalaryMonthly: 0,
      },
    },
    {
      id: "intl-hybrid",
      label: "Hybrid Crossover",
      inputs: {
        price: r(32_000),
        downPayment: r(6_400),
        loanRate: 6.5,
        loanYears: 5,
        years: 5,
        resaleValue: r(17_500),
        kmPerYear: 15_000,
        powertrain: "hybrid",
        fuelUnit: "l_100km",
        efficiency: 4.8,
        energyPrice: currency === "USD" ? 1.05 : r(1.45),
        insurancePct: 3.0,
        registrationTaxYearly: r(320),
        servicingYearly: r(550),
        tyreSetCost: r(700),
        tyreIntervalKm: 55_000,
        parkingTollsYearly: r(400),
        driverSalaryMonthly: 0,
      },
    },
    {
      id: "intl-ev",
      label: "Electric Hatchback",
      inputs: {
        price: r(36_000),
        downPayment: r(7_200),
        loanRate: 6.0,
        loanYears: 5,
        years: 5,
        resaleValue: r(18_000),
        kmPerYear: 15_000,
        powertrain: "ev",
        fuelUnit: "kwh_100km",
        efficiency: 16,
        energyPrice: currency === "USD" ? 0.16 : r(0.2),
        insurancePct: 3.4,
        registrationTaxYearly: r(200),
        servicingYearly: r(300),
        tyreSetCost: r(850),
        tyreIntervalKm: 45_000,
        parkingTollsYearly: r(400),
        driverSalaryMonthly: 0,
      },
    },
  ];
}

/* ============================================================================
 * TRIP PRESETS
 * ========================================================================== */

export type TripPreset = {
  id: string;
  label: string;
  description: string;
  foreignCurrency: string;
  inputs: DetailedTripInputs;
};

export function tripPresets(currency: CurrencyCode): TripPreset[] {
  const isPk = currency === "PKR";
  const mult = isPk ? 280 : currency === "INR" ? 84 : currency === "AED" ? 3.67 : currency === "SAR" ? 3.75 : 1;
  const r = (usd: number) => Math.round(usd * mult);

  return [
    {
      id: "northern-road",
      label: "Northern Areas Road Trip",
      description: "5-day road trip (e.g. Islamabad → Hunza/Skardu) for 4 friends",
      foreignCurrency: "USD",
      inputs: {
        travellers: 4,
        days: 5,
        nights: 4,
        legs: [
          {
            id: "leg-1",
            label: "Highway + Mountain Drive",
            kind: "drive",
            distanceKm: 1350,
            efficiency: 12,
            fuelPrice: isPk ? 260 : r(1.05),
            tolls: isPk ? 6_000 : r(40),
            ticketsPerPerson: 0,
            inForeignCurrency: false,
          },
        ],
        roomRate: isPk ? 14_000 : r(110),
        rooms: 2,
        foodPerPersonDay: isPk ? 3_000 : r(35),
        activities: isPk ? 25_000 : r(200),
        customItems: [
          { id: "ci-1", name: "Jeep hire / local excursion", planned: isPk ? 18_000 : r(120), actual: isPk ? 18_000 : r(120), split: "shared" },
        ],
        fxRate: 1,
      },
    },
    {
      id: "umrah",
      label: "Umrah Trip (10 Days)",
      description: "Return flights, Makkah & Madinah hotels in SAR converted to home currency",
      foreignCurrency: "SAR",
      inputs: {
        travellers: 2,
        days: 10,
        nights: 9,
        legs: [
          {
            id: "leg-flight",
            label: "Return Flights",
            kind: "transit",
            distanceKm: 0,
            efficiency: 14,
            fuelPrice: 0,
            tolls: 0,
            ticketsPerPerson: isPk ? 165_000 : r(650),
            inForeignCurrency: false,
          },
          {
            id: "leg-train",
            label: "Haramain Train + Transfers",
            kind: "transit",
            distanceKm: 0,
            efficiency: 14,
            fuelPrice: 0,
            tolls: 0,
            ticketsPerPerson: 220,
            inForeignCurrency: true,
          },
        ],
        roomRate: 450,
        rooms: 1,
        roomInForeign: true,
        foodPerPersonDay: 75,
        foodInForeign: true,
        activities: 350,
        activitiesInForeign: true,
        customItems: [
          { id: "ci-visa", name: "Umrah visa & insurance", planned: isPk ? 55_000 : r(190), actual: isPk ? 55_000 : r(190), split: "perPerson", inForeignCurrency: false },
        ],
        fxRate: isPk ? 74 : currency === "SAR" ? 1 : Number((mult / 3.75).toFixed(2)),
      },
    },
    {
      id: "city-break",
      label: "Weekend City Break",
      description: "3-day domestic or regional flight + boutique hotel getaway",
      foreignCurrency: "USD",
      inputs: {
        travellers: 2,
        days: 3,
        nights: 2,
        legs: [
          {
            id: "leg-bus",
            label: "Flight / Intercity Coach",
            kind: "transit",
            distanceKm: 0,
            efficiency: 14,
            fuelPrice: 0,
            tolls: 0,
            ticketsPerPerson: isPk ? 28_000 : r(180),
            inForeignCurrency: false,
          },
        ],
        roomRate: isPk ? 18_000 : r(140),
        rooms: 1,
        foodPerPersonDay: isPk ? 4_500 : r(55),
        activities: isPk ? 16_000 : r(160),
        customItems: [
          { id: "ci-cab", name: "Airport cabs & ride-hailing", planned: isPk ? 6_000 : r(60), actual: isPk ? 6_000 : r(60), split: "shared" },
        ],
        fxRate: 1,
      },
    },
  ];
}

/* ============================================================================
 * WEDDING / EVENT TEMPLATES
 * ========================================================================== */

export type EventTemplateId = "pk-full" | "pk-compact" | "generic-wedding" | "generic-event";

export function buildEventTemplate(template: EventTemplateId, currency: CurrencyCode): EventBudgetState {
  const isPk = currency === "PKR";
  const mult = isPk ? 1 : currency === "INR" ? 0.3 : 1 / 280;
  const s = (pkr: number) => (isPk ? pkr : Math.round(pkr * mult));

  if (template === "pk-full") {
    return {
      version: 2,
      overallBudget: s(4_000_000),
      events: [
        { id: "ev-nikah", name: "Nikah / Engagement", date: "", brideGuests: 40, groomGuests: 40, sharedGuests: 20, perHeadRate: s(2200) },
        { id: "ev-mehndi", name: "Mehndi / Mayun", date: "", brideGuests: 90, groomGuests: 60, sharedGuests: 30, perHeadRate: s(2600) },
        { id: "ev-barat", name: "Barat", date: "", brideGuests: 160, groomGuests: 140, sharedGuests: 50, perHeadRate: s(3400) },
        { id: "ev-walima", name: "Walima", date: "", brideGuests: 120, groomGuests: 180, sharedGuests: 50, perHeadRate: s(3400) },
      ],
      lines: [
        { id: "l-1", eventId: "ev-nikah", name: "Venue & Mosque/Hall", planned: s(80_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-2", eventId: "ev-nikah", name: "Catering", planned: s(220_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-3", eventId: "ev-mehndi", name: "Marquee / Lawn", planned: s(180_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-4", eventId: "ev-mehndi", name: "Catering", planned: s(468_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-5", eventId: "ev-mehndi", name: "Decor & Genda Stage", planned: s(140_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-6", eventId: "ev-barat", name: "Marquee / Banquet Hall", planned: s(320_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-7", eventId: "ev-barat", name: "Catering", planned: s(1_190_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-8", eventId: "ev-barat", name: "Attire & Jewellery", planned: s(450_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-9", eventId: "ev-barat", name: "Photography & Video", planned: s(220_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-10", eventId: "ev-walima", name: "Catering", planned: s(1_190_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-11", eventId: "ev-walima", name: "Venue & Decor", planned: s(260_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      ],
      allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
    };
  }

  if (template === "pk-compact") {
    return {
      version: 2,
      overallBudget: s(1_800_000),
      events: [
        { id: "ev-nikah", name: "Nikah", date: "", brideGuests: 40, groomGuests: 40, sharedGuests: 20, perHeadRate: s(2000) },
        { id: "ev-walima", name: "Walima", date: "", brideGuests: 100, groomGuests: 120, sharedGuests: 30, perHeadRate: s(2800) },
      ],
      lines: [
        { id: "l-1", eventId: "ev-nikah", name: "Catering", planned: s(200_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-2", eventId: "ev-nikah", name: "Nikah Khwan & Setup", planned: s(60_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-3", eventId: "ev-walima", name: "Venue", planned: s(220_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-4", eventId: "ev-walima", name: "Catering", planned: s(700_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-5", eventId: "ev-walima", name: "Attire & Jewellery", planned: s(320_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-6", eventId: "ev-walima", name: "Photography", planned: s(120_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      ],
      allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
    };
  }

  if (template === "generic-wedding") {
    return {
      version: 2,
      overallBudget: isPk ? 3_000_000 : s(7_000_000),
      events: [
        { id: "ev-ceremony", name: "Ceremony", date: "", brideGuests: 60, groomGuests: 60, sharedGuests: 30, perHeadRate: s(1500) },
        { id: "ev-reception", name: "Reception", date: "", brideGuests: 70, groomGuests: 70, sharedGuests: 40, perHeadRate: s(4200) },
      ],
      lines: [
        { id: "l-1", eventId: "ev-ceremony", name: "Venue & Officiant", planned: s(250_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-2", eventId: "ev-ceremony", name: "Flowers & Decor", planned: s(180_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-3", eventId: "ev-reception", name: "Venue Rental", planned: s(600_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-4", eventId: "ev-reception", name: "Catering & Drinks", planned: s(756_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
        { id: "l-5", eventId: "ev-reception", name: "Photography & Music", planned: s(420_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
        { id: "l-6", eventId: "ev-reception", name: "Attire & Rings", planned: s(450_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      ],
      allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
    };
  }

  return {
    version: 2,
    overallBudget: s(500_000),
    events: [
      { id: "ev-main", name: "Main Event", date: "", brideGuests: 0, groomGuests: 0, sharedGuests: 80, perHeadRate: s(2000) },
    ],
    lines: [
      { id: "l-1", eventId: "ev-main", name: "Venue", planned: s(120_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      { id: "l-2", eventId: "ev-main", name: "Catering", planned: s(160_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "", linkedToCatering: true },
      { id: "l-3", eventId: "ev-main", name: "AV / Music / Decor", planned: s(90_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
      { id: "l-4", eventId: "ev-main", name: "Gifts & Misc", planned: s(40_000), actual: 0, advancePaid: 0, vendor: "", dueDate: "" },
    ],
    allocations: DEFAULT_ALLOCATIONS.map((a) => ({ ...a })),
  };
}

/* ============================================================================
 * MOVING HOME PRESETS & CHECKLIST
 * ========================================================================== */

export type HomeSizePreset = {
  id: string;
  label: string;
  volume: MoveVolumeInputs;
};

export const HOME_SIZE_PRESETS: HomeSizePreset[] = [
  {
    id: "studio",
    label: "Studio / 1 Room",
    volume: { bedrooms: 1, livingRooms: 0, kitchen: false, diningRoom: false, studyOrStore: 0, sofas: 0, beds: 1, wardrobes: 1, appliances: 1 },
  },
  {
    id: "2bed",
    label: "2-Bed Apartment",
    volume: { bedrooms: 2, livingRooms: 1, kitchen: true, diningRoom: false, studyOrStore: 0, sofas: 1, beds: 2, wardrobes: 2, appliances: 2 },
  },
  {
    id: "3bed",
    label: "3-Bed / 5 Marla House",
    volume: { bedrooms: 3, livingRooms: 1, kitchen: true, diningRoom: true, studyOrStore: 1, sofas: 2, beds: 3, wardrobes: 3, appliances: 4 },
  },
  {
    id: "5bed",
    label: "4–5 Bed / 1 Kanal House",
    volume: { bedrooms: 5, livingRooms: 2, kitchen: true, diningRoom: true, studyOrStore: 2, sofas: 3, beds: 5, wardrobes: 5, appliances: 6 },
  },
];

export type ChecklistPhase = {
  phase: string;
  tasks: Array<{ id: string; text: string }>;
};

export const MOVING_CHECKLIST: ChecklistPhase[] = [
  {
    phase: "8 weeks before",
    tasks: [
      { id: "chk-1", text: "Declutter rooms: sell, donate, or discard bulky unused items" },
      { id: "chk-2", text: "Gather 2–3 written quotes from movers / transport owners" },
      { id: "chk-3", text: "Check building / society move-in NOC or elevator booking rules" },
    ],
  },
  {
    phase: "4 weeks before",
    tasks: [
      { id: "chk-4", text: "Book moving truck / company and confirm loading hours" },
      { id: "chk-5", text: "Order packing boxes, heavy tape, bubble wrap and markers" },
      { id: "chk-6", text: "Schedule internet / fibre transfer and utility meter readings" },
    ],
  },
  {
    phase: "2 weeks before",
    tasks: [
      { id: "chk-7", text: "Pack off-season clothes, books, spare crockery and decor" },
      { id: "chk-8", text: "Label every box with destination room + contents on two sides" },
      { id: "chk-9", text: "Arrange AC uninstallation, geyser / RO filter disconnection if needed" },
    ],
  },
  {
    phase: "1 week before",
    tasks: [
      { id: "chk-10", text: "Defrost fridge/freezer 24–48 hours before shifting" },
      { id: "chk-11", text: "Keep valuables, jewellery, passports and cash in personal carry bags" },
      { id: "chk-12", text: "Confirm truck driver phone number, route and parking clearance" },
    ],
  },
  {
    phase: "Moving day",
    tasks: [
      { id: "chk-13", text: "Pack an overnight essentials box (chargers, meds, kettle, linens)" },
      { id: "chk-14", text: "Take final electricity, gas and water meter photos before handing over keys" },
      { id: "chk-15", text: "Walk through empty rooms, closets and terrace before locking up" },
    ],
  },
];

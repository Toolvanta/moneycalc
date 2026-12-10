import { pageMetadata, type Faq } from "#shared/seo";
import { ToolPage, type Step } from "#shared/ui";
import { site } from "../../site.config";
import { Tool } from "./Tool";

const SLUG = "fuel-trip-cost-calculator";
export const metadata = pageMetadata(site, SLUG);

const STEPS: Step[] = [
  {
    title: "Set travellers, days, nights or load a preset",
    text: "Enter group size and trip length, or click a quick preset such as Northern Areas Road Trip, Umrah Trip or City Break.",
  },
  {
    title: "Add driving & flight/train legs",
    text: "Combine multiple transport legs—road drives (distance ÷ economy × fuel price + tolls) and per-person flights, buses or trains.",
  },
  {
    title: "Enter accommodation, food & custom items",
    text: "Fill in room rates, daily food per person, activities and any custom items tagged as Shared (split equally) or Per-Person.",
  },
  {
    title: "Convert foreign currency & track actuals",
    text: "Turn on foreign currency conversion for trips abroad, enable Budget vs Actual mode to log real spending, and export CSV or copy a group summary.",
  },
];

const FAQS: Faq[] = [
  {
    q: "How do I calculate the fuel cost of a road trip?",
    a: "Use the formula: Fuel Cost = (Total Distance in km ÷ Fuel Economy in km/L) × Fuel Price per litre. For example, a 1,350 km round trip to Hunza in a car averaging 12 km/L at Rs 260/L uses 112.5 litres and costs Rs 29,250, plus motorway or mountain tolls.",
  },
  {
    q: "How much should I budget per day for travel?",
    a: "For domestic road trips in Pakistan, budget-to-midrange travellers typically spend Rs 7,000–15,000 per person per day (shared hotel room, three meals, fuel share and sightseeing). For international city breaks or Umrah, daily costs depend heavily on hotel distance and season—use the foreign currency toggle to model SAR, AED, USD or EUR rates accurately.",
  },
  {
    q: "How do I split trip costs between friends?",
    a: "Separate shared group costs (fuel, tolls, hotel rooms, jeep hire) from individual costs (flight tickets, personal meals or shopping). Divide the shared pool by the number of travellers, add each person's direct costs, and settle up who paid what using our sister Bill Splitter tool.",
  },
  {
    q: "How do I budget for a trip abroad?",
    a: "Enable 'Foreign trip currency conversion', enter the foreign currency code (such as SAR, USD or THB) and your bank/exchange rate, then tick which items (hotels, food, local trains) are priced in foreign currency. Everything converts automatically into your home currency while showing both totals.",
  },
  {
    q: "What costs do people forget when planning a trip?",
    a: "Commonly overlooked expenses include airport/station transfers, visa & travel insurance fees, motorway tolls and parking, local jeep or excursion surcharges, SIM/roaming data, tips and a 10%–15% buffer for weather delays or peak-season rate hikes.",
  },
];

const ABOUT = (
  <>
    <h2>How to Build an Accurate Trip Budget</h2>
    <p>
      Good travel budgets group expenses by <strong>how they scale</strong> rather than guessing one
      lump sum. In this planner, every cost falls into one of three scaling rules:
    </p>
    <ul>
      <li>
        <strong>Per-night / per-room:</strong> <code>Room Rate × Rooms × Nights</code> (stays shared
        across roommates).
      </li>
      <li>
        <strong>Per-person / per-day:</strong> <code>Food per Person × Travellers × Days</code> plus
        per-person flight/train tickets and visas.
      </li>
      <li>
        <strong>Distance-based driving legs:</strong>{" "}
        <code>(Distance ÷ Fuel Economy) × Fuel Price + Tolls</code>. Add multiple legs if you fly to
        a city and rent a car locally.
      </li>
    </ul>

    <h3>Worked Examples: Domestic Road Trip vs Foreign Trip</h3>
    <p>
      <strong>Northern Areas Road Trip (PKR):</strong> 4 friends travelling 1,350 km over 5 days / 4
      nights in one car (12 km/L, Rs 260/L, Rs 6,000 tolls), 2 rooms at Rs 14,000/night (Rs 112,000),
      food at Rs 3,000/person/day (Rs 60,000), plus Rs 25,000 activities and Rs 18,000 local jeep hire
      totals <strong>Rs 250,250</strong>—or roughly <strong>Rs 62,563 per person</strong>.
    </p>
    <p>
      <strong>Umrah or Foreign Trip (Multi-Currency):</strong> Book flights and visa fees in PKR while
      entering Makkah/Madinah hotels, Haramain train tickets and daily meals in SAR at your exchange
      rate (e.g. 1 SAR = 74 PKR). You immediately see the true PKR total without manual spreadsheet
      conversions.
    </p>

    <h3>Settling Up After the Trip</h3>
    <p>
      Switch on <strong>Budget vs Actual tracking mode</strong> while travelling—your numbers stay
      saved locally in your browser. Once you return, copy the shared pool breakdown or open{" "}
      <a href="/trip-bill-splitter/">Trip bill splitter</a>{" "}
      to calculate the minimum transfers needed between friends.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={STEPS} faqs={FAQS} about={ABOUT}>
      <Tool />
    </ToolPage>
  );
}

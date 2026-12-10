import { pageMetadata, type Faq } from "#shared/seo";
import { ToolPage, type Step } from "#shared/ui";
import { site } from "../../site.config";
import { Tool } from "./Tool";

const SLUG = "wedding-budget-planner";
export const metadata = pageMetadata(site, SLUG);

const STEPS: Step[] = [
  {
    title: "Choose a Pakistan wedding or custom event template",
    text: "Start with Mehndi, Barat, Walima, Nikah, or generic event functions and set your overall target budget and currency.",
  },
  {
    title: "Enter Bride & Groom guest counts and per-head catering",
    text: "Calculate function catering automatically from guest counts × per-head rate, and test suggested category % allocations.",
  },
  {
    title: "Track vendor quotes, advance deposits, and due dates",
    text: "Record planned vs actual spend, vendor names, advances paid, balance due, due dates, and explicit refund adjustments.",
  },
  {
    title: "Export payment schedule ICS reminders or JSON backup",
    text: "Inspect event and category charts, download vendor due-date calendar (.ics) reminders, or save full JSON/CSV backups locally.",
  },
];

const FAQS: Faq[] = [
  {
    q: "How much does a wedding cost in Pakistan?",
    a: "A multi-event Pakistan wedding (Mehndi, Barat, Walima) varies hugely by city, guest count, and marquee/hotel tier—commonly driven 45%–55% by venue and per-head catering alone, followed by outfits/jewellery, photography, decor, and gifts/jahez.",
  },
  {
    q: "How should I split a wedding budget by category?",
    a: "A balanced rule-of-thumb split allocates ~45%–50% to venue & catering, ~15%–20% to attire & jewellery/grooming, ~10%–12% to decor & stage, ~8%–10% to photography/video, ~5% to invites/favors/transport, and keeps 5%–10% as an emergency contingency buffer.",
  },
  {
    q: "How do I calculate catering per head?",
    a: "Add confirmed Bride-side and Groom-side guest counts (plus ~5%–10% extra buffer seats where customary) and multiply by the marquee/caterer per-head menu quote plus applicable provincial sales tax and hall service charges.",
  },
  {
    q: "How do I track vendor advances and balances?",
    a: "Enter each vendor's agreed total cost alongside the token advance paid and remaining balance due date. Use the payment schedule table and export .ics calendar reminders so no final settlement date is missed.",
  },
  {
    q: "How can we reduce wedding costs?",
    a: "Trimming guest list size cuts marquee and per-head catering costs directly; combining Nikah + Barat or hosting daytime/winter off-peak functions lowers hall minimums; and locking fixed-menu contracts early avoids seasonal price escalation.",
  },
];

const ABOUT = (
  <>
    <h2>Multi-Event Wedding Budgeting, Per-Head Math &amp; Vendor Cash Flow</h2>
    <p>
      Weddings and major family celebrations rarely happen as a single invoice—they span several functions (such as Nikah, Mehndi, Barat, and Walima or a multi-day reception), dozens of independent vendors, staged advance deposits, and last-minute guest count changes.
    </p>

    <h3>Per-Head Catering &amp; Category Allocation Guide</h3>
    <p>
      Because venue rental and per-head catering scale linearly with attendance (<code>(BrideGuests + GroomGuests) × PerHeadRate</code>), confirming realistic guest counts before booking halls prevents sudden 20%–30% budget overruns.
    </p>
    <table>
      <thead>
        <tr>
          <th>Category</th>
          <th>Typical Share</th>
          <th>Main Cost Drivers</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Venue &amp; Catering</td><td>45%–50%</td><td>Guest count, menu dishes, provincial GST</td></tr>
        <tr><td>Attire &amp; Grooming</td><td>15%–20%</td><td>Bridal/groom outfits, makeup, accessories</td></tr>
        <tr><td>Decor &amp; Media</td><td>15%–20%</td><td>Stage florals, lighting, photo/cinematography</td></tr>
        <tr><td>Contingency Buffer</td><td>5%–10%</td><td>Extra tables, transport, tips, generator backup</td></tr>
      </tbody>
    </table>

    <h3>Saving &amp; Splitting Costs</h3>
    <p>
      Need to build a sinking fund ahead of event dates? Schedule monthly targets in <a href="/savings-goal-planner/">Savings goal planner</a>, or split shared event bills cleanly with family members on <a href="/trip-bill-splitter/">Trip bill splitter</a>.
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

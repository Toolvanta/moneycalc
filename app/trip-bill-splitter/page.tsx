import type { Faq } from "#shared/seo";
import { pageMetadata } from "#shared/seo";
import { ToolPage, type Step } from "#shared/ui";
import { site } from "../../site.config";
import { Tool } from "./Tool";

const SLUG = "trip-bill-splitter";
export const metadata = pageMetadata(site, SLUG);

const STEPS: Step[] = [
  {
    title: "Add people or load a saved group",
    text: "Pick an existing group (Trip, Shared Flat, Office Lunch) or create a new one. Your groups save automatically in your browser.",
  },
  {
    title: "Log each expense & split method",
    text: "Choose who paid, currency, and how to divide the bill: equal, by shares, by percentage, exact amounts, or itemised with tax and tip.",
  },
  {
    title: "Mark settlements or partial payments",
    text: "Tick off suggested transfers as friends pay you back, or log partial cash/bank transfers to update remaining balances.",
  },
  {
    title: "Share a WhatsApp summary or link",
    text: "Copy a clean WhatsApp-ready breakdown, export CSV, or explicitly generate a URL-hash share link when you want to send the group state.",
  },
];

const FAQS: Faq[] = [
  {
    q: "How do I split a bill unevenly between friends?",
    a: "Change the expense split method from Equal to Shares (e.g., 2 shares for a couple and 1 for a solo traveller), Percentages (must sum to 100%), Exact amounts, or Itemised so each person only pays for the dishes they ordered.",
  },
  {
    q: "How does settle up work with the fewest payments?",
    a: "Instead of settling every expense one by one, the tool sums each person's total paid minus total fair share into a single net balance, then greedily matches the biggest debtor to the biggest creditor. A group of N people never needs more than N − 1 transfers.",
  },
  {
    q: "How should tax and tip be shared on an itemised receipt?",
    a: "Tax and service charge/tip should be split proportionally to each person's pre-tax food and drink total, not divided equally. If Ali ordered Rs 2,000 and Sara ordered Rs 1,000, Ali pays two-thirds of the tax and tip and Sara pays one-third.",
  },
  {
    q: "Can I save a group for a trip and come back later?",
    a: "Yes. Every group (including people, expenses, exchange rates, and recorded payments) is saved automatically in your browser's localStorage, and you can also save named snapshots to history.",
  },
  {
    q: "How do I split costs in different currencies?",
    a: "Open Multi-currency trip rates, enter your exchange rate against the group's base currency (for example, 1 USD = 278 PKR), and select that currency on any foreign-currency expense. Everything converts into base-currency cents before settling up.",
  },
];

const ABOUT = (
  <>
    <h2>How Fair Bill Splitting &amp; Minimum-Transfer Settle-Up Works</h2>
    <p>
      On trips, shared flats, and group dinners, paying back every single receipt individually creates dozens of tiny
      transfers. Netting balances first and settling once at the end cuts paperwork dramatically while keeping every
      paisa or cent exact.
    </p>
    <h3>The Integer-Cents &amp; Settle-Up Algorithm</h3>
    <ol>
      <li>
        <strong>Convert to integer cents:</strong> Every expense is converted to base-currency cents (using your entered
        FX rate when needed) so floating-point rounding drift like <code>0.1 + 0.2 = 0.30000000000000004</code> never
        happens.
      </li>
      <li>
        <strong>Largest-remainder allocation:</strong> When Rs 100 splits 3 ways or an itemised tip is applied
        proportionally, any leftover odd cents are distributed one cent at a time to the largest fractional remainders so
        shares always sum strictly to the total bill.
      </li>
      <li>
        <strong>Greedy debt simplification:</strong> Each person&apos;s net balance equals <code>Total Paid − Total Share</code>{" "}
        plus any recorded settlements. The algorithm repeatedly pairs the person who owes the most with the person owed
        the most, resolving the entire group in at most <code>N − 1</code> transfers.
      </li>
    </ol>
    <h3>Worked Trip Example</h3>
    <p>
      Suppose Ali, Sara, and Usman go on a weekend trip (base currency PKR):
    </p>
    <ul>
      <li>
        <strong>Hotel (USD 100, rate 278 = PKR 27,800):</strong> Paid by Ali, split by shares 2:1:1 (Ali 13,900; Sara
        6,950; Usman 6,950).
      </li>
      <li>
        <strong>Dinner (itemised):</strong> Paid by Sara — Pizza Rs 1,800 shared by Ali &amp; Usman (Rs 900 each),
        Steak Rs 1,200 for Sara only, plus 15% tax and 5% tip (+20% proportional = Rs 360, Rs 240, Rs 360 tax+tip).
      </li>
      <li>
        <strong>After netting:</strong> Instead of four separate reimbursements, the settle-up list produces just two
        transfers — and if Usman hands Ali Rs 5,000 cash midway through the trip, logging it as a partial payment
        updates the remaining transfers immediately.
      </li>
    </ul>
    <h3>Privacy Note on Share Links</h3>
    <p>
      Because trip splits contain real names and amounts, nothing is stored in the URL automatically. A shareable{" "}
      <code>#s=...</code> hash link is created only when you explicitly click <strong>Create share link</strong>, and it
      still runs 100% locally in your browser.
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

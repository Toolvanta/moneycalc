import { pageMetadata, type Faq } from "#shared/seo";
import { ToolPage, type Step } from "#shared/ui";
import { site } from "../../site.config";
import { Tool } from "./Tool";

const SLUG = "savings-goal-planner";
export const metadata = pageMetadata(site, SLUG);

const STEPS: Step[] = [
  {
    title: "Pick Find Monthly Saving or How Long Will It Take",
    text: "Solve the exact monthly contribution for a target deadline, or enter what you can save per month to find your completion date.",
  },
  {
    title: "Enter target amount, timeline or month, and current savings",
    text: "Pick either a number of months or a calendar target month, and credit whatever cash or fund balance you already have set aside.",
  },
  {
    title: "Add expected return and optional goal inflation",
    text: "Enable start-of-month deposits or inflation adjustment if your purchase price—such as a wedding, car, or Umrah—is rising each year.",
  },
  {
    title: "Download CSV schedule or combine multiple family goals",
    text: "Export your month-by-month balance table or add several goals at the bottom to calculate one combined monthly savings budget.",
  },
];

const FAQS: Faq[] = [
  {
    q: "How much should I save each month to reach my goal?",
    a: "Subtract the future value of what you have already saved from your target amount, then divide by the monthly annuity factor at your expected return. If your goal earns 0% (cash), monthly saving is simply (Target − Current Savings) ÷ Months.",
  },
  {
    q: "How long will it take to save a set amount?",
    a: "Switch to the 'How Long Will It Take?' tab and enter your affordable monthly deposit. With positive returns, compounding accelerates progress in later months using the logarithmic annuity formula n = ln((T·i + D)/(C·i + D)) / ln(1 + i).",
  },
  {
    q: "Should I account for inflation in my goal?",
    a: "Yes for goals more than 12–18 months away. Cars, electronics, home down payments, and travel packages rise in nominal price over time, so inflating today's estimate ensures you do not fall short when purchase day arrives.",
  },
  {
    q: "Where should short-term savings be kept?",
    a: "Money needed within 1 to 3 years belongs in capital-preserving vehicles such as high-yield savings accounts, money-market mutual funds, Islamic cash funds, or short-term TDRs rather than volatile stocks.",
  },
  {
    q: "How do I save for several goals at once?",
    a: "Assign each goal its own deadline and funding bucket, check the combined monthly requirement in the Multiple Goals Planner below, and automate separate sub-accounts or funds so emergency reserves are never raided for discretionary targets.",
  },
];

const ABOUT = (
  <>
    <h2>Sinking Fund Math: Solving Monthly Deposits &amp; Target Dates</h2>
    <p>
      Turning a big purchase or life milestone into a calm monthly habit requires matching your timeline, expected yield, and price inflation. Using exact monthly effective returns (<code>(1 + annual)^(1/12) − 1</code>) rather than rough yearly averages avoids surprises when your target month arrives.
    </p>

    <h3>Core Sinking-Fund Formulas</h3>
    <ul>
      <li><strong>Future Value of Current Savings:</strong> <code>FV₀ = C × (1 + i)^n</code></li>
      <li><strong>Monthly Deposit Needed (end of month):</strong> <code>D = (Target − FV₀) × i / ((1 + i)^n − 1)</code> (or <code>D / (1 + i)</code> for start-of-month deposits)</li>
      <li><strong>Months Needed for Fixed Deposit D:</strong> <code>n = ln((Target·i + D) / (C·i + D)) / ln(1 + i)</code></li>
    </ul>

    <h3>Worked Pakistan Goal Examples (at 8% net annual return)</h3>
    <table>
      <thead>
        <tr>
          <th>Goal Example</th>
          <th>Target (PKR)</th>
          <th>Timeline</th>
          <th>Monthly Saving (from 0)</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>6-Month Emergency Buffer</td><td>600,000</td><td>18 months</td><td>~31,450 / mo</td></tr>
        <tr><td>Family Umrah / Hajj Fund</td><td>800,000</td><td>24 months</td><td>~30,850 / mo</td></tr>
        <tr><td>Car / House Down Payment</td><td>1,500,000</td><td>36 months</td><td>~37,050 / mo</td></tr>
      </tbody>
    </table>

    <h3>Combining Priorities Without Stress</h3>
    <p>
      Running several sinking funds side-by-side keeps monthly cash flow honest. When combined deposits exceed your monthly surplus in the <a href="/monthly-household-budget-planner/">Monthly household budget planner</a>, extend lower-priority timelines or split deposits sequentially after funding emergencies first. To see what your target will cost in future rupees, use the <a href="/inflation-impact-calculator-pkr/">Inflation impact calculator</a>.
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

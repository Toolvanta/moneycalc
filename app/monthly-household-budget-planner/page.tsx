import { pageMetadata, type Faq } from "#shared/seo";
import { ToolPage, type Step } from "#shared/ui";
import { site } from "../../site.config";
import { Tool } from "./Tool";

const SLUG = "monthly-household-budget-planner";
export const metadata = pageMetadata(site, SLUG);

const STEPS: Step[] = [
  {
    title: "Enter household income",
    text: "Add one or more earners with monthly, bi-weekly, weekly or yearly pay so the calculator finds your true monthly take-home budget.",
  },
  {
    title: "Pick a budget rule or adjust sliders",
    text: "Choose 50/30/20, 70/20/10, 60/20/20 or 80/20, drag the auto-balancing sliders or enter exact custom percentages that add up to 100%.",
  },
  {
    title: "List expenses or enter totals",
    text: "Add real bills like rent, groceries, school fees and committee/BC instalments tagged as Needs, Wants or Savings, or switch to quick totals.",
  },
  {
    title: "Review gaps and export",
    text: "Check the target-vs-actual gap bars and donut chart, turn on zero-based mode if desired or print your plan.",
  },
];

const FAQS: Faq[] = [
  {
    q: "What is the 50/30/20 rule?",
    a: "The 50/30/20 budget rule splits your after-tax take-home income into three buckets: 50% for essential Needs (housing, groceries, utilities, transport, school fees, minimum debt payments), 30% for flexible Wants (dining out, shopping, hobbies, travel), and 20% for Savings & extra debt repayment.",
  },
  {
    q: "Does 50/30/20 work on a low or tight income?",
    a: "In cities with high rent or rising food and utility costs, essentials often exceed 50%. Use the 60/20/20 or 70/20/10 presets—or move the sliders to 75/15/10—so your plan reflects real bills while protecting at least a small automatic savings habit.",
  },
  {
    q: "Are loan payments needs or savings?",
    a: "Required minimum monthly instalments on a car loan, home finance or credit card belong in Needs because missing them triggers fees or default. Any extra principal payment above the minimum counts in the Savings & debt bucket because it builds net worth.",
  },
  {
    q: "What other budget rules can I use?",
    a: "Popular alternatives include 70/20/10 for higher fixed living costs, 60/20/20 when essentials take 60%, the simple 80/20 rule (pay yourself 20% first and spend 80% freely), and zero-based budgeting where every single rupee of income is assigned to a line item until the unassigned remainder is zero.",
  },
  {
    q: "How do I budget with an irregular or freelance income?",
    a: "Calculate your baseline monthly budget using your lowest reliable monthly income from the past 6 to 12 months—or convert an annual total by selecting the Yearly pay frequency. Keep high-month surplus in a buffer account so lean months stay covered.",
  },
];

const ABOUT = (
  <>
    <h2>How the 50/30/20 Budget Rule Works</h2>
    <p>
      Popularised by Elizabeth Warren and Amelia Warren Tyagi, the <strong>50/30/20 rule</strong> turns messy
      spreadsheets into three clear guardrails built around your <em>take-home</em> (after-tax) pay:
    </p>
    <ul>
      <li>
        <strong>50% Needs:</strong> Expenses you cannot skip without hurting health, housing or work—rent or mortgage,
        groceries, electricity and gas bills, internet, school fees, medicines, transport and minimum loan payments.
      </li>
      <li>
        <strong>30% Wants:</strong> Lifestyle choices you could trim in a tight month—eating out, streaming apps, new
        clothes beyond basics, family outings and gifts.
      </li>
      <li>
        <strong>20% Savings &amp; Debt Payoff:</strong> Emergency fund deposits, mutual funds, pension/provident top-ups,
        committee (BC) savings turns and extra payments that wipe out high-interest debt faster.
      </li>
    </ul>

    <h3>Worked Household Example (PKR 150,000 / month)</h3>
    <p>
      Suppose a household brings home <strong>Rs 150,000</strong> per month across salary and side income. Under a
      standard 50/30/20 split, the monthly targets are <strong>Rs 75,000 for Needs</strong>,{" "}
      <strong>Rs 45,000 for Wants</strong>, and <strong>Rs 30,000 for Savings</strong>.
    </p>
    <p>
      Once real bills are listed—say Rs 45,000 rent, Rs 24,000 groceries, Rs 14,000 utilities and Rs 12,000 school fees—actual
      Needs total <strong>Rs 95,000 (63.3%)</strong>. Instead of abandoning budgeting, switch the preset to{" "}
      <strong>60/20/20</strong> or <strong>70/20/10</strong> and trim Wants to Rs 25,000 so Savings still stays above
      Rs 30,000.
    </p>

    <h3>Line-Item &amp; Zero-Based Budgeting</h3>
    <p>
      Percentages give you the big picture, while line items show where money leaks. Use the{" "}
      <strong>Line-item budget</strong> tab to list every recurring bill and toggle <strong>Zero-based mode</strong> if
      you want every rupee assigned a job. When your line items look realistic, print the plan or export it as CSV.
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

import { pageMetadata, type Faq } from "#shared/seo";
import { ToolPage, type Step } from "#shared/ui";
import { site } from "../../site.config";
import { Tool } from "./Tool";

const SLUG = "inflation-impact-calculator-pkr";
export const metadata = pageMetadata(site, SLUG);

const STEPS: Step[] = [
  {
    title: "Enter today's amount, inflation rate, and horizon",
    text: "See what an item costing that amount today will cost in the future, and how much idle cash loses in purchasing power.",
  },
  {
    title: "Compare 5%, 10%, and 15% inflation curves",
    text: "Use the multi-rate scenario chart and table to test persistent moderate vs elevated inflation regimes.",
  },
  {
    title: "Switch to Historical CPI for Pakistan or US",
    text: "Compare actual Rupee or Dollar purchasing power between any two years from 1960 to 2025 using bundled World Bank and BLS CPI series.",
  },
  {
    title: "Check implied price inflation or PKR depreciation",
    text: "Measure real annualised inflation between two historical prices, or model how annual rupee depreciation affects USD purchasing power.",
  },
];

const FAQS: Faq[] = [
  {
    q: "What is Rs 1,000 from 2010 worth today?",
    a: "Switch to the Historical CPI (PK & US) tab and enter Rs 1,000 from 2010 to 2024 or 2025. Because Pakistan experienced significant cumulative consumer price inflation over that decade—especially during 2022–2024—you would need several times Rs 1,000 today to buy the same household basket.",
  },
  {
    q: "How is the inflation rate calculated?",
    a: "Annual inflation is measured as the percentage change in the Consumer Price Index (CPI) between two periods: ((CPI_end / CPI_start) − 1) × 100. Multi-year average annual inflation is computed as the geometric CAGR: ((Price_now / Price_then)^(1/Years) − 1) × 100.",
  },
  {
    q: "How does inflation reduce my savings?",
    a: "Money sitting at 0% return keeps the same face value, while goods become more expensive each year. At 10% inflation, purchasing power drops to roughly 1 / 1.10^10 = 38.6% over ten years—so real returns equal investment return minus inflation (via the Fisher equation).",
  },
  {
    q: "What is the average inflation rate in Pakistan?",
    a: "Pakistan's historical CPI inflation has commonly ranged in high single digits (~7%–10% long-run average), with occasional macro spikes exceeding 20%–29% such as FY23–FY24 before moderating again. Using 8%–10% is a common baseline for multi-decade rupee planning.",
  },
  {
    q: "What is the difference between CPI and core inflation?",
    a: "Headline CPI tracks a broad household basket including volatile food and energy items. Core inflation strips out food and energy to capture underlying persistent price pressures across housing, services, education, and manufactured goods.",
  },
];

const ABOUT = (
  <>
    <h2>Compounding Inflation, CPI Indexing &amp; Currency Buying Power</h2>
    <p>
      Inflation erodes money quietly because price increases compound on top of previous years&apos; prices. Knowing both what future expenses will cost in nominal terms and what past amounts correspond to in historical CPI prevents underestimating long-term savings goals.
    </p>

    <h3>Core Inflation Mathematics</h3>
    <ul>
      <li><strong>Future Cost:</strong> <code>Amount × (1 + rate / 100)^years</code></li>
      <li><strong>Buying Power Today:</strong> <code>Amount / (1 + rate / 100)^years</code></li>
      <li><strong>Historical CPI Conversion:</strong> <code>Amount × (CPI_toYear / CPI_fromYear)</code></li>
    </ul>

    <h3>CPI Data Sources, Attribution &amp; Limits</h3>
    <p>
      The Historical CPI explorer bundles two offline annual series inside your browser (~4 KB, zero external calls at runtime): Pakistan annual Consumer Price Index sourced from <strong>World Bank Open Data (<code>FP.CPI.TOTL</code>, CC BY 4.0 license)</strong> and United States <strong>CPI-U from the U.S. Bureau of Labor Statistics (public domain)</strong>, covering 1960 through 2025. CPI reflects a national average urban/rural consumer basket—your personal inflation rate may run higher if household spending leans heavily toward private education, healthcare, or imported electronics.
    </p>

    <h3>Connecting Inflation to Pay Raises &amp; Savings</h3>
    <p>
      If your salary rises by 8% in a year when CPI rises by 12%, real pay shrinks. Compare nominal raises with real purchasing power, and plan monthly targets with the <a href="/savings-goal-planner/">Savings goal planner</a>.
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

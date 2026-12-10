import type { SiteConfig } from "#shared/seo";

// Project #15 · Money & Business · local: http://localhost:4185
// Set ready: true on a tool once it is built; only ready tools go in the menu and sitemap.
export const site: SiteConfig = {
  name: "Money Planner",
  tagline: "Plan every rupee of family life, from the light bill to the wedding, privately in your browser.",
  description:
    "Free household money tools for Pakistani families: budget, bills, wedding and trip planning, Zakat, gold in tola and savings goals. Private, in browser.",
  url: "https://toolvanta-moneycalc.netlify.app",
  theme: { accent: "#047857", accent2: "#7C5A0B", ink: "#1C2B24" },
  layout: "stacked",
  navGroups: [
    {
      label: "Bills & budgets",
      slugs: ["", "monthly-household-budget-planner", "rent-split-calculator", "trip-bill-splitter", "grocery-unit-price-comparer", "bike-installment-calculator"],
    },
    {
      label: "Goals & events",
      slugs: ["savings-goal-planner", "wedding-budget-planner", "fuel-trip-cost-calculator", "committee-bc-tracker", "inflation-impact-calculator-pkr"],
    },
    {
      label: "Islamic & gold",
      slugs: ["islamic-inheritance-calculator", "zakat-calculator", "gold-price-per-tola-calculator", "profit-sharing-calculator-for-partners", "cheque-amount-in-words"],
    },
  ],
  tools: [
    {
      slug: "",
      name: "Electricity bill estimator",
      tagline: "Estimate this month's bill from your units",
      h1: "Electricity Bill Calculator for Pakistan",
      description:
        "Estimate your LESCO, IESCO or K-Electric bill from units used, with slab charges, taxes and a full breakdown. Free, private and runs in your browser.",
      intro:
        "Enter your units and distribution company to see an estimated bill line by line. It shows how close you are to the next slab and what that would cost. Tariffs come from a dated data file you can check.",
      keywords: ["electricity bill calculator pakistan", "lesco bill calculator", "k electric bill calculator", "iesco bill estimate", "units to bill calculator"],
      related: ["monthly-household-budget-planner", "inflation-impact-calculator-pkr", "savings-goal-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "islamic-inheritance-calculator",
      name: "Islamic inheritance calculator",
      tagline: "See each heir's share with the rule behind it",
      h1: "Islamic Inheritance Calculator",
      description:
        "See each heir's Islamic inheritance share as a fraction, percent and rupee amount, with the rule that applies. Free, private, runs in your browser.",
      intro:
        "Enter the estate and the surviving relatives to see each heir's share. Every share shows its fraction and the rule behind it. It is arithmetic help to discuss with a scholar, not a fatwa.",
      keywords: ["islamic inheritance calculator", "wirasat calculator", "inheritance share of daughter in islam", "mirath calculator", "hanafi inheritance shares"],
      related: ["zakat-calculator", "gold-price-per-tola-calculator", "profit-sharing-calculator-for-partners"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "rent-split-calculator",
      name: "Rent split calculator",
      tagline: "Split shared rent fairly by room",
      h1: "Rent Split Calculator by Room Size",
      description:
        "Split rent fairly by room size, attached bath and other features, then share utilities. Copy a WhatsApp summary for flatmates. Free, runs in browser.",
      intro:
        "Enter the rent and each room's size and features to get a fair share per person. Bills can be split equally or by person. The reasoning is shown so nobody feels cheated.",
      keywords: ["rent split calculator", "split rent by room size", "fair rent calculator roommates", "shared flat rent split"],
      related: ["trip-bill-splitter", "monthly-household-budget-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "trip-bill-splitter",
      title: "Trip Bill Splitter and Settle Up - Money Planner",
      name: "Trip bill splitter",
      tagline: "Settle group expenses in the fewest payments",
      h1: "Trip Bill Splitter and Settle Up",
      description:
        "Split trip and group expenses equally, by shares or by item with tax and tip, then settle up in the fewest payments. Free, private, runs in your browser.",
      intro:
        "Add who paid for what, choose how each bill is split, and see who owes whom in the fewest transfers. Works with several currencies. Share the result on WhatsApp.",
      keywords: ["bill splitter", "split expenses with friends", "settle up calculator", "trip expense splitter", "itemised bill split"],
      related: ["fuel-trip-cost-calculator", "rent-split-calculator", "wedding-budget-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "wedding-budget-planner",
      title: "Wedding Budget Planner: Mehndi, Barat, Walima - Planner",
      name: "Wedding budget planner",
      tagline: "Plan Mehndi, Barat and Walima costs",
      h1: "Wedding Budget Planner for Mehndi, Barat and Walima",
      description:
        "Plan Mehndi, Barat and Walima costs by guest count, split the budget by category and track vendor advances and balances due. Free and private online.",
      intro:
        "Set a target, add events and guest counts, and see catering, venue and other costs per function. Track advances paid to vendors and what is still due. Export a payment calendar.",
      keywords: ["wedding budget calculator pakistan", "mehndi barat walima budget", "catering per head calculator", "wedding expense planner"],
      related: ["trip-bill-splitter", "savings-goal-planner", "monthly-household-budget-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "fuel-trip-cost-calculator",
      title: "Trip Cost Calculator: Fuel and Budget - Money Planner",
      name: "Fuel trip cost calculator",
      tagline: "Budget a road trip per person",
      h1: "Trip Cost Calculator for Fuel and Travel Budget",
      description:
        "Work out fuel cost from distance, km per litre and petrol price, then add hotel, food and tolls for a per-person trip budget. Free, runs in your browser.",
      intro:
        "Add driving and flight legs, hotel nights and food to see the total trip cost and the cost per person. Prices are the ones you type, so they match your trip.",
      keywords: ["trip cost calculator", "petrol cost calculator for trip", "fuel cost per km pakistan", "northern areas trip budget", "umrah trip budget"],
      related: ["trip-bill-splitter", "wedding-budget-planner", "monthly-household-budget-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "grocery-unit-price-comparer",
      title: "Unit Price Comparison Calculator - Money Planner",
      name: "Grocery unit-price comparer",
      tagline: "Find the cheaper pack per kg or litre",
      h1: "Grocery Unit Price Comparison",
      description:
        "Compare price per kg, litre or piece across pack sizes, multipacks and bonus offers to find the cheapest option. Includes seer and maund. Free, private.",
      intro:
        "Type each pack's price and size to see the price per kg, litre or wash. Bonus packs and multipacks are compared fairly. The best value row is marked.",
      keywords: ["unit price calculator", "price per kg calculator", "compare pack sizes", "best value pack calculator", "price per 100g"],
      related: ["monthly-household-budget-planner", "savings-goal-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "savings-goal-planner",
      title: "Savings Goal Calculator: Monthly Saving - Planner",
      name: "Savings goal planner",
      tagline: "Find your monthly saving",
      h1: "Savings Goal Calculator",
      description:
        "Find how much to save each month to reach a goal by a date, or how long your monthly saving takes, with returns and inflation included. Free and private.",
      intro:
        "Enter a goal and a date to see the monthly saving needed, or a monthly amount to see when you get there. Returns and inflation are optional. Plan several goals together.",
      keywords: ["savings goal calculator", "monthly savings calculator", "how long to save", "target date savings planner"],
      related: ["monthly-household-budget-planner", "inflation-impact-calculator-pkr", "wedding-budget-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "bike-installment-calculator",
      name: "Bike installment calculator",
      tagline: "Compare dealer plans and the real yearly rate",
      h1: "Bike Installment Calculator",
      description:
        "Compare bike instalment plans by down payment, monthly instalment and months. See the extra you pay over cash and the real yearly rate. Free and private.",
      intro:
        "Enter the cash price and the dealer's plan to see the total you will pay and the extra over cash. Compare up to three plans side by side. The real yearly rate is worked out from your numbers.",
      keywords: ["bike installment calculator", "motorcycle installment plan pakistan", "70cc installment calculator", "bike lease markup calculator"],
      related: ["savings-goal-planner", "monthly-household-budget-planner", "committee-bc-tracker"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "profit-sharing-calculator-for-partners",
      name: "Profit-sharing calculator for partners",
      tagline: "Divide business profit between partners",
      h1: "Profit-Sharing Calculator for Partners",
      description:
        "Split business profit between partners by capital, time and work, with loss shared by capital. Print a statement for each partner. Free and private.",
      intro:
        "List partners, their capital and who works in the business, then enter the profit. Each partner's share and drawings are shown. Losses follow the capital ratio.",
      keywords: ["profit sharing calculator", "partnership profit ratio", "musharakah profit calculator", "profit sharing between partners"],
      related: ["islamic-inheritance-calculator", "zakat-calculator"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "inflation-impact-calculator-pkr",
      title: "Pakistan Inflation Calculator (PKR) - Money Planner",
      name: "Inflation impact calculator (PKR)",
      tagline: "See what rupees are worth over time",
      h1: "Pakistan Inflation Calculator",
      description:
        "See what rupees are worth over time with Pakistan CPI data from the World Bank, or project future prices at your own inflation rate. Free, runs in browser.",
      intro:
        "Find what an old amount is worth today, or what today's price may be in future. Historical results use Pakistan CPI from the World Bank. The source and end year are shown.",
      keywords: ["pakistan inflation calculator", "value of rupee over time", "cpi calculator pakistan", "inflation calculator pkr"],
      related: ["savings-goal-planner", "monthly-household-budget-planner", "gold-price-per-tola-calculator"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "zakat-calculator",
      name: "Zakat calculator",
      tagline: "Check the nisab and the Zakat due",
      h1: "Zakat Calculator",
      description:
        "Work out Zakat on gold, silver, cash and business stock in tola or grams, check the nisab with today's rate and print a record. Free, private, in browser.",
      intro:
        "Enter your gold, silver, cash and business stock with today's rates to see if Zakat is due and how much. The nisab basis and its source are shown. Nothing is saved unless you ask.",
      keywords: ["zakat calculator pakistan", "zakat on gold calculator", "nisab calculator", "zakat on savings", "zakat calculator in tola"],
      related: ["gold-price-per-tola-calculator", "islamic-inheritance-calculator", "savings-goal-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "committee-bc-tracker",
      name: "Committee (BC) tracker",
      tagline: "Track who paid and whose turn it is",
      h1: "Committee (BC) Tracker",
      description:
        "Track a committee or BC: who has paid each month, whose turn it is and what is still due. Send WhatsApp reminders and print the sheet. Free and private.",
      intro:
        "Set up members, the monthly amount and the payout order. Tick payments each month and see who receives next. Everything stays on your phone.",
      keywords: ["committee calculator", "bc committee tracker", "rotating savings tracker", "committee payment sheet"],
      related: ["savings-goal-planner", "monthly-household-budget-planner", "bike-installment-calculator"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "cheque-amount-in-words",
      name: "Cheque amount in words",
      tagline: "Write any rupee amount in words",
      h1: "Cheque Amount in Words",
      description:
        "Turn any rupee amount into words for a cheque, in English with lakh and crore or in Urdu. Copy it or print a preview. Free and runs in your browser.",
      intro:
        "Type an amount to see it written in words the way Pakistani banks expect. Choose lakh and crore or million style. Urdu words are shown too.",
      keywords: ["amount in words", "number to words in rupees", "cheque amount in words pakistan", "amount in words urdu", "lakh in words"],
      related: ["monthly-household-budget-planner", "committee-bc-tracker"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "gold-price-per-tola-calculator",
      title: "Gold Price per Tola Calculator - Money Planner",
      name: "Gold price per tola calculator",
      tagline: "Convert tola and value your gold",
      h1: "Gold Price per Tola Calculator",
      description:
        "Convert tola, masha and ratti to grams and back, and estimate gold value from a rate per tola or per 10 grams. Free, private and runs in your browser.",
      intro:
        "Convert between tola, masha, ratti, grams and troy ounces. Enter today's rate to estimate value. Making charges and taxes are not included.",
      keywords: ["tola to gram", "gold price per tola calculator", "masha ratti to gram", "gold value calculator pakistan"],
      related: ["zakat-calculator", "inflation-impact-calculator-pkr"],
      lastModified: "2026-12-10",
      ready: true,
    },
    {
      slug: "monthly-household-budget-planner",
      title: "Monthly Household Budget Planner - Money Planner",
      name: "Monthly household budget planner",
      tagline: "Split income into needs, wants and savings",
      h1: "Monthly Household Budget Planner",
      description:
        "Split monthly income into needs, wants and savings with the 50/30/20 rule or your own split, list real expenses and spot overspending. Free and private.",
      intro:
        "Add every earner's income and your monthly expenses to see targets for needs, wants and savings. Over-spending shows straight away. Charts compare the plan with real spending.",
      keywords: ["monthly budget planner pakistan", "50 30 20 budget calculator", "household budget calculator", "needs wants savings"],
      related: ["savings-goal-planner", "inflation-impact-calculator-pkr", "wedding-budget-planner"],
      lastModified: "2026-12-10",
      ready: true,
    },
  ],
};

# Money Planner (toolvanta-moneycalc.netlify.app)

Money Planner is a set of free household money tools for Pakistani families and anyone who budgets in rupees: bills, trips, weddings, savings goals, gold, Zakat and inheritance. Everything runs in the browser, so salary figures, family budgets and gold holdings never leave the device. This README is the build prompt: an AI agent given only this file should be able to finish the site to a high standard.

## 1. Project at a glance

| Item | Detail |
|---|---|
| Folder | `.` (repo root) |
| Live URL | https://toolvanta-moneycalc.netlify.app |
| Category | D. Money & Business |
| Sister projects | Salary, HR and Work Tools (`apps/salarycalc`, toolvanta-salarycalc.netlify.app), Shop Calculators (`apps/shopcalc`, toolvanta-shopcalc.netlify.app) |
| Local dev port | 4185 (`npm run dev`, http://localhost:4185) |
| Tools ready | 8 of 16 finished, 8 coming soon |
| Audience 1: the household manager | Usually the person who keeps the monthly diary of expenses in a Lahore, Karachi or Faisalabad home. Works in PKR, thinks in lakh, pays LESCO or K-Electric bills, runs a committee (BC) with relatives and wants to know where the salary went by the 20th. |
| Audience 2: families planning a big event | Parents and siblings planning Mehndi, Barat and Walima, an Umrah trip or a Northern Areas road trip, who need a shared budget, vendor advances and a fair split of costs. |
| Audience 3: people with religious money questions | Someone working out Zakat before Ramadan, the value of jewellery in tola, or the shares of an estate after a death in the family. They need clear arithmetic and a clear "ask a scholar for your case" boundary. |
| Audience 4: savers and overseas earners | Young earners and overseas Pakistanis sending money home who want to see what inflation does to savings in rupees and how much to put aside each month for a goal. |
| One-line promise | Plan every rupee of family life, from the light bill to the wedding, privately in your browser. |

## 2. Prompt for the AI agent

You are building Money Planner, a free, browser-only website of household money tools at toolvanta-moneycalc.netlify.app. It is part of a monorepo of Next.js static-export sites on Netlify. The folder is `.` (repo root), and the shared packages are `@tools/ui`, `@tools/seo` and `@tools/core`.

**Product goal.** Give Pakistani families one trustworthy place to plan household money: estimate the electricity bill, run a monthly budget, plan a wedding or trip, split bills fairly, save towards a goal, value gold in tola, work out Zakat and see Islamic inheritance shares. Results must be correct, explained, printable and easy to share on WhatsApp.

**Users.** Household managers, families planning events, people preparing Zakat or settling an estate, and savers who think in PKR and lakh. Many use a mid-range Android phone on mobile data. Some prefer Urdu.

**Standard to beat.** The usual competitors are ad-heavy calculator portals with one input box and a single number, bank calculators that push a product, and spreadsheet templates shared on WhatsApp. Beat them on depth (breakdowns, schedules, charts), honesty (sources and "last checked" dates on every rate), privacy (nothing uploaded, no sign-in) and polish.

**Hard constraints.**

- Browser only: no server, no uploads, no database, no paid API, no live price feeds. Rates that change (tariffs, gold, nisab) are user-entered or come from one dated data file.
- Next.js static export (`output: "export"`). Page files stay server components; tools are client islands.
- English at the root plus 10 locales: es, pt, fr, de, ru, ar, ur, hi, id, zh, as described in section 6.
- Apply the visual identity in section 5 exactly: DM Serif Display and Geologica, brand `#047857`, the stacked layout and the coin-edge signature.
- Meet the technical SEO in section 7 and the on-page SEO in section 8.
- Meet the quality bar in section 9: no dashes, no stock phrases, no invented numbers, tested pure functions in `lib/`.
- Never invent tariff slabs, nisab values or rates. Where a rate is needed, ship a data file field marked "to verify before launch", show the source type and the "last checked" date on the page.

**Order of work.**

1. Apply the identity (fonts, tokens, header, stacked layout) and the shared pages.
2. Upgrade the 8 finished tools with the "Upgrades" lists in section 3.
3. Build the coming-soon tools in the build order at the end of section 3, starting with the Zakat calculator and the Electricity bill estimator.
4. Add the 10 locales in the rollout order in section 6.
5. Finish SEO, blog posts, Lighthouse and the checklist in section 10.

Read the whole README before changing code. When this README and the code disagree about an existing feature, the code wins and the README must be corrected.

## 3. Tools and features

| Tool | Route | Status | Priority |
|---|---|---|---|
| Electricity bill estimator | `/` | Coming soon | P1 |
| Islamic inheritance calculator | `/islamic-inheritance-calculator/` | Coming soon | P2 |
| Rent split calculator | `/rent-split-calculator/` | Coming soon | P3 |
| Trip bill splitter | `/trip-bill-splitter/` | Finished | P1 |
| Wedding budget planner | `/wedding-budget-planner/` | Finished | P1 |
| Fuel trip cost calculator | `/fuel-trip-cost-calculator/` | Finished | P2 |
| Grocery unit-price comparer | `/grocery-unit-price-comparer/` | Finished | P2 |
| Savings goal planner | `/savings-goal-planner/` | Finished | P2 |
| Bike installment calculator | `/bike-installment-calculator/` | Coming soon | P2 |
| Profit-sharing calculator for partners | `/profit-sharing-calculator-for-partners/` | Coming soon | P3 |
| Inflation impact calculator (PKR) | `/inflation-impact-calculator-pkr/` | Finished | P2 |
| Zakat calculator | `/zakat-calculator/` | Coming soon | P1 |
| Committee (BC) tracker | `/committee-bc-tracker/` | Coming soon | P2 |
| Cheque amount in words | `/cheque-amount-in-words/` | Coming soon | P2 |
| Gold price per tola calculator | `/gold-price-per-tola-calculator/` | Finished | P1 |
| Monthly household budget planner | `/monthly-household-budget-planner/` | Finished | P1 |

The home route `/` is the Electricity bill estimator slot. Until it is built, the home page shows the tool grid and the household budget planner teaser (section 4). Existing calculation code lives in `lib/budgetbench`, `lib/dukandesk`, `lib/life-cost`, `lib/retiregoals` and `lib/unitdesk`, each with unit tests. `site.config.ts` still has `theme.accent: "#eaa07b"`; change it to the registry brand `#047857`.

### Trip bill splitter (`/trip-bill-splitter/`), Finished

Existing features:

- Two tabs: "Group Expenses & Settle-up" (full ledger) and "Quick Bill Split (N Ways + Tip)" (loaded on demand).
- Saved groups as chips with head count; create (starts with two people) and delete groups; three PKR sample groups preloaded.
- Add, rename and remove people (minimum 2). Removing a payer opens a reassign prompt; their shares and payments are dropped.
- Duplicate-name warning. Base currency: PKR, USD, EUR, GBP, AED, SAR, INR, CAD, AUD.
- Multi-currency trips with rate lines "1 USD = X base"; expenses with a missing or zero rate are flagged.
- Split methods per expense: equal among ticked people, by shares, by percent (must total 100%), exact amounts (must equal total), itemised with per-item people plus tax and tip as percent or fixed amount spread proportionally. Largest-remainder cent allocation keeps totals exact.
- "Who Owes Whom" settle-up with greedy matching, at most n-1 transfers, computed in whole cents.
- "Mark settled" on a transfer, manual partial payments (from, to, amount, note such as "Partial cash / Raast") with undo.
- Balance table (paid, share, net, remaining) with CSV download `bill-split.csv`. Validation messages per expense.
- Quick split: subtotal, tax %, tip %, people, tip on pre-tax toggle, round-up toggle; copies a text summary.
- Copy WhatsApp summary, Print / Save PDF, share link in the URL hash (`#s=...`) created only on click, with "Load shared group" or Dismiss on open.
- Snapshot history (last 12) with restore and clear. localStorage keys `shop-split:bill-groups:v2`, `shop-split:active-group:v2`, `shop-split:bill-history:v2`.

Upgrades:

1. Rename the localStorage prefix from `shop-split:` to `moneycalc:` with a one-time migration that reads the old keys, so data is not lost.
2. Add a "Who paid for whom" matrix view (rows payers, columns consumers) for long trips with 20 or more expenses.
3. Add Raast ID or IBAN per person (stored locally only) so the WhatsApp summary lists where to send each transfer.
4. Add expense categories (fuel, hotel, food, tickets) with a per-category total, linking to the Fuel trip cost calculator for planning.
5. Allow a receipt photo note per expense kept in IndexedDB on the device only, with a clear size limit and a "remove all photos" button.
6. Add an "exclude me from this item" quick action on itemised receipts so a person who did not eat can be removed in one tap.

### Wedding budget planner (`/wedding-budget-planner/`), Finished

Existing features:

- Currency selector (PKR, USD, GBP, EUR, AED, SAR, INR) and Lakh / Crore or Thousands grouping, remembered in `life-cost.money.v1`; "Load <currency> defaults".
- Starter plans: PKR Mehndi, Barat and Walima, or generic Ceremony and Reception. Templates: PK Wedding (Nikah, Mehndi, Barat, Walima), Compact PK (Nikah + Walima), Ceremony + Reception, Single Event. Target overall budget field.
- Line Items tab: event, category, vendor, planned, actual, advance paid, due date, "Refund?" checkbox; filter by event; CSV `wedding-event-budget.csv`.
- Balance due = (actual if above 0, otherwise planned) minus advance, never below 0. Refund lines count as negative and are left out of the schedule.
- Number cells keep raw text while typing and commit on blur; blanks become 0, negatives are blocked.
- Events and Guests tab: per event name, date, bride-side, groom-side and shared guests, per-head rate. Catering = guests x rate; linked lines update automatically.
- Charts tab: grouped bar chart by event and donut by category (loaded on demand). Suggested allocation from editable percentages (Catering 40, Venue 18, Attire and jewellery 15, Decor and stage 8, Photography and video 7, Gifts 6, Transport 6) that can generate lines.
- Payment Schedule tab sorted by due date, CSV `vendor-payment-schedule.csv`, and calendar export (.ics) of all-day payment events.
- Summary cards: planned, actual, advance, balance due, planned versus target ("spare" or "Over by").
- Backup and restore JSON (v1 migrated, clear error on bad file), Print / Save PDF, share button that copies the page URL. Saved in `event-budget.v2`, synced across tabs.

Upgrades:

1. Add a "Salami and gifts received" ledger per event (giver, side, amount) so families can track what came in against spending, with a printable list for returning the favour later.
2. Add a dowry and jahez checklist mode that tracks items, not only rupees, with an optional "estimated cost" column.
3. Add per-guest-side cost split: what the bride's family pays versus the groom's family per event, using the existing guest counts.
4. Add a "vendor quote comparison" panel: up to 3 quotes per category with a pick button that writes the chosen quote into the line.
5. Replace the share button with a real compressed state link (like the trip splitter) so a sibling can open the same plan.
6. Add a countdown strip on the summary: days to each event and payments due in the next 7 days.

### Fuel trip cost calculator (`/fuel-trip-cost-calculator/`), Finished

Existing features:

- Currency selector (PKR, USD, GBP, EUR, AED, SAR, INR) with Lakh / Crore or Thousands grouping; changing currency loads that currency's default trip.
- Presets: Northern Areas Road Trip, Umrah Trip, City Break, each with a description.
- Travellers (min 1), days (min 1), nights (min 0); warns if nights exceed days.
- Driving legs: label, distance km, km/L, fuel price per litre, tolls. Cost = distance / economy x price + tolls (shared). Flight, bus or train legs: ticket x travellers.
- Hotel (rate x rooms x nights), food per person per day, lump-sum activities, custom items marked Shared or Per person.
- Foreign-currency mode with a code (up to 6 letters) and rate; tick which items are in the foreign currency; totals show both.
- Budget vs actual mode with "Under budget by" or "Over budget by".
- Results: total, per person, per day, shared pool with per-person share, per-person items; donut chart (on demand); table with split, planned, actual, variance, foreign amount and share; CSV `trip-cost.csv`.
- Copy summary, share URL, Print / Save PDF, link to the Trip bill splitter. Validation for travellers, days, km/L, rate and negatives.
- Saved in `trip-cost.v2`. No live fuel price or exchange rate lookup.

Upgrades:

1. Add a round-trip toggle per driving leg that doubles distance and tolls.
2. Add a vehicle profile list (car, Hiace, bike) with km/L saved locally, and "fuel price last entered on" date shown next to the price field.
3. Add an A/C and hill-driving adjustment field (percent extra fuel, user-set, default 0) with a plain explanation rather than an invented figure.
4. Add a "Send to bill splitter" button that creates a trip group with the planned items as expenses.
5. Add a day-by-day itinerary view (Islamabad to Naran, Naran to Skardu) that sums distance and cost per day.
6. Make the share link carry the full trip state, compressed, instead of the page URL only.

### Grocery unit-price comparer (`/grocery-unit-price-comparer/`), Finished

Existing features:

- Any number of pack rows (minimum 2): name, price, number of packs, size per pack, unit and "free extra" percent.
- Quick entry parses "3 x 500 g + 20%", "2x1.5 l" or "40 washes" with a price; Enter key works; bad input shows an example.
- Units: weight (mg, g, kg, oz, lb, seer 933 g, maund 37.32 kg, market maund 40 kg), volume (ml, cl, l, fl oz, gal), length (cm, m, ft, yd), area (sq ft, sq m), count and per-use (piece, dozen, roll, sheet, wash, tablet, use).
- Unit price = price / (packs x size x (1 + extra %)) in a base unit; per 100 g / 100 ml toggle; mixed measurement types are refused; price 0 shows "Free".
- Best value banner and row highlight, table with effective size, unit price and "vs best"; sort, copy best deal, share URL, CSV `unit-price-comparison.csv`.
- Example buttons for multipack and per-wash mode. Saved lists (up to 15). Keys `shop-split:unit-rows:v2`, `shop-split:unit-lists:v1`, `shop-split:unit-per100:v1`.

Upgrades:

1. Add a "monthly need" field (for example 20 kg atta a month) that turns the best unit price into a monthly saving versus the other packs.
2. Add a store column (Imtiaz, Carrefour, local kiryana) so the same product can be compared across shops, without bundling any prices.
3. Add a barcode-free "recent products" list for quick re-entry of items bought every month.
4. Show the price difference in rupees per month, not only percent, when a monthly need is set.
5. Migrate keys from `shop-split:` to `moneycalc:` with a one-time read of old keys.

### Savings goal planner (`/savings-goal-planner/`), Finished

Existing features:

- "Find Monthly Saving": goal plus months (1 to 1200) or a target month picker.
- "How Long Will It Take?": goal plus monthly deposit gives months and a projected date, or "Not reachable".
- Saved already, expected annual return (above -100%), deposit at start or end of month.
- Optional "goal is in today's money" inflation adjustment: target x (1 + inflation)^(months/12).
- Monthly rate = (1 + r)^(1/12) - 1. Future-value annuity formula after growing existing savings.
- Results: save per month, target, total contributed, growth; notice when savings already reach the goal.
- Line chart of balance versus cash in; CSV plan up to 600 months; share link in the URL query; Print / Save PDF; Reset.
- Multiple goals planner with three samples (Emergency Fund, Car / Down Payment, Umrah / Family Travel) and combined monthly total.
- Saved in `retire-goals:savings-goal` and `retire-goals:multi-goals`; fractional months rounded with a notice.

Upgrades:

1. Add a "committee instead" comparison: what a BC of the same monthly amount pays out and when, with a link to the Committee (BC) tracker.
2. Add a priority order for multiple goals so a fixed monthly budget fills the emergency fund first, then the next goal, with a timeline chart.
3. Add an "expected return source" note field so users record where their rate came from (savings account, National Savings scheme) without the site suggesting any rate.
4. Add an "Eid and bonus months" option to add one-off deposits in chosen months.
5. Show the inflation-adjusted target in both today's rupees and future rupees side by side.

### Inflation impact calculator (PKR) (`/inflation-impact-calculator-pkr/`), Finished

Existing features:

- Future cost tab: amount, annual inflation % (deflation allowed above -100%), years 0 to 100. Cost = amount x (1 + rate)^years; cash buying power; percent of buying power lost.
- Line chart against 5%, 10% and 15% scenarios and a year-by-year table up to 100 years.
- Implied average inflation between two prices: (now / then)^(1/years) - 1.
- Rupee depreciation companion: PKR savings, today's USD/PKR rate and annual depreciation give the projected rate and USD value.
- Link to an external increment calculator.
- Historical CPI tab: bundled Pakistan CPI (World Bank FP.CPI.TOTL, 2010 = 100, 1990 to 2024, CC BY 4.0) and US CPI-U (BLS, 1982-84 = 100, 1990 to 2025). Forward and backward conversion, cumulative change, multiplier, implied annual CPI, chart, year table, source and end year shown. Errors for negative amounts or years outside range.
- Share link, Print / Save PDF, Reset. Saved in `retire-goals:inflation`.

Upgrades:

1. Point the "does my raise beat inflation" link to the sister Salary hike percentage calculator on salarycalc instead of an external site.
2. Add a "price memory" preset list (a 20 kg atta bag, a litre of petrol, school fee) where the user enters the price then and now and sees the implied inflation for each, without bundled prices.
3. Add the data file's "last checked" date and the next expected World Bank update on the page.
4. Add a monthly CPI option only if a dated, licensed Pakistan Bureau of Statistics series is bundled with its source; otherwise keep annual.
5. Add a plain-language result sentence ("Rs 10,000 in 2015 buys what about Rs X bought then") above the numbers, in every locale.

### Gold price per tola calculator (`/gold-price-per-tola-calculator/`), Finished

Existing features:

- Value with From and To units, Swap button. Units: tola, masha (1/12 tola), ratti (1/8 masha), gram, kilogram, troy ounce.
- Constants: 1 tola = 11.6638038 g, 1 troy ounce = 31.1034768 g.
- Main result, all-units table and tola, masha, ratti breakdown (ratti to 2 decimals).
- Optional rate per tola or per 10 grams; value = grams / (11.6638 or 10) x rate. Making charges and taxes not included (stated). Message for invalid input.
- No rate lookup; nothing stored.

Upgrades:

1. Add karat purity (24K, 22K, 21K, 18K) as a fraction of pure gold, with the formula shown, so a 22K set can be valued from a 24K rate.
2. Add making charges (per tola or percent) and deduction on resale (percent, user-entered) to show buy and sell value separately.
3. Add a multi-item list (bangles, ring, set) with total weight and value, saved locally, that can be sent to the Zakat calculator.
4. Add silver as a metal option with the same units.
5. Remember the last entered rate and its date in localStorage and show "rate you entered on 12 March".

### Monthly household budget planner (`/monthly-household-budget-planner/`), Finished

Existing features:

- Multiple earners with label, take-home amount and frequency (monthly, bi-weekly x26/12, weekly x52/12, yearly /12) and monthly equivalent.
- Rule presets 50/30/20, 70/20/10, 60/20/20, 80/20; three linked sliders that rebalance to 100%, or exact custom % with an Auto-balance banner.
- Line items with name, amount, bucket and tracker category (Housing, Food, Bills, Transport, Health, Shopping, Entertainment, Other); inline edit; validation.
- Quick totals mode for Needs, Wants, Savings. Sample items for a 150,000 monthly income.
- Targets per bucket, over / under hints, "Left after Needs + Wants", negative savings warning, optional zero-based mode.
- Gap bars and donut chart. CSV `budget-plan.csv`, Print / Save PDF, share button (page URL), Reset. Saved in `personal-budget:50-30-20:v2`.

Upgrades:

1. Add Pakistani household categories as defaults: rent or kameti, school fees, maid and driver, utility bills (electricity, gas, water), mobile packages, help to parents, committee instalment.
2. Add a month-to-month history (up to 24 months) so the user can compare March with February.
3. Link the "Bills" category to the Electricity bill estimator result once built.
4. Add a real state share link, compressed, instead of copying the page URL.
5. Add a "sadqa and charity" line suggestion and a separate Zakat reserve line that links to the Zakat calculator.
6. Show the budget in lakh grouping by default when the currency is PKR.

### Electricity bill estimator (`/`), Coming soon

- **Default flow:** pick a distribution company (LESCO, IESCO, K-Electric and the other DISCOs in the data file), choose Protected or Non-protected residential, enter units consumed this month; the estimated bill appears with a line-by-line breakdown like a printed bill.
- **Inputs and controls:** distribution company (select); consumer type (residential protected, residential non-protected, commercial, as present in the data file); units this month (kWh, 0 to 5,000, default 250); previous reading and current reading (alternative to units, both 0 to 999,999); sanctioned load (kW, optional); billing month (select, defaults to current); meter type (single-phase, three-phase, time-of-use with peak and off-peak units when present in the data); toggles for each surcharge line present in the data file (fuel price adjustment, quarterly adjustment, taxes and fees) with user-editable amounts.
- **Outputs:** energy charge by slab, each surcharge and tax line, total payable, cost per unit, units to the next slab and the bill if that slab is crossed ("5 more units moves you to the next slab: about Rs X more"). Copy as text, Print, CSV of the breakdown, share link with inputs in the query.
- **Advanced options:** "What if" slider for units (to see the slab cliff), six-month history entry to check protected status eligibility as defined in the data file, solar net-metering field for exported units (only if the data file defines the method).
- **Validation and edge cases:** current reading lower than previous (meter rollover prompt), zero units (fixed charges still apply if the data file says so), very high units (over 5,000) with a commercial-meter hint, decimal units, missing tariff for a chosen company and month (clear message and no number shown), Urdu and Arabic-Indic digit input normalised.
- **Presets and examples:** "Lahore flat, 180 units, LESCO", "Karachi house with two A/Cs in June, K-Electric", "Islamabad apartment, IESCO, 95 units".
- **Formula or method:** energy charge = sum of (units in each slab x slab rate) or the single-slab rule, as defined for the consumer type in the NEPRA tariff determination and the DISCO's published schedule of tariff. All slab limits, rates, fixed charges, fuel price adjustments, GST, electricity duty, TV fee and other lines are **to verify before launch** against the official NEPRA notification and the DISCO tariff page. They live in `lib/electricity/tariffs.ts` with `source`, `notificationRef` and `lastChecked` per company. Never ship placeholder numbers: if a company's data is not verified, it is hidden from the selector.
- **Privacy note:** readings and results stay in the browser. The last company, consumer type and the six-month history are saved in localStorage under `moneycalc:electricity:v1`, with a Reset button.

### Islamic inheritance calculator (`/islamic-inheritance-calculator/`), Coming soon

- **Default flow:** enter the net estate value, tick surviving relatives, and see each heir's fraction, percent and amount in a table and a bar chart.
- **Inputs and controls:** estate value (PKR, 0 to 10,000,000,000); deductions before distribution: funeral costs, debts, and bequest (wasiyyah) with the bequest capped by the rule in the data file; deceased gender; school of thought (Hanafi default, others only once verified); heirs with counts: husband or wives (1 to 4), sons, daughters, father, mother, paternal grandfather, grandmothers, full brothers and sisters, paternal and maternal half siblings, son's sons and son's daughters.
- **Outputs:** per heir type and per individual: fraction, percent, amount; which rule applied (fixed share, residuary, blocked, and why); a "blocked by" note; total check equal to 100%. Print, PDF, CSV, copy text.
- **Advanced options:** aul (proportional reduction) and radd (return) shown as steps when they apply; split of an asset list (house, plot, gold) into shares by value; per-heir rounding to the nearest rupee with the remainder shown.
- **Validation and edge cases:** both husband and wife selected (refuse), more than 4 wives, zero estate, debts larger than the estate (nothing to distribute message), bequest above the cap, no heirs selected, cases outside the verified rule set (show "this case needs a scholar" instead of a number).
- **Presets and examples:** "Wife, 2 sons, 1 daughter", "Husband, mother, 1 daughter", "Parents and 3 daughters".
- **Formula or method:** fixed Quranic shares (1/2, 1/4, 1/8, 2/3, 1/3, 1/6) and residuary (asabah) rules as set out in standard fiqh texts of the chosen school. Every rule and every test case is **to verify before launch** with a qualified mufti or a recognised Darul Ifta, and the test file cites the verified worked examples. The page states plainly that it is arithmetic help, not a fatwa, and that Pakistani succession certificates go through the courts or NADRA succession facilitation units.
- **Privacy note:** estate details are never saved unless the user ticks "Remember on this device" (`moneycalc:inheritance:v1`).

### Rent split calculator (`/rent-split-calculator/`), Coming soon

- **Default flow:** enter total rent and the rooms with their sizes; each person's fair share appears, weighted by room size, with shared space split equally.
- **Inputs and controls:** monthly rent (PKR, 0 to 10,000,000, default 60,000); shared bills (electricity, gas, internet, maid) each split equally or by person; rooms: name, length and width (ft or m) or area (sq ft), people in the room, attached bath (yes or no), balcony, A/C; weight sliders for size (default 60%), features (20%) and equal share (20%).
- **Outputs:** per person rent, bills and total; a table of how each weight contributed; a plain sentence ("Ali pays more because his room is 40% larger and has an attached bath"). Copy WhatsApp text, CSV, Print, share link.
- **Advanced options:** different move-in dates (pro-rata by days in the month), security deposit split, rounding to the nearest 100 rupees with the remainder assigned to one person.
- **Validation and edge cases:** weights not totalling 100%, zero-area rooms, one person only, more people than beds warning, ft and m mixed in one flat (convert), feature premium larger than the rent.
- **Presets and examples:** "3-bed flat in DHA Lahore shared by 4 students", "Hostel room for 2 in Islamabad G-9", "Karachi portion with one master bedroom".
- **Formula or method:** share = rent x (size weight x room area share + feature weight x feature points share + equal weight / people), divided among people in the room. Pure arithmetic, no external rates.
- **Privacy note:** saved in `moneycalc:rent-split:v1`; Reset clears it.

### Bike installment calculator (`/bike-installment-calculator/`), Coming soon

- **Default flow:** enter the bike's cash price, the dealer's down payment and monthly instalment and the number of months; see the total paid, the extra over cash price and the implied annual rate.
- **Inputs and controls:** cash price (PKR); down payment (amount or percent); instalment amount; tenure (3 to 36 months); one-time charges (processing fee, registration, insurance); up to 3 plans side by side (dealer A, dealer B, bank or Islamic financing).
- **Outputs:** total paid, extra over cash, flat markup percent, implied effective annual rate (solved with the IRR of the cash flows), schedule table by month, a bar chart comparing plans, a "cheapest plan" banner. CSV, Print, share link.
- **Advanced options:** balloon or last-month payment, late-fee scenario using the user's own fee, "save instead" comparison using the Savings goal planner logic.
- **Validation and edge cases:** down payment over cash price, instalments that total less than the financed amount (warn, possible typo), zero tenure, plan with no extra cost (0%).
- **Presets and examples:** "70cc bike, 12 months", "125cc, 24 months, with registration", values left blank for price and instalment since prices change; the preset only fills tenure and labels.
- **Formula or method:** total = down payment + instalment x months + one-time charges; effective annual rate from IRR of monthly cash flows, annualised as (1 + monthly)^12 - 1. No bundled bike prices or markup rates; all from the dealer's quote.
- **Privacy note:** plans saved in `moneycalc:bike-plans:v1`.

### Profit-sharing calculator for partners (`/profit-sharing-calculator-for-partners/`), Coming soon

- **Default flow:** list partners with capital invested and whether they work in the business; enter the period's profit; see each partner's share under the agreed ratio.
- **Inputs and controls:** partners (2 to 10): name, capital (PKR), months invested, working partner (yes or no), monthly drawing; profit or loss for the period; agreed profit ratio (by capital, by custom percent, or capital plus a working partner's share); management salary for working partners before split.
- **Outputs:** profit per partner, loss per partner (always by capital ratio, explained), drawings deducted, net payable, capital account closing balances. Printable partner statement, CSV, copy text.
- **Advanced options:** weighted capital by months (capital x months), interest-free loans by a partner kept separate from capital, a mudarabah mode (one partner capital, one partner work) and a musharakah mode.
- **Validation and edge cases:** custom percent not 100%, negative capital, loss larger than total capital, a partner with zero capital and no work, mid-period entry.
- **Presets and examples:** "Two brothers, one runs the shop in Anarkali", "Three friends in a home bakery, equal capital, one works", "Mudarabah: investor and trader".
- **Formula or method:** profit by agreed ratio; loss by capital ratio, which is the commonly taught rule in Islamic partnership. The mudarabah and musharakah rules are **to verify before launch** with a scholar and against Islamic banking guidance published by the State Bank of Pakistan.
- **Privacy note:** saved in `moneycalc:partners:v1` only on "Remember".

### Zakat calculator (`/zakat-calculator/`), Coming soon

- **Default flow:** enter gold and silver weight in tola or grams, cash, bank balances and business stock, type today's gold and silver rate; see whether the nisab is met and the Zakat due.
- **Inputs and controls:** gold (tola, gram, with karat 24/22/21/18); silver (tola, gram); cash at home and in bank (PKR); foreign currency (amount and user rate); money lent that is likely to be returned; business stock at sale value; investments (shares, funds) at market value; liabilities due now (loans, unpaid bills, instalments due within the year as the chosen method defines); rates for gold and silver per tola (user-entered with date); nisab basis (silver or gold).
- **Outputs:** total zakatable wealth, nisab threshold in rupees for the chosen basis, "Zakat is due" or "below nisab", amount due, breakdown by asset, and a printable record with the date and rates used. Copy, Print, PDF, CSV.
- **Advanced options:** Hawl tracking (the date the user first held nisab, saved locally with a reminder date), a mixed-assets note when only some gold is owned, a paid-so-far log during the year.
- **Validation and edge cases:** no rates entered (cannot compute nisab, ask for rate), liabilities larger than assets, negative values, karat missing, foreign currency without a rate, very large business stock.
- **Presets and examples:** "Salaried family with 5 tola jewellery and savings", "Shopkeeper with stock in Hall Road", "Student with only cash".
- **Formula or method:** Zakat rate is one fortieth (2.5%) of net zakatable wealth held for a lunar year above nisab. The nisab weights of gold and silver, the treatment of jewellery in use, and the deductible liabilities are **to verify before launch** with a recognised Islamic scholarly body (a Darul Ifta or the Council of Islamic Ideology). Show the chosen basis and its source on the page. Mention that banks in Pakistan deduct Zakat on certain accounts on the first of Ramadan, under rules published by the government; the deduction rules and the declaration process are to verify before launch against the official Zakat and Ushr notification.
- **Privacy note:** nothing is saved unless "Remember my holdings" is ticked (`moneycalc:zakat:v1`). The gold list can be imported from the Gold price per tola calculator on the same device.

### Committee (BC) tracker (`/committee-bc-tracker/`), Coming soon

- **Default flow:** create a committee with members, monthly amount and start month; the grid shows each month, who has paid and whose turn it is to receive.
- **Inputs and controls:** committee name; monthly amount per share (PKR); members (2 to 50) with name, phone (optional, local only) and number of shares (half or full); start month; payout order (manual, draw, or by request); collection day of month.
- **Outputs:** member by month grid with paid ticks, payout month per member, totals collected, outstanding amounts, "this month: collect from 4 people, pay Rs X to Ayesha". WhatsApp reminder text per member, Print sheet, CSV, backup JSON.
- **Advanced options:** a random draw for payout order using `crypto.getRandomValues` with a visible seed so everyone can check fairness; half shares; a member leaving mid-way with settlement; late notes.
- **Validation and edge cases:** members x shares not matching months, paying twice, a payout to someone who has not paid, deleting a member with history (confirm, keep in history), very long committees (over 36 months).
- **Presets and examples:** "10 members, Rs 10,000 a month, office committee", "Family BC of 20 with half shares".
- **Formula or method:** payout = amount per share x total shares; no interest. A note explains that the organiser carries risk and that the site keeps no copy.
- **Privacy note:** committees, names and phone numbers stay in localStorage (`moneycalc:committee:v1`); backup and restore by JSON file; undo for the last tick.

### Cheque amount in words (`/cheque-amount-in-words/`), Coming soon

- **Default flow:** type an amount; see it in English words in Pakistani style ("Rupees One Lakh Twenty-Five Thousand Only") and in Urdu, ready to copy.
- **Inputs and controls:** amount (0 to 99,99,99,99,999.99); style (South Asian lakh and crore, or international million and billion); case (Title, UPPER); suffix "Only" toggle; paisa handling (words, "and 50/100", or ignore); currency word (Rupees, PKR, none).
- **Outputs:** English words, Urdu words in Nastaliq, numeric with lakh grouping (1,25,000), and a printable cheque-style preview with a date in DD-MM-YYYY. Copy buttons for each.
- **Advanced options:** batch mode (paste a list of amounts, get a CSV), Arabic words for the `ar` locale, Hindi words for `hi`.
- **Validation and edge cases:** zero, negative (refuse), more than 2 decimals, commas in input with any grouping, Urdu or Arabic-Indic digits typed, amounts above the maximum.
- **Presets and examples:** 1,250, 15,000, 1,25,000, 10,00,000.
- **Formula or method:** number-to-words with lakh and crore grouping; Urdu number words from a reviewed word list checked by a native Urdu writer before launch. The existing net-pay-in-words logic on salarycalc can be reused through a shared package.
- **Privacy note:** nothing is stored.

### Build order

1. Zakat calculator: highest seasonal demand before Ramadan, pairs with the finished gold tool.
2. Electricity bill estimator: very high monthly demand, but needs verified tariff data first, so start data collection now.
3. Cheque amount in words: low effort, steady demand.
4. Committee (BC) tracker: medium effort, strong fit for the audience.
5. Bike installment calculator: medium effort.
6. Islamic inheritance calculator: high demand, high effort and needs scholar review.
7. Rent split calculator: low to medium effort.
8. Profit-sharing calculator for partners: needs scholar review.

## 4. UI and UX

**Home page.** One H1 ("Household money tools for Pakistani families"), a two-sentence intro, then the stacked tool list in three named groups taken from `navGroups`: "Bills & budgets", "Goals & events" and "Islamic & gold". Each group is a full-width band with its tools as rows (icon, name, one-line result such as "Find your monthly saving"), not a card grid. Below the groups: the sponsor list, latest two blog posts and a short FAQ. When the Electricity bill estimator is built, it sits in the first band as an open tool.

**Tool page anatomy (stacked).**

1. Breadcrumb and H1, intro of 2 to 3 sentences.
2. Input panel, full width, with the main fields first and an "Advanced" disclosure.
3. Result panel directly under the inputs, with the headline figure in DM Serif Display and the breakdown table below it.
4. Chart and schedule panels, each collapsible.
5. Export bar: Copy, WhatsApp text, CSV, Print, Share link.
6. "How to use" steps, explainer with formula and source, "last checked" date for any rate.
7. FAQ, related tools, then the sponsor list.

On 1024 px and wider, the sponsor list is a sticky right column beside the stacked panels (the panels are max 720 px wide). On mobile it sits directly under the tool and above "How to use".

**States.**

- Empty state: every tool opens with a real example loaded (a 150,000 rupee household, a Barat for 300 guests, 5 tola of 22K gold), labelled "Example loaded" with a "Clear and start mine" button.
- Loading: charts and the CSV and PDF exporters load on demand with a skeleton the same height as the result, so there is no shift. Long schedules (600 months) render in chunks.
- Errors for humans: "Leaving date is before joining date" style messages next to the field, for example "Current reading is lower than last month. Did the meter roll over?" or "Enter today's gold rate to check the nisab."
- Success: the result panel gets a short coin-edge flash and the next action is offered ("Split this trip with friends", "Add this to your monthly budget").

**Mobile at 360 px.** Inputs are one column, numeric fields use `inputmode="decimal"`, the result stays sticky as a compact bar at the bottom while editing ("Total Rs 4,85,000 - View"), tables scroll horizontally inside their panel with the first column frozen.

**Accessibility (WCAG 2.2 AA).** Every field has a visible label and unit; results are announced through an `aria-live="polite"` region; charts have a data table alternative; focus rings use `--tk-accent-2` at 2 px with 2 px offset; target size at least 24 by 24 px; tabs follow the ARIA tabs pattern; colour is never the only signal (over-budget rows also show an icon and the word "Over").

**Autosave and reset.** All tools save to localStorage under `moneycalc:<tool>:v1` (with migration for older keys), with "Reset this tool" and a site-wide "Clear all saved data" on the privacy page. Sensitive tools (Zakat, inheritance, partners) save only after a "Remember on this device" tick.

**Undo.** Deleting a row, member, expense or event shows a 6-second "Undone? Undo" snackbar; the committee tracker keeps a one-step undo for ticks.

**Sharable URLs.** Calculator state goes into the query (simple tools) or a compressed hash (ledgers), created only on click, never automatically.

**Print styles.** Every result prints on A4 with the site name, date, inputs, results and "last checked" date for rates; nav, ads and sponsor list are hidden.

**Performance budget.** Under 150 KB gzip JS per tool route, LCP under 2.5 s on 4G, CLS under 0.1, INP under 200 ms. Chart libraries and PDF code are dynamic imports.

## 5. Visual identity

**Theme name and mood: "Rupee Ledger".** Rupee emerald with ivory: the calm of a well-kept family account book. Ivory paper, emerald ink for totals, a thin brass accent like the edge of a coin. Serious about money, warm about family, never flashy.

**Fonts.** Exactly two families:

| Role | Family | Weights | Use |
|---|---|---|---|
| Heading | DM Serif Display | 400 only (the only weight it has) | H1, H2, headline result figures |
| Body | Geologica | 400 and 600 | Body, labels, tables, buttons |

```ts
// app/fonts.ts
import { DM_Serif_Display, Geologica } from "next/font/google";

export const heading = DM_Serif_Display({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  display: "swap",
  variable: "--font-heading",
});

export const body = Geologica({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-body",
});
```

DM Serif Display has only `latin` and `latin-ext`, so Russian headings fall back to Geologica 600, which has Cyrillic. Numbers in tables use `font-variant-numeric: tabular-nums` in Geologica.

**Colour tokens.**

| Token | Light | Dark | Use |
|---|---|---|---|
| `--tk-brand` | `#047857` | `#047857` | Buttons, active tab, result highlights (fill) |
| `--tk-brand-ink` | `#FFFFFF` | `#FFFFFF` | Text on brand fills |
| `--tk-accent-2` | `#7C5A0B` | `#E0B652` | Brass: links, focus rings, coin-edge line |
| `--tk-bg` | `#FBF8EF` | `#0F1A15` | Page background (ivory / deep green-black) |
| `--tk-surface` | `#FFFDF7` | `#16241D` | Panels |
| `--tk-ink` | `#1C2B24` | `#EDE8D8` | Body text |
| `--tk-muted` | `#55625B` | `#A8B3AA` | Secondary text, units |
| `--tk-border` | `#E4DDCB` | `#2A3A31` | Hairlines, table rules |
| `--tk-success` | `#166534` | `#4ADE80` | Under budget, nisab met |
| `--tk-warning` | `#9A3412` | `#FBBF24` | Near a slab limit, rate not checked |
| `--tk-danger` | `#B91C1C` | `#F87171` | Over budget, invalid input |

Measured with `node scripts/contrast.mjs`:

| Pair | Ratio |
|---|---|
| ink `#1C2B24` on bg `#FBF8EF` | 13.92:1 |
| muted `#55625B` on bg `#FBF8EF` | 6.02:1 |
| accent-2 `#7C5A0B` on bg `#FBF8EF` | 5.95:1 |
| accent-2 `#7C5A0B` on surface `#FFFDF7` | 6.21:1 |
| brand-ink `#FFFFFF` on brand `#047857` | 5.48:1 |
| brand `#047857` on bg `#FBF8EF` (large result figures) | 5.16:1 |
| success / warning / danger on light bg | 6.71 / 6.88 / 6.09:1 |
| Dark: ink `#EDE8D8` on bg `#0F1A15` | 14.53:1 |
| Dark: muted `#A8B3AA` on bg `#0F1A15` | 8.22:1 |
| Dark: accent-2 `#E0B652` on bg `#0F1A15` | 9.32:1 |
| Dark: accent-2 `#E0B652` on surface `#16241D` | 8.42:1 |
| Dark: brand-ink `#FFFFFF` on brand `#047857` | 5.48:1 |
| Dark: success / warning / danger on bg | 10.22 / 10.67 / 6.44:1 |

In dark mode `#047857` on the background is only 3.25:1, so the brand is used as a fill there, never as text. Large result figures in dark mode use `#34D399` (9.27:1 on `#0F1A15`).

**Layout: stacked.**

- **Header:** logo mark at the left with "Money Planner" in DM Serif Display; a single "Tools" button opens a full-width drop panel listing the three groups in columns; language switcher at the right as a globe icon plus the locale code ("UR"), opening a list with native names. Header height 64 px, ivory with a bottom hairline.
- **Home structure:** vertically stacked full-width bands, one per tool group, each with a small serif group title and tool rows. No hero image.
- **Tool page grid:** a single centred column of panels, max 720 px, stacked top to bottom in the order of section 4; on desktop a 280 px sticky sponsor column sits at the right.
- **Panels:** `--tk-surface` fill, 1 px `--tk-border`, radius 10 px, no drop shadow; a 4 px emerald left rule marks the result panel. Inputs have 8 px radius. Spacing scale of 8 px.
- **Icons:** 1.5 px stroke line icons, rounded caps, 20 px, drawn in `--tk-ink`; only the active group icon fills with brand.
- **Signature detail: the coin edge.** Every panel boundary between inputs and results is drawn as a reeded coin-edge line: a 6 px tall band of fine vertical brass ticks (`--tk-accent-2`) made with a repeating linear gradient. The headline result sits just below it like a stamped figure. No sister uses it.
- **Motion:** result figures count up over 240 ms with ease-out; panels expand over 180 ms; the coin edge shimmers once (300 ms) on a new result. All motion is removed under `prefers-reduced-motion: reduce`.

**How this differs from its sisters.** Salary, HR and Work Tools (salarycalc) uses a burgundy, step-by-step wizard with a perforated payslip stub, and Shop Calculators (shopcalc) uses a dense charcoal and mustard console with a receipt tear. Money Planner is the calm one: ivory paper, a serif headline font, a single stacked column and a brass coin edge. It speaks to the home, not the office or the counter.

**Logo prompt.**

> A flat vector logo mark: a short stack of five coins seen from the side, the stack shaped and ruled so that its face reads as a calendar column with small date cells, coins in emerald #047857 with brass edge ticks in #7C5A0B on an ivory #FBF8EF rounded-square background. Geometric, flat vector, 2 px equivalent stroke at 64 px, no gradients, no shadows, no text, centred, generous padding, clearly readable at 16 px as a stack of coins.

Negative prompt: text, letters, rupee sign, dollar sign, 3D, gradient, glossy, shadow, photorealistic, hand, wallet, piggy bank, banknotes, clutter, thin hairlines that vanish at 16 px.

Variants:

- **Favicon:** coins only, three coins instead of five, on emerald with ivory coins, 16 and 32 px.
- **Horizontal lockup:** mark at left, "Money Planner" in DM Serif Display 400, `#1C2B24`, cap height equal to the mark's middle coin.
- **Dark mode:** ivory `#EDE8D8` coins with brass `#E0B652` edges on `#0F1A15`.

Deliverables in `public/brand/`: `logo.svg`, `logo-horizontal.svg`, `logo-dark.svg`, `favicon.ico`, `apple-touch-icon.png` (180 by 180), `og-default.png` (1200 by 630).

## 6. Languages

English is served at the root. Ten more locales live under prefixes:

| Code | Language | Notes for this project |
|---|---|---|
| `ur` | Urdu | RTL, Noto Nastaliq Urdu with extra line height, lakh/crore grouping for PKR, Urdu amount in words |
| `ar` | Arabic | RTL, Noto Naskh Arabic, Arabic-Indic or Latin digits as a user setting, Gulf-based Pakistani families |
| `hi` | Hindi | Noto Sans Devanagari, lakh grouping (`en-IN` style) |
| `es` | Spanish | Latin script, comma decimal |
| `pt` | Portuguese | Latin script, comma decimal |
| `fr` | French | Latin script, narrow space thousands |
| `de` | German | Latin script, dot thousands |
| `ru` | Russian | Headings fall back to Geologica (DM Serif Display has no Cyrillic) |
| `id` | Indonesian | Latin script, large Muslim audience for Zakat and inheritance |
| `zh` | Chinese (Simplified) | System font stack, no web font |

**Routing.** `app/[locale]/...` with `generateStaticParams` for the 10 prefixes, English at `/`. English slugs are kept in every locale (`/ur/zakat-calculator/`). No automatic redirect by IP or browser language; a dismissible banner suggests the matching locale and remembers the choice in localStorage.

**Messages.** Typed JSON message files per locale (`messages/en.json` is the source type). Missing keys fall back to English at runtime and fail CI through a key-diff script.

**Formatting.** `Intl.NumberFormat` and `Intl.DateTimeFormat` for all numbers, currency and dates. `ar` offers Arabic-Indic or Latin digits as a setting; `ur` uses lakh/crore grouping for PKR by default with a setting to switch; `hi` uses `en-IN` style lakh grouping. Inputs accept both digit sets and any grouping.

**RTL.** `dir="rtl"` on `ar` and `ur`, CSS logical properties throughout, mirrored chevrons and back arrows only, charts, number inputs, CNIC-like and amount fields kept LTR.

**Fonts per script.** Arabic: Noto Naskh Arabic. Urdu: Noto Nastaliq Urdu with line height 2.0 for body. Hindi: Noto Sans Devanagari. Chinese: system stack. Each locale still uses at most two families.

**Localised content beyond words.**

| Tool | What changes per locale |
|---|---|
| Electricity bill estimator | Pakistan only: DISCO names, tariff data; other locales show the page translated with a note that tariffs are Pakistani |
| Zakat calculator | Units (tola for ur, hi, ar; grams elsewhere), currency defaults (SAR, AED in ar; IDR in id), scholar-source note per locale |
| Islamic inheritance calculator | Relation names translated carefully by a native speaker familiar with fiqh terms; school of thought default may differ (to verify) |
| Gold price per tola calculator | Tola first in ur, hi, ar; grams and troy ounce first elsewhere |
| Cheque amount in words | Words in English plus the locale's own number words (Urdu, Hindi, Arabic first) |
| Wedding budget planner | Templates: Pakistani events in ur and en; generic Ceremony and Reception elsewhere |
| Fuel trip cost calculator | Presets: Northern Areas in ur and en, Umrah in ar and id, City Break elsewhere |
| Committee (BC) tracker | Local names for rotating savings (committee, BC, arisan in id) |
| Inflation impact calculator (PKR) | CPI datasets stay PKR and USD; text explains this |

**Rollout order.** 1 `ur` (core Pakistani audience), 2 `ar` (Pakistani workers and families in the Gulf, Zakat demand), 3 `hi` (shared tola, lakh and committee habits), 4 `id` (Zakat, inheritance, arisan), 5 `es`, 6 `fr`, 7 `pt`, 8 `de`, 9 `ru`, 10 `zh`.

**SEO per locale.** Translated title, meta description, H1, intro and FAQ written natively (not word for word), hreflang for all 11 plus `x-default` pointing to English, and a sitemap per locale referenced from the sitemap index.

## 7. Technical SEO

- **Rendering:** static export; H1, intro, steps, formula explainer, FAQ and JSON-LD rendered at build time in server components; tools mounted as client islands.
- **URLs:** trailing slashes, lowercase, one canonical per page, locale pages canonical to themselves.
- **Robots and sitemap:** `robots.txt` allows all and points to the sitemap; `sitemap.xml` lists ready tools, blog, legal and locale pages with hreflang alternates and real `lastModified` from `site.config.ts`; coming-soon tools are `noindex` and left out.
- **Metadata:** Open Graph and Twitter cards on every page; one generated OG image per tool (ivory card, coin-edge band, tool name in DM Serif Display) via `scripts/fix-export.mjs`.
- **JSON-LD:** `WebSite` and `Organization` (founder: the owner `Person`) on home; `WebApplication` with `applicationCategory: "FinanceApplication"`, `offers` price 0, per tool; `BreadcrumbList` on every page; `FAQPage` only where the FAQ is visible; `HowTo` on tools with visible numbered steps (Zakat, savings goal, wedding planner).
- **Error pages:** custom 404 with a tool search box (client-side filter over tool names in all locales) and the top 6 tools.
- **Performance:** `display: "swap"` for both fonts, preload only DM Serif Display; images in AVIF or WebP with width and height; Chart and PDF code loaded on demand; no Web Worker needed except for 600-month schedules and batch cheque words.
- **Headers:** `netlify.toml` with long cache (`max-age=31536000, immutable`) on `/_next/static/*` and fonts, short cache on HTML; security headers: CSP allowing self plus `https://www.googletagmanager.com` and `https://www.google-analytics.com` for GA4 after consent, `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `Permissions-Policy` disabling camera, microphone and geolocation.
- **Internal links:** related tools on every page, group hubs on home, cross-links to sister sites through the shared catalog (salary hike on salarycalc from the inflation tool, profit margin on shopcalc from the partners tool).
- **Monitoring:** Search Console and Bing Webmaster verification files in `public/`, Lighthouse CI with all four scores at 95 or more, and a link checker in CI.

## 8. On-page SEO

Lengths are counted in characters including spaces.

### Electricity bill estimator (`/`)

- Intent: estimate this month's bill before it arrives, or check a bill. Keywords: electricity bill calculator pakistan, lesco bill calculator, k electric bill calculator, iesco bill estimate, units to bill calculator.
- Title (52): `Electricity Bill Calculator Pakistan - Money Planner`
- Description (149): `Estimate your LESCO, IESCO or K-Electric bill from units used, with slab charges, taxes and a full breakdown. Free, private and runs in your browser.`
- H1: Electricity Bill Calculator for Pakistan
- Intro: Enter your units and distribution company to see an estimated bill line by line. It shows how close you are to the next slab and what that would cost. Tariffs come from a dated data file you can check.
- How to use: 1. Pick your company and consumer type. 2. Enter units or meter readings. 3. Read the breakdown and the next-slab warning. 4. Copy or print it.
- FAQ: Why is my bill higher than the estimate? What is a protected consumer? What is fuel price adjustment? How many units move me to the next slab? Which month's tariff is used?
- Related: monthly-household-budget-planner, inflation-impact-calculator-pkr, savings-goal-planner.

### Islamic inheritance calculator (`/islamic-inheritance-calculator/`)

- Intent: find each heir's share of an estate. Keywords: islamic inheritance calculator, wirasat calculator, inheritance share of daughter in islam, mirath calculator, hanafi inheritance shares.
- Title (55): `Islamic Inheritance Calculator (Mirath) - Money Planner`
- Description (147): `See each heir's Islamic inheritance share as a fraction, percent and rupee amount, with the rule that applies. Free, private, runs in your browser.`
- H1: Islamic Inheritance Calculator
- Intro: Enter the estate and the surviving relatives to see each heir's share. Every share shows its fraction and the rule behind it. It is arithmetic help to discuss with a scholar, not a fatwa.
- How to use: 1. Enter the estate and deduct debts and bequests. 2. Tick the heirs and counts. 3. Read the shares table. 4. Print it for the family meeting.
- FAQ: What share does a daughter get? Does a wife inherit if there are children? What are aul and radd? Can I leave more than a third in a will? Does this replace a succession certificate?
- Related: zakat-calculator, gold-price-per-tola-calculator, profit-sharing-calculator-for-partners.

### Rent split calculator (`/rent-split-calculator/`)

- Intent: split shared rent fairly. Keywords: rent split calculator, split rent by room size, fair rent calculator roommates, shared flat rent split.
- Title (45): `Rent Split Calculator by Room - Money Planner`
- Description (149): `Split rent fairly by room size, attached bath and other features, then share utilities. Copy a WhatsApp summary for flatmates. Free, runs in browser.`
- H1: Rent Split Calculator by Room Size
- Intro: Enter the rent and each room's size and features to get a fair share per person. Bills can be split equally or by person. The reasoning is shown so nobody feels cheated.
- How to use: 1. Enter rent and bills. 2. Add rooms with sizes. 3. Adjust the weights. 4. Copy the summary.
- FAQ: Is splitting by room size fair? How do I value an attached bathroom? What if someone moves in mid-month? Should the deposit be split the same way?
- Related: trip-bill-splitter, monthly-household-budget-planner.

### Trip bill splitter (`/trip-bill-splitter/`)

- Intent: settle group expenses. Keywords: bill splitter, split expenses with friends, settle up calculator, trip expense splitter, itemised bill split.
- Title (48): `Trip Bill Splitter and Settle Up - Money Planner`
- Description (153): `Split trip and group expenses equally, by shares or by item with tax and tip, then settle up in the fewest payments. Free, private, runs in your browser.`
- H1: Trip Bill Splitter and Settle Up
- Intro: Add who paid for what, choose how each bill is split, and see who owes whom in the fewest transfers. Works with several currencies. Share the result on WhatsApp.
- How to use: 1. Create a group and add people. 2. Add expenses with the payer and split method. 3. Read "Who Owes Whom". 4. Mark transfers settled.
- FAQ: How are the fewest payments worked out? Can I split one item between only some people? How do I record a partial payment? Can I use dollars and rupees on one trip? Is my data uploaded?
- Related: fuel-trip-cost-calculator, rent-split-calculator, wedding-budget-planner.

### Wedding budget planner (`/wedding-budget-planner/`)

- Intent: plan and track wedding spending. Keywords: wedding budget calculator pakistan, mehndi barat walima budget, catering per head calculator, wedding expense planner.
- Title (55): `Wedding Budget Planner: Mehndi, Barat, Walima - Planner`
- Description (149): `Plan Mehndi, Barat and Walima costs by guest count, split the budget by category and track vendor advances and balances due. Free and private online.`
- H1: Wedding Budget Planner for Mehndi, Barat and Walima
- Intro: Set a target, add events and guest counts, and see catering, venue and other costs per function. Track advances paid to vendors and what is still due. Export a payment calendar.
- How to use: 1. Pick a template. 2. Enter guests and per-head rates. 3. Add vendors and advances. 4. Check the payment schedule.
- FAQ: How much should catering take of a wedding budget? How do I track vendor advances? Can both families plan separately? Can I export payment dates to my phone calendar?
- Related: trip-bill-splitter, savings-goal-planner, monthly-household-budget-planner.

### Fuel trip cost calculator (`/fuel-trip-cost-calculator/`)

- Intent: budget a road trip or travel plan. Keywords: trip cost calculator, petrol cost calculator for trip, fuel cost per km pakistan, northern areas trip budget, umrah trip budget.
- Title (53): `Trip Cost Calculator: Fuel and Budget - Money Planner`
- Description (153): `Work out fuel cost from distance, km per litre and petrol price, then add hotel, food and tolls for a per-person trip budget. Free, runs in your browser.`
- H1: Trip Cost Calculator for Fuel and Travel Budget
- Intro: Add driving and flight legs, hotel nights and food to see the total trip cost and the cost per person. Prices are the ones you type, so they match your trip.
- How to use: 1. Pick a preset or start blank. 2. Enter travellers, days and legs. 3. Add stay, food and extras. 4. Copy or print the budget.
- FAQ: How is fuel cost per trip calculated? What km per litre should I use? How do I split shared and per-person costs? Can I track what I actually spent?
- Related: trip-bill-splitter, wedding-budget-planner, monthly-household-budget-planner.

### Grocery unit-price comparer (`/grocery-unit-price-comparer/`)

- Intent: find the cheaper pack. Keywords: unit price calculator, price per kg calculator, compare pack sizes, best value pack calculator, price per 100g.
- Title (48): `Unit Price Comparison Calculator - Money Planner`
- Description (152): `Compare price per kg, litre or piece across pack sizes, multipacks and bonus offers to find the cheapest option. Includes seer and maund. Free, private.`
- H1: Grocery Unit Price Comparison
- Intro: Type each pack's price and size to see the price per kg, litre or wash. Bonus packs and multipacks are compared fairly. The best value row is marked.
- How to use: 1. Add two or more packs. 2. Enter price, size and unit. 3. Read the best value banner. 4. Save the list for next month.
- FAQ: Is the bigger pack always cheaper? How are "20% extra" packs compared? What is a seer in grams? Can I compare washing powder per wash?
- Related: monthly-household-budget-planner, savings-goal-planner.

### Savings goal planner (`/savings-goal-planner/`)

- Intent: how much to save monthly. Keywords: savings goal calculator, monthly savings calculator, how long to save, target date savings planner.
- Title (49): `Savings Goal Calculator: Monthly Saving - Planner`
- Description (153): `Find how much to save each month to reach a goal by a date, or how long your monthly saving takes, with returns and inflation included. Free and private.`
- H1: Savings Goal Calculator
- Intro: Enter a goal and a date to see the monthly saving needed, or a monthly amount to see when you get there. Returns and inflation are optional. Plan several goals together.
- How to use: 1. Choose a mode. 2. Enter the goal and time or deposit. 3. Add return and inflation if you want. 4. Download the month-by-month plan.
- FAQ: How much should I save each month for a goal? Should I include inflation? What return should I enter? What if my goal is never reached?
- Related: monthly-household-budget-planner, inflation-impact-calculator-pkr, wedding-budget-planner.

### Bike installment calculator (`/bike-installment-calculator/`)

- Intent: compare bike instalment plans. Keywords: bike installment calculator, motorcycle installment plan pakistan, 70cc installment calculator, bike lease markup calculator.
- Title (52): `Bike Installment Calculator Pakistan - Money Planner`
- Description (153): `Compare bike instalment plans by down payment, monthly instalment and months. See the extra you pay over cash and the real yearly rate. Free and private.`
- H1: Bike Installment Calculator
- Intro: Enter the cash price and the dealer's plan to see the total you will pay and the extra over cash. Compare up to three plans side by side. The real yearly rate is worked out from your numbers.
- How to use: 1. Enter the cash price. 2. Enter each plan's down payment, instalment and months. 3. Compare totals and rates. 4. Print the comparison.
- FAQ: How much extra do I pay on instalments? What is the real yearly rate? Is a longer plan better? Should I save and buy cash instead?
- Related: savings-goal-planner, monthly-household-budget-planner, committee-bc-tracker.

### Profit-sharing calculator for partners (`/profit-sharing-calculator-for-partners/`)

- Intent: divide business profit between partners. Keywords: profit sharing calculator, partnership profit ratio, musharakah profit calculator, profit sharing between partners.
- Title (53): `Partnership Profit Sharing Calculator - Money Planner`
- Description (148): `Split business profit between partners by capital, time and work, with loss shared by capital. Print a statement for each partner. Free and private.`
- H1: Profit-Sharing Calculator for Partners
- Intro: List partners, their capital and who works in the business, then enter the profit. Each partner's share and drawings are shown. Losses follow the capital ratio.
- How to use: 1. Add partners and capital. 2. Choose the profit ratio. 3. Enter the profit or loss. 4. Print the statements.
- FAQ: How is profit shared in a partnership? Who bears a loss? How does a working partner get paid? What is the difference between mudarabah and musharakah?
- Related: islamic-inheritance-calculator, zakat-calculator.

### Inflation impact calculator (PKR) (`/inflation-impact-calculator-pkr/`)

- Intent: value of rupees over time. Keywords: pakistan inflation calculator, value of rupee over time, cpi calculator pakistan, inflation calculator pkr.
- Title (51): `Pakistan Inflation Calculator (PKR) - Money Planner`
- Description (155): `See what rupees are worth over time with Pakistan CPI data from the World Bank, or project future prices at your own inflation rate. Free, runs in browser.`
- H1: Pakistan Inflation Calculator
- Intro: Find what an old amount is worth today, or what today's price may be in future. Historical results use Pakistan CPI from the World Bank. The source and end year are shown.
- How to use: 1. Choose future cost or historical CPI. 2. Enter amount and years. 3. Read the result and chart. 4. Download or print.
- FAQ: What was Rs 1,000 in 2010 worth today? Where does the CPI data come from? Why is the latest year missing? How do I find the inflation rate between two prices?
- Related: savings-goal-planner, monthly-household-budget-planner, gold-price-per-tola-calculator.

### Zakat calculator (`/zakat-calculator/`)

- Intent: work out Zakat due. Keywords: zakat calculator pakistan, zakat on gold calculator, nisab calculator, zakat on savings, zakat calculator in tola.
- Title (48): `Zakat Calculator Pakistan (Tola) - Money Planner`
- Description (154): `Work out Zakat on gold, silver, cash and business stock in tola or grams, check the nisab with today's rate and print a record. Free, private, in browser.`
- H1: Zakat Calculator
- Intro: Enter your gold, silver, cash and business stock with today's rates to see if Zakat is due and how much. The nisab basis and its source are shown. Nothing is saved unless you ask.
- How to use: 1. Enter gold and silver weight. 2. Add cash, savings and stock. 3. Deduct debts due now. 4. Enter today's rates and read the result.
- FAQ: What is the nisab? Is Zakat due on jewellery I wear? Do I deduct loans? Which rate should I use? Does the bank deduct Zakat already?
- Related: gold-price-per-tola-calculator, islamic-inheritance-calculator, savings-goal-planner.

### Committee (BC) tracker (`/committee-bc-tracker/`)

- Intent: run a committee. Keywords: committee calculator, bc committee tracker, rotating savings tracker, committee payment sheet.
- Title (45): `Committee (BC) Tracker Online - Money Planner`
- Description (152): `Track a committee or BC: who has paid each month, whose turn it is and what is still due. Send WhatsApp reminders and print the sheet. Free and private.`
- H1: Committee (BC) Tracker
- Intro: Set up members, the monthly amount and the payout order. Tick payments each month and see who receives next. Everything stays on your phone.
- How to use: 1. Add members and amount. 2. Set or draw the payout order. 3. Tick payments monthly. 4. Send reminders.
- FAQ: How does a committee work? How do I draw the order fairly? Can a member take half a share? What if someone leaves?
- Related: savings-goal-planner, monthly-household-budget-planner, bike-installment-calculator.

### Cheque amount in words (`/cheque-amount-in-words/`)

- Intent: write a cheque amount. Keywords: amount in words, number to words in rupees, cheque amount in words pakistan, amount in words urdu, lakh in words.
- Title (50): `Cheque Amount in Words (PKR, Urdu) - Money Planner`
- Description (148): `Turn any rupee amount into words for a cheque, in English with lakh and crore or in Urdu. Copy it or print a preview. Free and runs in your browser.`
- H1: Cheque Amount in Words
- Intro: Type an amount to see it written in words the way Pakistani banks expect. Choose lakh and crore or million style. Urdu words are shown too.
- How to use: 1. Type the amount. 2. Choose the style and "Only". 3. Copy the words. 4. Print the preview if needed.
- FAQ: How do I write 1,25,000 in words? Should I write "Only" at the end? How are paisa written? How do I write the amount in Urdu?
- Related: monthly-household-budget-planner, committee-bc-tracker.

### Gold price per tola calculator (`/gold-price-per-tola-calculator/`)

- Intent: convert tola and value gold. Keywords: tola to gram, gold price per tola calculator, masha ratti to gram, gold value calculator pakistan.
- Title (46): `Gold Price per Tola Calculator - Money Planner`
- Description (150): `Convert tola, masha and ratti to grams and back, and estimate gold value from a rate per tola or per 10 grams. Free, private and runs in your browser.`
- H1: Gold Price per Tola Calculator
- Intro: Convert between tola, masha, ratti, grams and troy ounces. Enter today's rate to estimate value. Making charges and taxes are not included.
- How to use: 1. Enter the weight. 2. Pick the units. 3. Add a rate per tola or per 10 grams. 4. Read the value and breakdown.
- FAQ: How many grams in a tola? How many masha in a tola? Why do jewellers quote per 10 grams? Does the value include making charges?
- Related: zakat-calculator, inflation-impact-calculator-pkr.

### Monthly household budget planner (`/monthly-household-budget-planner/`)

- Intent: plan a monthly budget. Keywords: monthly budget planner pakistan, 50 30 20 budget calculator, household budget calculator, needs wants savings.
- Title (48): `Monthly Household Budget Planner - Money Planner`
- Description (152): `Split monthly income into needs, wants and savings with the 50/30/20 rule or your own split, list real expenses and spot overspending. Free and private.`
- H1: Monthly Household Budget Planner
- Intro: Add every earner's income and your monthly expenses to see targets for needs, wants and savings. Over-spending shows straight away. Charts compare the plan with real spending.
- How to use: 1. Add earners. 2. Choose a rule. 3. List expenses. 4. Check the gaps and charts.
- FAQ: What is the 50/30/20 rule? Does it work on a Pakistani salary? How do I budget with two earners? What is zero-based budgeting?
- Related: savings-goal-planner, inflation-impact-calculator-pkr, wedding-budget-planner.

### Site pages

| Page | Title | Description |
|---|---|---|
| Home | `Money Planner: Household Money Tools for Pakistan` (49) | `Free household money tools for Pakistani families: budget, bills, wedding and trip planning, Zakat, gold in tola and savings goals. Private, in browser.` (152) |
| About | `About Money Planner - Who Builds It and Why` (43) | `Money Planner is built by Shoaib Arif as free, private household money tools for Pakistani families. Read why nothing you type ever leaves your browser.` (152) |
| Contact | `Contact Money Planner - Email and Profiles` (42) | `Reach the person who builds Money Planner by email or through GitHub and LinkedIn. Report a wrong tariff, a Zakat question or a bug in any of the tools.` (152) |
| Privacy | `Privacy Policy - Money Planner` (30) | `How Money Planner handles your data: calculations stay in your browser, saved plans live in localStorage, and analytics run only after you give consent.` (152) |
| Cookies | `Cookie and Storage Policy - Money Planner` (41) | `Every cookie and localStorage key Money Planner uses, what each one stores, how long it lasts and how to clear saved budgets, trips and committee data.` (151) |
| Sponsors | `Sponsor Money Planner - Reach Pakistani Families` (48) | `Put your brand beside free money tools used by Pakistani households. See how sponsor slots work, who sponsors today and how to get in touch about one.` (150) |

### Blog outlines

**1. `/blog/zakat-on-jewellery-in-tola/`**

- Angle: a family in Lahore working out Zakat on wedding jewellery weighed in tola, with 22K gold and savings in two banks.
- Sections: why tola still matters; converting tola, masha and ratti; valuing 22K from a 24K rate; which assets count; deducting debts due now; a worked example with the user's own rate; common mistakes (using the selling rate, forgetting cash at home); short FAQ.
- Links: zakat-calculator, gold-price-per-tola-calculator, savings-goal-planner, the electricity post, and a sister link to shopcalc for shopkeepers valuing stock.
- Verify first: the nisab weights and jewellery rulings with a named scholarly source; the bank Zakat deduction rules from the official notification; take real jeweller rate screenshots with the date.

**2. `/blog/how-electricity-slabs-change-your-bill/`**

- Angle: why 1 extra unit can raise a bill sharply, shown with a real LESCO or IESCO bill photo (personal details blurred) and the estimator.
- Sections: reading the bill lines; protected and non-protected; the slab cliff; fuel price adjustment; a monthly tracking habit; common mistakes; FAQ.
- Links: the electricity estimator (`/`), monthly-household-budget-planner, inflation-impact-calculator-pkr, the Zakat post, and buildcalc or solarcalc as sister sites.
- Verify first: the current NEPRA tariff notification and DISCO schedule, with the date checked; the protected-consumer rule as currently notified.

## 9. Quality bar: not vibe coded

**Writing.**

- No em dashes or en dashes anywhere, including JSON-LD and OG text.
- None of the banned phrases in `docs/PROJECT_RULES.md` ("unlock", "seamless", "elevate", "delve", "robust", "in today's fast-paced world" and the rest).
- No fake testimonials, user counts, "trusted by" claims or statistics without a source.
- Write like someone who keeps the household diary: "Rs 4,500 for the gas bill in January", "Barat for 350 guests in a Gujranwala marquee", "committee of 10 in the office, Rs 10,000 a month". Use real city names and units (tola, seer, kWh, lakh).
- Religious content uses respectful, neutral wording and always names its source; no rulings are written by the site itself.

**Design.**

- No gradient hero, no stock photos of smiling families, no emoji icons, no lorem ipsum.
- No default component-library look: custom inputs with the ivory surface, the coin-edge divider and serif result figures.
- 8 px spacing scale everywhere; tables use 1 px hairlines, not zebra stripes.
- Real empty states with a loaded example, never a blank form.

**Code.**

- TypeScript strict; no `any` in calculation code.
- Pure calculation functions in `lib/` (`lib/electricity`, `lib/zakat`, `lib/inheritance`, `lib/committee`, `lib/cheque-words`, plus the existing folders) with unit tests using worked examples: a 199-unit and a 201-unit bill (with verified tariffs), the "wife, 2 sons, 1 daughter" estate, a below-nisab case, a 1,25,000 cheque, a committee with half shares, and edge cases (zero, negative, huge, rollover).
- No dead code or commented-out blocks; old `shop-split:` and `retire-goals:` keys migrated, then the read code removed after two releases.
- `node scripts/check-bundle.mjs` passes for every route.

**Accuracy.**

- Each formula has a test and a code comment with its source (NEPRA notification number, World Bank series code, fiqh reference checked by a scholar).
- Tariffs, nisab basis, gold and silver rate prompts and any tax lines live in one dated data file, `lib/data/rates.ts`, with `lastChecked` shown on the page ("Tariffs last checked 1 January 2027"). Anything not verified is hidden, not guessed.

## 10. Definition of done

- [ ] All 16 tools finished and `ready: true`, including the 8 coming-soon specs in section 3.
- [ ] The Upgrades for the 8 finished tools are done or ticketed with a reason.
- [ ] Tariff, nisab and Islamic rule data verified with sources and `lastChecked` dates; unverified items hidden.
- [ ] `theme.accent` set to `#047857`; fonts, tokens, stacked layout and coin-edge signature applied.
- [ ] Logo files in `public/brand/` (svg, dark svg, horizontal lockup, favicon.ico, apple-touch-icon 180, og 1200x630).
- [ ] 11 locales live with native titles, descriptions, H1s, intros and FAQs; RTL checked in `ar` and `ur`; lakh grouping in `ur` and `hi`.
- [ ] hreflang for 11 locales plus `x-default`, locale sitemaps, robots.txt, canonical URLs.
- [ ] JSON-LD validated (WebSite, Organization, WebApplication, BreadcrumbList, FAQPage, HowTo where shown).
- [ ] Custom 404 with tool search.
- [ ] Accessibility: keyboard-only pass, screen reader pass (NVDA and TalkBack), axe with zero serious issues, contrast table above still true.
- [ ] Unit tests pass for every calculation in `lib/`; bundle check passes.
- [ ] Lighthouse 95 or more in all four categories on home and three tool pages, mobile.
- [ ] Legal pages (privacy, cookies, terms, disclaimer with money and religious-content notes), about, contact, sponsors and the sponsor list on every tool page.
- [ ] Two blog posts published with verified facts.
- [ ] Deployed to https://toolvanta-moneycalc.netlify.app with Search Console and Bing verified.

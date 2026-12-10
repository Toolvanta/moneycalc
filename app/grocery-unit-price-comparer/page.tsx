import type { Faq } from "#shared/seo";
import { pageMetadata } from "#shared/seo";
import { ToolPage, type Step } from "#shared/ui";
import { site } from "../../site.config";
import { Tool } from "./Tool";

const SLUG = "grocery-unit-price-comparer";
export const metadata = pageMetadata(site, SLUG);

const STEPS: Step[] = [
  {
    title: "Enter price, pack count & size",
    text: "Fill in each product's price, number of packs (e.g. 3 × 500 g), and unit, or use Quick Add with an expression like \"3 x 500 g + 20%\".",
  },
  {
    title: "Include bonus free %",
    text: "If a promo pack offers +20% extra free, enter 20 in Free extra so the comparison uses the true total quantity.",
  },
  {
    title: "Toggle per-100 g or sort",
    text: "Switch between per kg/litre and per 100 g/ml for small items, or click Sort by best value to rank every option.",
  },
  {
    title: "Save your comparison list",
    text: "Save recurring grocery or detergent comparisons in your browser so you can check prices on your next shopping trip.",
  },
];

const FAQS: Faq[] = [
  {
    q: "How do I calculate unit price?",
    a: "Divide the total price by the total quantity in a common base unit. For example, a 500 g pack priced at Rs 260 costs 260 ÷ 0.5 kg = Rs 520 per kg (or Rs 52 per 100 g).",
  },
  {
    q: "Is the bigger pack always cheaper per unit?",
    a: "Not always. Retailers often discount standard family sizes or run multipack promotions where two 500 g packs cost less per kg than a 2 kg tub. Checking the unit price catches fake bulk bargains immediately.",
  },
  {
    q: "How do I compare multipacks and bonus free packs?",
    a: "Multiply pack count by pack size, then multiply by (1 + Bonus % ÷ 100) before dividing the price. A 3 × 500 g bundle with +20% free gives 3 × 500 × 1.20 = 1,800 g (1.8 kg) in total.",
  },
  {
    q: "How do I compare grams, ounces, and seer/maund?",
    a: "Everything in the weight group converts automatically to grams: 1 kg = 1,000 g, 1 oz = 28.35 g, 1 lb = 453.59 g, 1 standard seer = 933.11 g (1/40th of a 37.3242 kg maund), and the 40 kg market maund is also included.",
  },
  {
    q: "What is price per use mode?",
    a: "For items like laundry detergent, dishwasher tablets, or toilet rolls, pack weight can be misleading if one brand is concentrated. Comparing price per wash, tablet, roll, sheet, or use tells you what each load or serving really costs.",
  },
];

const ABOUT = (
  <>
    <h2>Why Unit Price Beats Sticker Price at the Shelf</h2>
    <p>
      Brands constantly change package weights (&ldquo;shrinkflation&rdquo;), mix metric and imperial labels, or bundle
      items into multipacks and &ldquo;+20% extra free&rdquo; promos. Comparing the raw shelf price almost always
      hides which option actually gives you more product for your money.
    </p>
    <h3>Unit Price Formula</h3>
    <ul>
      <li>
        <strong>Total Effective Quantity</strong> = <code>Packs × Size per Pack × (1 + Free Extra % ÷ 100)</code>
      </li>
      <li>
        <strong>Unit Price</strong> = <code>Total Price ÷ Total Effective Quantity (in target unit)</code>
      </li>
      <li>
        <strong>% More Expensive vs. Best</strong> ={" "}
        <code>((Item Unit Price ÷ Best Unit Price) − 1) × 100</code>
      </li>
    </ul>
    <h3>Common Shelf-Label Tricks to Watch For</h3>
    <ul>
      <li>
        <strong>Fake bulk discounts:</strong> A 1.5 kg &ldquo;Value Tub&rdquo; is frequently priced higher per kg than a
        discounted 500 g refill pouch right next to it.
      </li>
      <li>
        <strong>Mixed units across brands:</strong> Imported jars listed in <code>oz</code> or <code>fl oz</code> sitting
        beside local packs in <code>g</code> or <code>ml</code>, or wholesale rates quoted per <code>seer</code> (933 g)
        or <code>maund</code> (37.32 kg / 40 kg) versus retail <code>kg</code> bags.
      </li>
      <li>
        <strong>Concentrated formulas:</strong> A 1-litre concentrated detergent rated for 40 washes beats a 2-litre
        diluted bottle rated for 35 washes when compared by <em>price per wash</em>.
      </li>
    </ul>
    <h3>Worked Example</h3>
    <p>
      Suppose Brand A sells a 500 g coffee jar for <strong>Rs 1,100</strong> (Rs 220 per 100 g). Brand B sells a{" "}
      <strong>2 × 200 g</strong> twin-pack with <strong>+25% extra free</strong> for <strong>Rs 1,000</strong>. The
      effective weight of Brand B is <code>2 × 200 × 1.25 = 500 g</code>, making Brand B{" "}
      <strong>Rs 200 per 100 g</strong> — 10% cheaper per gram even though the pack looked smaller on the shelf.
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

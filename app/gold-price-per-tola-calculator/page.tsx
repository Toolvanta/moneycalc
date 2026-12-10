import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { site } from "../../site.config";
import { Prose } from "../_components/mp/Prose";
import type { ToolCopy } from "../../content/types";
import en from "../../messages/en/gold-price-per-tola-calculator.json";
import { Tool } from "./Tool";

const SLUG = "gold-price-per-tola-calculator";
const copy: ToolCopy = en;
export const metadata = pageMetadata(site, SLUG, { title: copy.title, description: copy.description });

export default function Page() {
  return (
    <ToolPage
      site={site}
      slug={SLUG}
      titleOverride={copy.h1}
      introOverride={copy.intro}
      steps={copy.steps}
      faqs={copy.faqs}
      about={<Prose blocks={copy.about} />}
    >
      <Tool />
    </ToolPage>
  );
}

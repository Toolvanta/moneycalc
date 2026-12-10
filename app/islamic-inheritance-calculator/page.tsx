import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { site } from "../../site.config";
import { Prose } from "../_components/mp/Prose";
import { RateStatus } from "../_components/mp/RateStatus";
import type { ToolCopy } from "../../content/types";
import { INHERITANCE_DATA } from "../../lib/data/rates";
import en from "../../messages/en/islamic-inheritance-calculator.json";
import { Tool } from "./Tool";

const SLUG = "islamic-inheritance-calculator";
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
      belowTool={
        <div className="tk-wrap">
          <RateStatus
            items={[
              { label: "Hanafi rule set", ...INHERITANCE_DATA.ruleSet },
              { label: "Bequest limit (one third)", ...INHERITANCE_DATA.bequestCap },
            ]}
          />
        </div>
      }
    >
      <Tool />
    </ToolPage>
  );
}

import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { site } from "../../site.config";
import { Prose } from "../_components/mp/Prose";
import { RateStatus } from "../_components/mp/RateStatus";
import type { ToolCopy } from "../../content/types";
import en from "../../messages/en/profit-sharing-calculator-for-partners.json";
import { Tool } from "./Tool";

const SLUG = "profit-sharing-calculator-for-partners";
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
              {
                label: "Loss by capital ratio, mudarabah and musharakah rules",
                status: "needs-verification",
                source: "Commonly taught Islamic partnership rules; to confirm with a scholar and against State Bank of Pakistan Islamic banking guidance",
                lastChecked: "",
              },
            ]}
          />
        </div>
      }
    >
      <Tool />
    </ToolPage>
  );
}

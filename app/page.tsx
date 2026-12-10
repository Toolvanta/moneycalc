import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { site } from "../site.config";
import { ElectricityTool } from "./_components/electricity/ElectricityTool";
import { Prose } from "./_components/mp/Prose";
import { RateStatus } from "./_components/mp/RateStatus";
import type { ToolCopy } from "../content/types";
import en from "../messages/en/electricity.json";

const SLUG = "";
const copy: ToolCopy = en;
export const metadata = pageMetadata(site, SLUG, { title: copy.title, description: copy.description });

function ToolGroups() {
  const bySlug = new Map(site.tools.filter((t) => t.ready && t.slug).map((t) => [t.slug, t]));
  return (
    <section className="tk-section tk-wrap mp-groups" aria-labelledby="mp-groups-title">
      <h2 id="mp-groups-title">Household money tools for Pakistani families</h2>
      <p>
        Bills, budgets, weddings, trips, savings, gold, Zakat and inheritance, each worked out in your browser. Pick a tool below;
        nothing you type is uploaded.
      </p>
      {site.navGroups?.map((g) => {
        const tools = g.slugs.map((s) => bySlug.get(s)).filter((t) => t !== undefined);
        if (!tools.length) return null;
        return (
          <div key={g.label} className="mp-band">
            <h3>{g.label}</h3>
            <ul>
              {tools.map((t) => (
                <li key={t.slug}>
                  <Link href={`/${t.slug}/`}>
                    <strong>{t.name}</strong>
                    <span>{t.tagline ?? t.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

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
        <>
          <div className="tk-wrap">
            <RateStatus
              items={[
                {
                  label: "Electricity tariffs",
                  status: "needs-verification",
                  source:
                    "NEPRA tariff determination and each DISCO schedule of tariff. No tariff is bundled yet, so type the rates printed on your bill",
                  lastChecked: "",
                },
              ]}
            />
          </div>
          <ToolGroups />
        </>
      }
    >
      <ElectricityTool />
    </ToolPage>
  );
}

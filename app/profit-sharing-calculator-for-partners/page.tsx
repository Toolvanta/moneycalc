import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { site } from "../../site.config";

const SLUG = "profit-sharing-calculator-for-partners";
export const metadata = pageMetadata(site, SLUG);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG}>
      <p className="tk-muted">
        Coming soon. Build this tool in app/profit-sharing-calculator-for-partners/page.tsx, then set ready: true for it in site.config.ts.
      </p>
    </ToolPage>
  );
}

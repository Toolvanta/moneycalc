import type { Faq } from "#shared/seo";
import type { Step } from "#shared/ui";
import type { ProseBlock } from "../app/_components/mp/Prose";

/** Page copy for one tool in one locale, stored in messages/<locale>/<slug>.json. */
export type ToolCopy = {
  /** <title>, 60 characters or fewer, brand last. */
  title: string;
  /** Meta description, 140 to 160 characters. */
  description: string;
  h1: string;
  intro: string;
  steps: Step[];
  faqs: Faq[];
  about: ProseBlock[];
};

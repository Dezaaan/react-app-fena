import { ROUTES } from "@/app/router/routes";
import type { PageContent } from "@/shared/content/types";

export default {
  sections: [
    {
      heading: "What Fena is",
      blocks: [
        {
          type: "paragraph",
          text: "Fena is a new application. This page describes it once its first features are in place.",
        },
      ],
    },
    {
      heading: "Questions",
      blocks: [
        {
          type: "paragraph",
          text: "Missing something, or found a problem? Let us know.",
        },
        {
          type: "links",
          links: [{ label: "Contact us", href: ROUTES.CONTACT }],
        },
      ],
    },
  ],
} satisfies PageContent;

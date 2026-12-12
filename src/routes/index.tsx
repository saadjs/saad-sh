import { createFileRoute } from "@tanstack/react-router";
import { siteConfig } from "#/site.config";
import { Sky } from "#/components/sky/Sky";
import { absoluteUrl } from "#/lib/utils";
import css from "#/components/sky/sky.css?url";

const { title, description, cardAlt } = siteConfig.sky;
const card = absoluteUrl("/og/murmuration.jpg", siteConfig.url);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:image", content: card },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:alt", content: cardAlt },
      { name: "twitter:image", content: card },
      { name: "twitter:image:alt", content: cardAlt },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [
      { rel: "canonical", href: siteConfig.url },
      { rel: "stylesheet", href: css },
      ...(import.meta.env.PROD
        ? ["Geist", "Fraunces"].map((font) => ({
            rel: "preload",
            href: `/fonts/${font}.woff2`,
            as: "font",
            type: "font/woff2",
            crossOrigin: "anonymous" as const,
          }))
        : []),
    ],
  }),
  component: Sky,
});

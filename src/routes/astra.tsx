import { createFileRoute } from "@tanstack/react-router";
import { Showcase } from "#/components/astra/Showcase";
import css from "#/components/astra/astra.css?url";
import { builds, reel } from "#/lib/astra";
import { absoluteUrl } from "#/lib/utils";
import { siteConfig } from "#/site.config";

const { astra: copy, routes, url } = siteConfig;
const page = absoluteUrl(routes.astra, url);

export const Route = createFileRoute("/astra")({
  validateSearch: (search): { build?: string } => {
    const selected = builds.find((item) => item.id === search.build);
    return selected ? { build: selected.id } : {};
  },
  head: ({ match }) => {
    const selected = builds.find((item) => item.id === match.search.build);
    const title = selected ? `${selected.name} — ${copy.title}` : copy.title;
    const description = selected?.description ?? copy.description;
    const card = absoluteUrl(selected?.card ?? reel.poster, url);
    const alt = selected?.card ? `${title} · ${selected.stack.join(" · ")}` : copy.cardAlt;
    return {
      meta: [
        { title: `${title} | ${siteConfig.name}` },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: selected ? `${page}?build=${selected.id}` : page },
        { property: "og:image", content: card },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:alt", content: alt },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: card },
        { name: "twitter:image:alt", content: alt },
      ],
      links: [
        { rel: "canonical", href: page },
        { rel: "stylesheet", href: css },
        { rel: "preload", as: "image", href: (selected ?? builds[0]).image },
      ],
    };
  },
  component: AstraPage,
});

function AstraPage() {
  const { build } = Route.useSearch();
  const index = builds.findIndex((item) => item.id === build);
  return <Showcase index={Math.max(index, 0)} />;
}

import { createFileRoute } from "@tanstack/react-router";
import { newsletterEnabled } from "#/lib/features.server";
import { getAllPosts } from "#/lib/posts";
import { projects, projectSlug } from "#/lib/projects";
import { siteConfig } from "#/site.config";
import { absoluteUrl } from "#/lib/utils";

// https://llmstxt.org — an index an agent can read instead of scraping the HTML.
async function renderLlmsTxt(): Promise<Response> {
  const posts = await getAllPosts();
  const { routes } = siteConfig;

  const lines = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    `Personal site of ${siteConfig.author.name}, ${siteConfig.author.occupation}. Every post is available as markdown at the same URL with a \`.md\` suffix.`,
    "",
    "## Posts",
    "",
    ...posts.map((post) => {
      const url = absoluteUrl(`${routes.posts}/${post.slug}.md`, siteConfig.url);
      const summary = post.metadata.description ? `: ${post.metadata.description}` : "";
      return `- [${post.metadata.title}](${url})${summary}`;
    }),
    "",
    "## Projects",
    "",
    ...projects.map((project) => {
      const url = `${absoluteUrl(routes.projects, siteConfig.url)}#${projectSlug(project.name)}`;
      return `- [${project.name}](${url}): ${project.description}`;
    }),
    "",
    "## Pages",
    "",
    `- [All posts](${absoluteUrl(routes.posts, siteConfig.url)}): Full archive, newest first.`,
    `- [About](${absoluteUrl(routes.about, siteConfig.url)}): ${siteConfig.aboutPage.description}`,
    `- [Projects](${absoluteUrl(routes.projects, siteConfig.url)}): ${siteConfig.projectsPage.description}`,
    `- [${siteConfig.astra.title}](${absoluteUrl(routes.astra, siteConfig.url)}): ${siteConfig.astra.description}`,
    `- [Tags](${absoluteUrl(routes.tags, siteConfig.url)}): ${siteConfig.tagsPage.description}`,
    ...(newsletterEnabled()
      ? [
          `- [Newsletter](${absoluteUrl(routes.newsletter, siteConfig.url)}): ${siteConfig.newsletter.page.description}`,
        ]
      : []),
    "",
    "## Optional",
    "",
    `- [RSS feed](${absoluteUrl(routes.feed, siteConfig.url)}): Full post feed.`,
    `- [Sitemap](${absoluteUrl(routes.sitemap, siteConfig.url)}): Every indexed URL.`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: () => renderLlmsTxt(),
    },
  },
});

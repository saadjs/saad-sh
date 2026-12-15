import type { FileRoutesByTo } from "#/routeTree.gen";
import { siteConfig } from "#/site.config";
import { slugifyTag } from "#/lib/utils";

export type ProjectLink = {
  label: string;
  href: string;
};

export type Project = {
  name: string;
  description: string;
  tags: string[];
  links: ProjectLink[];
};

export const projects: Project[] = [
  {
    name: "Flightlog",
    description:
      "Hourly breakdown of commands, tool calls, token usage, and estimated API costs during GPT-6.3 Astra’s launch weekend.",
    tags: ["TypeScript", "AI", "Visualization"],
    links: [
      { label: "Live", href: "https://astra.saad.sh/" },
      { label: "GitHub", href: "https://github.com/saadjs/astra-6.3-launch-weekend" },
    ],
  },
  {
    name: "TinyLM",
    description:
      "Train a tiny language model on your own writing and watch it predict the next word in your browser.",
    tags: ["TypeScript", "AI", "Web"],
    links: [
      { label: "Live", href: "https://tinylm.saad.sh/" },
      { label: "GitHub", href: "https://github.com/saadjs/tinylm" },
    ],
  },
  {
    name: "Linefire",
    description: "Minimalist 2D shooter with two endless modes, Crossfire and Rooftop.",
    tags: ["JavaScript", "Game", "Web"],
    links: [
      { label: "Live", href: "https://linefire.saad.sh/" },
      { label: "GitHub", href: "https://github.com/saadjs/linefire" },
    ],
  },
  {
    name: "Velocity",
    description:
      "Pilot an anti-gravity craft 30 km from Cirrus City to orbit, choosing your route at each fork.",
    tags: ["TypeScript", "Three.js", "Game"],
    links: [
      { label: "Live", href: "https://velocity.saad.sh/" },
      { label: "GitHub", href: "https://github.com/saadjs/velocity" },
    ],
  },
  {
    name: "Margins",
    description:
      "Draw bridges, dodge ink monsters, and fly paper planes across an endless notebook.",
    tags: ["TypeScript", "Game", "Web"],
    links: [
      { label: "Live", href: "https://margins.saad.sh/" },
      { label: "GitHub", href: "https://github.com/saadjs/margins" },
    ],
  },
  {
    name: "Ghost Race",
    description:
      "Race your previous sprint over 100, 200, or 400 meters and hear how far ahead or behind you are.",
    tags: ["TypeScript", "Game", "Web"],
    links: [
      { label: "Live", href: "https://ghost-race.saad.sh/" },
      { label: "GitHub", href: "https://github.com/saadjs/ghost-race" },
    ],
  },
  {
    name: "Bashmati",
    description: "Minimal coding agent harness built around one loop and one Bash tool.",
    tags: ["TypeScript", "CLI", "AI"],
    links: [
      { label: "GitHub", href: "https://github.com/saadjs/bashmati" },
      { label: "Post", href: "/posts/tiniest-agent-harness" },
    ],
  },
  {
    name: "Pane",
    description:
      "Native macOS menu-bar app for switching apps and arranging windows with customizable keyboard shortcuts.",
    tags: ["Swift", "SwiftUI", "macOS"],
    links: [
      { label: "GitHub", href: "https://github.com/saadjs/pane-wm" },
      {
        label: "Homebrew",
        href: "https://github.com/saadjs/homebrew-tap/blob/main/Casks/pane.rb",
      },
    ],
  },
  {
    name: "Hush",
    description:
      "Ultra-minimal native Safari content blocker for iPhone, iPad, and Mac that ships its rules offline and makes no network requests.",
    tags: ["Swift", "Safari", "iOS & macOS"],
    links: [
      {
        label: "App Store",
        href: "https://apps.apple.com/us/app/hush-minimal-content-blocker/id6806835360",
      },
      { label: "GitHub", href: "https://github.com/saadjs/hush" },
      {
        label: "Homebrew",
        href: "https://github.com/saadjs/homebrew-tap/blob/main/Casks/hush.rb",
      },
    ],
  },
  {
    name: "Octobase",
    description:
      "Browser extension for Chrome, Firefox, and Safari that replaces the GitHub homepage feed with a read-only dashboard of review requests, open pull requests, and assigned issues.",
    tags: ["TypeScript", "WXT", "Chrome & Safari"],
    links: [
      {
        label: "Chrome Web Store",
        href: "https://chromewebstore.google.com/detail/octobase/mgipbfmankhlkpeioipbgibidppifnec",
      },
      { label: "Docs", href: "https://saadjs.github.io/octobase/" },
      { label: "GitHub", href: "https://github.com/saadjs/octobase" },
      {
        label: "Homebrew",
        href: "https://github.com/saadjs/homebrew-tap/blob/main/Casks/octobase.rb",
      },
      {
        label: "Mac App Store",
        href: "https://apps.apple.com/us/app/octobase/id6805298048",
      },
    ],
  },
  {
    name: "Runway",
    description:
      "Minimal macOS menu-bar app that shows 5-hour and weekly usage limits for Claude Code and Codex.",
    tags: ["Swift", "SwiftUI", "macOS"],
    links: [
      { label: "GitHub", href: "https://github.com/saadjs/Runway" },
      {
        label: "Homebrew",
        href: "https://github.com/saadjs/homebrew-tap/blob/main/Casks/tokens-runway.rb",
      },
    ],
  },
  {
    name: "RunPace",
    description:
      "Native SwiftUI app for converting running pace, speed, and race targets across miles and kilometers.",
    tags: ["Swift", "SwiftUI", "iOS"],
    links: [
      {
        label: "App Store",
        href: "https://apps.apple.com/us/app/runpace-speed-converter/id6759844858",
      },
      { label: "GitHub", href: "https://github.com/saadjs/runpace" },
    ],
  },
  {
    name: "InDays",
    description:
      "Mobile app for tracking hybrid in-office days, workplace presence, and history over time.",
    tags: ["Expo", "React Native", "TypeScript"],
    links: [
      {
        label: "Features",
        href: "https://saadjs.github.io/in-days-docs/features.html",
      },
      {
        label: "MCP",
        href: "https://saadjs.github.io/in-days-docs/mcp.html",
      },
      {
        label: "App Store",
        href: "https://apps.apple.com/us/app/indays/id6754492547",
      },
    ],
  },
  {
    name: "agent-web-search",
    description:
      "Visual request builder for comparing OpenAI and Claude web search request payloads without using API keys.",
    tags: ["TypeScript", "AI", "Web"],
    links: [
      { label: "Live", href: "https://agent-web-search.saad.sh" },
      { label: "GitHub", href: "https://github.com/saadjs/agent-web-search" },
      { label: "Post", href: "/posts/how-web-search-works-in-ai-agents" },
    ],
  },
  {
    name: "ViewMD",
    description:
      "Native macOS Markdown viewer with a Quick Look extension for previewing Markdown files from Finder.",
    tags: ["Swift", "SwiftUI", "macOS"],
    links: [
      { label: "GitHub", href: "https://github.com/saadjs/view-md" },
      {
        label: "Homebrew",
        href: "https://github.com/saadjs/homebrew-tap/blob/main/Casks/view-md.rb",
      },
    ],
  },
  {
    name: "chrome-json-formtr",
    description:
      "Chrome extension that formats raw JSON responses with syntax highlighting, collapsible sections, themes, and copy/download actions.",
    tags: ["TypeScript", "Chrome", "DevTools"],
    links: [
      {
        label: "Chrome Web Store",
        href: "https://chromewebstore.google.com/detail/json-formtr/hcjipcjiddbnmjlabhdoppkgmphfmedc",
      },
      { label: "GitHub", href: "https://github.com/saadjs/chrome-json-formtr" },
      { label: "Post", href: "/posts/building-first-chrome-extension" },
    ],
  },
  {
    name: "kcal-cli",
    description:
      "Local-first calorie, macro, and nutrient tracking CLI built around Go and SQLite.",
    tags: ["Go", "SQLite", "CLI"],
    links: [
      { label: "Docs", href: "https://saadjs.github.io/kcal-cli/" },
      { label: "GitHub", href: "https://github.com/saadjs/kcal-cli" },
      {
        label: "Homebrew",
        href: "https://github.com/saadjs/homebrew-tap/blob/main/Formula/kcal.rb",
      },
    ],
  },
  {
    name: "genie-cli",
    description:
      "Command-line tool that turns plain English requests into shell commands using Claude or Codex backends.",
    tags: ["Go", "CLI", "AI"],
    links: [
      { label: "GitHub", href: "https://github.com/saadjs/genie-cli" },
      {
        label: "Homebrew",
        href: "https://github.com/saadjs/homebrew-tap/blob/main/Formula/genie.rb",
      },
    ],
  },
  {
    name: "saad.sh",
    description:
      "This site: a TanStack Start blog with Markdown posts published from the repository on Cloudflare Workers.",
    tags: ["TanStack Start", "D1", "Cloudflare"],
    links: [
      { label: "Live", href: "https://saad.sh" },
      { label: "GitHub", href: "https://github.com/saadjs/saad-sh" },
    ],
  },
  {
    name: "minimal-json-formatter",
    description: "Small JSON formatter for quickly cleaning up pasted JSON in the browser.",
    tags: ["TypeScript", "JSON", "Web"],
    links: [
      { label: "Live", href: "https://min-json-formatter.vercel.app/" },
      {
        label: "GitHub",
        href: "https://github.com/saadjs/minimal-json-formatter",
      },
    ],
  },
  {
    name: "unbg",
    description: "Image background removal experiment with a simple browser-first interface.",
    tags: ["CSS", "Image processing", "Web"],
    links: [{ label: "GitHub", href: "https://github.com/saadjs/unbg" }],
  },
  {
    name: "tinyfy-urls",
    description: "URL shortener built with Deno, Hono, Postgres, JSX, and SimpleCSS.",
    tags: ["Deno", "Hono", "Postgres"],
    links: [{ label: "GitHub", href: "https://github.com/saadjs/tinyfy-urls" }],
  },
];

const appRoutes = [
  "/",
  "/about",
  "/newsletter",
  "/posts",
  "/projects",
  "/tags",
] as const satisfies readonly (keyof FileRoutesByTo)[];

export type ProjectLinkTarget =
  | { kind: "post"; slug: string }
  | { kind: "route"; to: (typeof appRoutes)[number] }
  | { kind: "external"; href: string };

const siteOrigin = new URL(siteConfig.url).origin;

function internalPath(href: string): string | null {
  if (href.startsWith("/")) return href;

  try {
    const url = new URL(href);
    if (url.origin !== siteOrigin) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function resolveProjectLink(href: string): ProjectLinkTarget {
  const path = internalPath(href);
  if (!path) return { kind: "external", href };

  const post = path.match(/^\/posts\/([^/?#]+)\/?$/);
  if (post) return { kind: "post", slug: post[1] };

  const normalized = path.length > 1 ? path.replace(/\/$/, "") : path;
  const route = appRoutes.find((candidate) => candidate === normalized);
  if (route) return { kind: "route", to: route };

  return { kind: "external", href };
}

const fallbackSlug = "project";

function buildProjectSlugs(): Map<string, string> {
  const used = new Set<string>();
  const slugs = new Map<string, string>();

  for (const { name } of projects) {
    const base = slugifyTag(name) || fallbackSlug;
    let slug = base;
    for (let n = 2; used.has(slug); n += 1) slug = `${base}-${n}`;
    used.add(slug);
    slugs.set(name, slug);
  }

  return slugs;
}

const projectSlugs = buildProjectSlugs();

export function projectSlug(name: string): string {
  return projectSlugs.get(name) ?? (slugifyTag(name) || fallbackSlug);
}

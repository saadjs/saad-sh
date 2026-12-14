/// <reference types="@cloudflare/vitest-pool-workers/types" />

import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { builds } from "#/lib/astra";
// Pay Vite’s initial route compilation cost during suite setup. Every request
// then has the same five-second budget, regardless of test order.
import "#/router";

describe("Cloudflare Worker", () => {
  it("serves Saad's profile as JSON", async () => {
    const response = await exports.default.fetch("https://saad.sh/me");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toEqual({
      status: "building",
      dayJob: "enterprise engineering",
      nightMode: "tools + ideas",
      interests: ["AI Stuff", "CLIs", "automation"],
      programmingLanguages: ["TypeScript", "Python", "Go", "Swift"],
      livesBy: "Always building, always learning",
      links: {
        website: "https://saad.sh",
        linkedin: "https://linkedin.com/in/saadbash",
      },
    });
  });

  it("serves robots.txt from the Worker runtime", async () => {
    const response = await exports.default.fetch("https://saad.sh/robots.txt");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain");
    await expect(response.text()).resolves.toContain("Sitemap: https://saad.sh/sitemap.xml");
  });

  it("serves the post archive", async () => {
    const response = await exports.default.fetch("https://saad.sh/posts");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    // The heading is split around its highlighter span, so match the intro copy.
    await expect(response.text()).resolves.toContain(
      "Notes, experiments, and things I learned along the way.",
    );
  });

  it("serves llms.txt with markdown links for every post", async () => {
    const response = await exports.default.fetch("https://saad.sh/llms.txt");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain");
    await expect(response.text()).resolves.toContain(
      "https://saad.sh/posts/subagents-in-practice.md",
    );
  });

  it("serves a post as raw markdown", async () => {
    const response = await exports.default.fetch("https://saad.sh/posts/subagents-in-practice.md");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/markdown");

    const body = await response.text();
    expect(body).toContain("# Subagents: How They Work and When to Use Them");
    expect(body).toContain("Source: https://saad.sh/posts/subagents-in-practice");
    expect(body).not.toContain("export const metadata");
  });

  it("404s markdown for an unknown post", async () => {
    const response = await exports.default.fetch("https://saad.sh/posts/does-not-exist.md");

    expect(response.status).toBe(404);
  });

  it("serves the interactive sky with its own social card", async () => {
    const response = await exports.default.fetch("https://saad.sh/");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<h1 class="sky-name">Saad Bash</h1>');
    expect(html).toContain('href="/projects"');
    expect(html).toContain('href="/about"');
    expect(html).toContain('property="og:image" content="https://saad.sh/og/murmuration.jpg"');
    expect(html).toContain('property="og:image:type" content="image/jpeg"');
    expect(html).toContain('name="twitter:image" content="https://saad.sh/og/murmuration.jpg"');
    expect(html).not.toContain('content="https://saad.sh/og/site.png"');
  });

  it("serves the build index and project links without loading players", async () => {
    const response = await exports.default.fetch("https://saad.sh/astra");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('property="og:image" content="https://saad.sh/og/astra.jpg"');
    expect(html).not.toMatch(/<(?:iframe|video)\b/);
    for (const build of builds) {
      expect(html).toContain(`href="/astra?build=${build.id}"`);
      if (build.kind === "film") continue;
      expect(html).toContain(`href="${build.repo}"`);
      expect(html).toContain(`href="${build.live}"`);
      expect(html).toContain(build.deployment);
    }
  });

  it("renders the linked film and its metadata before hydration", async () => {
    const url = "https://saad.sh/astra?build=tuesday";
    const html = await (await exports.default.fetch(url)).text();
    expect(html).toContain('data-build="tuesday"');
    expect(html).toContain("<title>Tuesday — A weekend with Astra 6.3 | saad.sh</title>");
    expect(html).toContain(`property="og:url" content="${url}"`);
    expect(html).toContain('property="og:image" content="https://saad.sh/og/astra/tuesday.jpg"');
    expect(html).toContain('name="twitter:image" content="https://saad.sh/og/astra/tuesday.jpg"');
    expect(html).toContain('href="/media/astra/tuesday.mp4"');
    expect(html).toContain('rel="canonical" href="https://saad.sh/astra"');
  });

  it.each(["tinylm", "flightlog"])("serves a dedicated social card for %s", async (id) => {
    const build = builds.find((item) => item.id === id)!;
    const url = `https://saad.sh/astra?build=${id}`;
    const html = await (await exports.default.fetch(url)).text();
    const card = `https://saad.sh/og/astra/${id}.jpg`;
    expect(html).toContain(`data-build="${id}"`);
    expect(html).toContain(`property="og:url" content="${url}"`);
    expect(html).toContain(`property="og:image" content="${card}"`);
    expect(html).toContain(`property="og:image:alt" content="${build.cardAlt}"`);
    expect(html).toContain(`name="twitter:image" content="${card}"`);
    expect(html).toContain(`name="twitter:image:alt" content="${build.cardAlt}"`);
    expect(html).not.toMatch(/<(?:iframe|video)\b/);
  });

  it("falls back to the first build for an unknown id", async () => {
    const html = await (await exports.default.fetch("https://saad.sh/astra?build=missing")).text();
    expect(html).toContain(`data-build="${builds[0].id}"`);
    expect(html).toContain('property="og:url" content="https://saad.sh/astra"');
  });

  it.each(["/archive", "/about", "/projects", "/posts/subagents-in-practice"])(
    "uses the shared card in social metadata for %s",
    async (path) => {
      const response = await exports.default.fetch(`https://saad.sh${path}`);
      expect(response.status).toBe(200);
      const html = await response.text();
      for (const attribute of ['property="og:image"', 'name="twitter:image"']) {
        const images = [...html.matchAll(new RegExp(`<meta ${attribute} content="([^"]+)"`, "g"))];
        expect(images.length).toBeGreaterThan(0);
        expect(images.map((match) => match[1])).toEqual(
          images.map(() => "https://saad.sh/og/site.png"),
        );
      }
    },
  );

  it("redirects legacy opengraph-image URLs to the shared site card", async () => {
    const site = await exports.default.fetch("https://saad.sh/opengraph-image", {
      redirect: "manual",
    });
    expect(site.status).toBe(301);
    expect(site.headers.get("location")).toBe("/og/site.png");

    const post = await exports.default.fetch(
      "https://saad.sh/posts/subagents-in-practice/opengraph-image",
      { redirect: "manual" },
    );
    expect(post.status).toBe(301);
    expect(post.headers.get("location")).toBe("https://saad.sh/og/site.png");
  });

  it("redirects unknown legacy post-card URLs to the shared card", async () => {
    const response = await exports.default.fetch(
      "https://saad.sh/posts/new-web-post/opengraph-image",
      { redirect: "manual" },
    );
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://saad.sh/og/site.png");
  });

  it("redirects saadbash.com to saad.sh", async () => {
    const response = await exports.default.fetch("https://saadbash.com/posts/foo", {
      redirect: "manual",
    });

    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://saad.sh/posts/foo");
  });

  it("strips trailing slashes", async () => {
    const response = await exports.default.fetch("https://saad.sh/posts/foo/", {
      redirect: "manual",
    });

    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://saad.sh/posts/foo");
  });
});

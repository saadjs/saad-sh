import startEntry from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
import { mediaResponse } from "./lib/media.server";

const PRIMARY_HOST = "saad.sh";
const ALTERNATE_HOSTS = new Set(["saadbash.com"]);

function canonicalUrl(url: URL): URL | null {
  let mutated = false;

  if (url.hostname !== PRIMARY_HOST && ALTERNATE_HOSTS.has(url.hostname)) {
    url.hostname = PRIMARY_HOST;
    url.protocol = "https:";
    url.port = "";
    mutated = true;
  }

  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.replace(/\/+$/, "");
    mutated = true;
  }

  return mutated ? url : null;
}

export default {
  async fetch(request, ...rest) {
    if (request.method === "GET" || request.method === "HEAD") {
      const url = new URL(request.url);
      const target = canonicalUrl(url);
      if (target) {
        return new Response(null, {
          status: 301,
          headers: {
            Location: target.toString(),
            "Cache-Control": "public, max-age=3600, s-maxage=86400",
          },
        });
      }
      if (url.pathname.startsWith("/media/astra/")) {
        const sizes: Record<string, number> | undefined = import.meta.env.VIDEO_SIZES;
        return mediaResponse(request, await env.ASSETS.fetch(request), sizes?.[url.pathname]);
      }
    }
    return startEntry.fetch(request, ...rest);
  },
} satisfies typeof startEntry;

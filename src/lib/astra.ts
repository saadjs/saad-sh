import { siteConfig } from "#/site.config";

export type Film = {
  src: string;
  captions: string;
  poster: string;
  duration: string;
};

type Entry = {
  id: string;
  name: string;
  label?: string;
  action?: string;
  description: string;
  stack: string[];
  image: string;
  thumbnail: string;
  card?: string;
  cardAlt?: string;
  preview?: string;
  reelStart?: number;
  wordmark?: string;
  effect?: "flock" | "engines";
  light?: boolean;
};

export type Build = Entry &
  (
    | { kind: "game" | "site"; live: string; repo: string; deployment: string }
    | { kind: "film"; film: Film; live?: string }
  );

export function astraPath(id?: string) {
  const page = siteConfig.routes.astra;
  return id ? `${page}?build=${id}` : page;
}

export const reel: Film = {
  src: "/media/astra/reel.mp4",
  captions: "/media/astra/reel.vtt",
  poster: "/og/astra.jpg",
  duration: "0:40",
};

export const builds: Build[] = [
  {
    id: "velocity",
    reelStart: 2,
    effect: "engines",
    name: "Velocity",
    kind: "game",
    description:
      "Fly 30 km from Cirrus City to orbit. Pick a route through five sectors and chase down 15 gold echoes.",
    stack: ["TypeScript", "Three.js", "WebGL 2"],
    live: "https://velocity.saad.sh/",
    repo: "https://github.com/saadjs/velocity",
    deployment: "Cloudflare Workers Static Assets",
    image: "/static/astra/velocity.webp",
    thumbnail: "/static/astra/velocity-small.webp",
    card: "/og/astra/velocity.jpg",
    preview: "/media/astra/previews/velocity.mp4",
    wordmark: "/static/astra/velocity.svg",
  },
  {
    id: "linefire",
    reelStart: 6,
    name: "Linefire",
    kind: "game",
    description:
      "Two arcade games drawn in ink. Bank shots around corners in Crossfire or double-jump across the skyline in Rooftop.",
    stack: ["JavaScript", "Canvas 2D", "Web Audio"],
    live: "https://linefire.saad.sh/",
    repo: "https://github.com/saadjs/linefire",
    deployment: "Single HTML file on Cloudflare Workers",
    image: "/static/astra/linefire.webp",
    thumbnail: "/static/astra/linefire-small.webp",
    card: "/og/astra/linefire.jpg",
    preview: "/media/astra/previews/linefire.mp4",
    wordmark: "/static/astra/linefire.svg",
    light: true,
  },
  {
    id: "margins",
    reelStart: 10,
    name: "Margins",
    kind: "game",
    description:
      "Draw bridges for a tiny runner on a notebook page. Stars refill your pencil. A paper plane lets you fly.",
    stack: ["TypeScript", "Canvas 2D", "Web Audio"],
    live: "https://margins.saad.sh/",
    repo: "https://github.com/saadjs/margins",
    deployment: "Single HTML file on Cloudflare",
    image: "/static/astra/margins.webp",
    thumbnail: "/static/astra/margins-small.webp",
    card: "/og/astra/margins.jpg",
    preview: "/media/astra/previews/margins.mp4",
    wordmark: "/static/astra/margins-title.webp",
    light: true,
  },
  {
    id: "ghost-race",
    reelStart: 14,
    name: "Ghost Race",
    kind: "game",
    description:
      "Sprint 100, 200 or 400 meters, then race the ghost your browser saved. A voice calls out the gap as you run.",
    stack: ["React", "TypeScript", "Canvas 2D"],
    live: "https://ghost-race.saad.sh/",
    repo: "https://github.com/saadjs/ghost-race",
    deployment: "Cloudflare Workers Builds",
    image: "/static/astra/ghost-race.webp",
    thumbnail: "/static/astra/ghost-race-small.webp",
    card: "/og/astra/ghost-race.jpg",
    preview: "/media/astra/previews/ghost-race.mp4",
    wordmark: "/static/astra/ghost-race.svg",
  },
  {
    id: "saad-sh",
    reelStart: 18,
    effect: "flock",
    name: "saad.sh",
    kind: "site",
    description:
      "Draw in the sky and watch thousands of birds take shape. A tiny neural network recognizes 24 doodles right in your browser.",
    stack: ["TanStack Start", "Canvas 2D", "PyTorch"],
    live: siteConfig.url,
    repo: siteConfig.github.sourceUrl,
    deployment: "Cloudflare Workers",
    image: "/static/sky/sunset.webp",
    thumbnail: "/static/astra/saad-sh-small.webp",
    card: "/og/astra/saad-sh.jpg",
    preview: "/media/astra/previews/saad-sh.mp4",
  },
  {
    id: "tinkerd",
    reelStart: 22,
    name: "Tinkerd",
    kind: "film",
    description:
      "A tiny AI roasts its creator in six words. We cut the launch film to a 120 BPM beat, right down to the keystrokes.",
    stack: ["Python", "Skia", "FFmpeg"],
    live: "https://tinker.saad.sh/",
    image: "/static/astra/tinkerd.webp",
    thumbnail: "/static/astra/tinkerd.webp",
    card: "/og/astra/tinkerd.jpg",
    preview: "/media/astra/previews/tinkerd.mp4",
    light: true,
    film: {
      src: "/media/astra/tinkerd.mp4",
      poster: "/static/astra/tinkerd-cover.webp",
      captions: "/media/astra/tinkerd.vtt",
      duration: "0:16",
    },
  },
  {
    id: "tuesday",
    reelStart: 26,
    name: "Tuesday",
    kind: "film",
    description:
      "Given one minute to revisit any moment in the history of the universe, someone asks for an ordinary Tuesday.",
    stack: ["Metal", "Python", "FFmpeg"],
    image: "/static/astra/tuesday.webp",
    thumbnail: "/static/astra/tuesday.webp",
    card: "/og/astra/tuesday.jpg",
    preview: "/media/astra/previews/tuesday.mp4",
    film: {
      src: "/media/astra/tuesday.mp4",
      poster: "/static/astra/tuesday.webp",
      captions: "/media/astra/tuesday.vtt",
      duration: "1:52",
    },
  },
  {
    id: "tinylm",
    reelStart: 30,
    name: "TinyLM",
    kind: "site",
    label: "Language model lab",
    action: "Start a story",
    description:
      "A key or a mushroom? Finish the fox’s story one word at a time, then train a language model in your browser.",
    stack: ["React", "C", "WebAssembly"],
    live: "https://tinylm.saad.sh/",
    repo: "https://github.com/saadjs/tinylm",
    deployment: "Cloudflare Workers Static Assets",
    image: "/static/astra/tinylm.webp",
    thumbnail: "/static/astra/tinylm-small.webp",
    card: "/og/astra/tinylm.jpg",
    cardAlt: "TinyLM’s little orange fox watches a yellow butterfly in a forest clearing.",
    preview: "/media/astra/previews/tinylm.mp4",
    wordmark: "/static/astra/tinylm.svg",
    light: true,
  },
  {
    id: "flightlog",
    reelStart: 34,
    name: "Flightlog",
    kind: "site",
    label: "Codex activity report",
    action: "View report",
    description:
      "Astra made 985 tool calls in its busiest hour. Explore the weekend’s commands, token counts and estimated API costs in Codex.",
    stack: ["TanStack Start", "TypeScript"],
    live: "https://astra.saad.sh/",
    repo: "https://github.com/saadjs/astra-6.3-launch-weekend",
    deployment: "Cloudflare Workers",
    image: "/static/astra/flightlog.webp",
    thumbnail: "/static/astra/flightlog-small.webp",
    card: "/og/astra/flightlog.jpg",
    cardAlt: "Flightlog’s orange star beside a sunrise over a planet’s cloud-covered horizon.",
    preview: "/media/astra/previews/flightlog.mp4",
    wordmark: "/static/astra/flightlog.svg",
  },
];

export const chapters = builds
  .flatMap((build) => (build.reelStart === undefined ? [] : [{ build, start: build.reelStart }]))
  .sort((a, b) => a.start - b.start);

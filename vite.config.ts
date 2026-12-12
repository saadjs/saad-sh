import { globSync, statSync } from "node:fs";
import { defineConfig } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { startPlugins } from "./vite.shared.ts";

// The asset binding may omit Content-Length. Pass sizes to the Worker so
// serving a byte range never requires reading the entire video into memory.
const videoSizes = Object.fromEntries(
  globSync("media/astra/**/*.mp4", { cwd: "public" }).map((path) => [
    `/${path}`,
    statSync(`public/${path}`).size,
  ]),
);

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  define: { "import.meta.env.VIDEO_SIZES": JSON.stringify(videoSizes) },
  plugins: [devtools(), cloudflare({ viteEnvironment: { name: "ssr" } }), ...startPlugins()],
});

export default config;

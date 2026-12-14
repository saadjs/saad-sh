# saad.sh

Saad Bash’s personal site, built with TanStack Start, React, TypeScript, Tailwind CSS
and Cloudflare Workers. The interactive sky lives at `/`. The switchable home pages
are at `/archive`, including previews such as `/archive?style=notebook`.

## Local development

Install Node.js and pnpm 12.5.1, then run:

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>.

## A weekend with Astra 6.3

Open `/astra` or link to a build with `/astra?build=ghost-race`. **Copy link**
shares the gallery until a visitor selects a build. The first entry in
`src/lib/astra.ts` opens by default. Add a build there with a stable id,
description, stack and artwork. Use `label` and `action` to customize the
category and launch button. Games and sites include a public GitHub link and
a deployment. Films include a poster, MP4 and English WebVTT captions.
The navigation, count, index and share links update from that list.

Keep artwork in `public/static/astra/` and video in `public/media/astra/`.
An optional silent preview plays on hover or keyboard focus. Use `card` for a
1200 × 630 JPEG in `public/og/astra/` and `cardAlt` to describe it. Links
without a custom image use the gallery card. The highlights reel is edited
separately. Set `reelStart` in seconds for each build featured in the reel to
include it in the chapter list.

## Murmuration

Draw with a finger, pen or mouse. Pause briefly to let the flock respond. A tap
scatters the birds, a long press leads them, and the lighthouse switches skies.
Choose **Teach** after drawing to link a gesture to a word for this visit.
**How it works** includes motion and memory controls. The camera saves the scene
as a PNG and opens the native share sheet on supported devices. Share links
carry a selected shape or text in the URL fragment.

The code in `src/components/sky/` runs locally. No API key, inference server
or training dependencies are needed to build or run the site. A quantized
convolutional network recognizes 24 shapes and five additional classes that
fall back to the original drawing. The same model provides vectors for
matching personal gestures. Examples stay in memory until the page unmounts.

### Optional model training

The training scripts use a subset of [Quick, Draw!](https://quickdraw.withgoogle.com/data)
by Google, Inc., licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
They filter and rasterize the strokes, add synthetic heart and infinity curves,
train on 8,000 examples per class and hold out 1,000 per class. Only trained
weights ship with the site. The [format documentation](https://github.com/googlecreativelab/quickdraw-dataset)
is archived. Retraining reads the binary samples directly from Google Cloud
Storage. Browsing and building the site require neither source.

To train a replacement, set `SITE` to the absolute checkout path, then run the
following in an empty scratch directory with Node 24+ and Python 3.13 with
PyTorch 2.15 and NumPy 2.5 installed. The sample downloads total about 68 MB.

```sh
export SITE
node --input-type=module <<'JS'
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const { labels } = await import(pathToFileURL(process.env.SITE + "/src/components/sky/labels.ts"));
for (const name of labels) {
  if (name === "heart" || name === "infinity") continue;
  const file = encodeURIComponent(name) + ".bin";
  const response = await fetch("https://storage.googleapis.com/quickdraw_dataset/full/binary/" + file, {
    headers: { Range: "bytes=0-2500000" },
  });
  if (response.status !== 206) throw Error(file);
  await writeFile(file, new Uint8Array(await response.arrayBuffer()));
}
JS
node "$SITE/scripts/sky-data.ts"
python3 "$SITE/scripts/sky-train.py"
```

Review the scores before replacing `src/components/sky/doodles.bin` with the
generated `doodles.bin`. Keep the class order and layer dimensions in sync
with `labels.ts` and `recognition.ts`. Run `pnpm test` to verify the shipped
weights in JavaScript.

## Editing content

Write posts in `src/content/posts/<slug>.md`; the URL is `/posts/<slug>`.
Keep existing filenames to preserve links. Required frontmatter uses JSON syntax:

```markdown
---
title: "My new post"
description: "A short summary."
date: "2026-10-08"
tags: ["TypeScript", "Tools"]
published: true
---

Write the post in Markdown here.
```

Use a valid `YYYY-MM-DD` date; `image` is an optional string. Set `published: false`
to hide a post from the site. Keep private drafts outside this public repository.
Review locally, run the checks below, then commit and push to deploy via Cloudflare
Builds. Builds validate post filenames, frontmatter, and Markdown.

- Static pages: `src/content/pages/`
- Site copy and metadata: `src/site.config.ts`
- Projects: `src/lib/projects.ts`
- Site styles (the switchable looks): `src/styles/`, see
  [src/styles/README.md](src/styles/README.md). Add one with `pnpm style:new <id>`.
- The home page uses `public/og/murmuration.jpg`, a 1200 × 630 frame of the sky with the controls hidden.
- Shared social card: run `pnpm og`, then review and commit `public/og/site.png`.

## Checks

```bash
pnpm format
pnpm lint
pnpm test
pnpm build
```

After changing Worker bindings, variables, or the compatibility date,
run `pnpm cf-typegen` and commit `worker-configuration.d.ts`.

## Deployment

Configure the Worker in [wrangler.jsonc](wrangler.jsonc). Set
`PNPM_VERSION=12.5.1` in Cloudflare Builds. For manual deployment, log in with
`pnpm exec wrangler login` if needed, run the checks, then:

```bash
pnpm run deploy
```

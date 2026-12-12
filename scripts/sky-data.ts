// Optional model training, run with Node 24+ in a scratch directory.
// Google, Inc., Quick, Draw! Dataset, CC BY 4.0. See README for attribution.
import { readFileSync, writeFileSync } from "node:fs";
import { labels } from "../src/components/sky/labels.ts";
import { rasterize, type Drawing, type Point } from "../src/components/sky/strokes.ts";

function* examples(data: Buffer) {
  let i = 0;
  while (i + 17 < data.length) {
    const recognized = data[i + 10];
    const n = data.readUInt16LE(i + 15);
    i += 17;
    const drawing: Drawing = [];
    for (let j = 0; j < n; j++) {
      if (i + 2 > data.length) return;
      const count = data.readUInt16LE(i);
      i += 2;
      if (i + count * 2 > data.length) return;
      const points: Point[] = [];
      for (let k = 0; k < count; k++) points.push({ x: data[i + k], y: data[i + k + count] });
      drawing.push(points);
      i += count * 2;
    }
    if (recognized) yield drawing;
  }
}

let seed = 17;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

// Two popular one-stroke motifs missing from Quick, Draw!
function synthetic(heart: boolean): Drawing {
  const points: Point[] = [];
  const aspect = heart ? 0.62 + random() * 0.7 : 0.24 + random() * 0.46;
  const tilt = (random() - 0.5) * 0.45;
  const phase = random() * Math.PI;
  const dip = random() * 0.48 + 0.16;
  const pinch = random() * 0.85 + 0.6;
  const end = 60 - Math.floor(random() * 4);
  const start = heart ? (random() > 0.5 ? 0 : Math.PI) : phase;
  for (let i = 0; i <= end; i++) {
    const a = (i / 60) * 2 * Math.PI + start;
    const s = Math.sin(a);
    const x = heart ? Math.sign(s) * Math.abs(s) ** pinch * (1 + 0.48 * Math.cos(a)) : s;
    const y = heart
      ? -Math.cos(a) + dip * Math.cos(2 * a) + 0.1 * Math.cos(4 * a)
      : Math.sin(2 * a);
    points.push({
      x: 100 * (x + 0.1 * Math.sin(3 * a + phase) + random() * 0.045),
      y: 100 * (y * aspect + tilt * x + 0.08 * Math.sin(4 * a + phase) + random() * 0.05),
    });
  }
  return [points];
}

for (const name of labels) {
  const file = encodeURIComponent(name);
  const generate = name === "heart" || name === "infinity";
  const data = generate ? null : examples(readFileSync(file + ".bin"));
  const total = 9000;
  const buffer = Buffer.alloc(1024 * total);
  let count = 0;
  for (; count < total; count++) {
    const drawing = data ? data.next().value : synthetic(name === "heart");
    if (!drawing) break;
    const pixels = rasterize(drawing);
    for (let i = 0; i < pixels.length; i++) buffer[count * 1024 + i] = Math.round(pixels[i] * 255);
  }
  if (count !== total) throw new Error(`Too few examples for ${name} (${count})`);
  console.log(name, count);
  writeFileSync(file + ".pixels", buffer.subarray(0, count * 1024));
}
writeFileSync("labels.json", JSON.stringify(labels));

import { siteConfig } from "#/site.config";
import type { Shape } from "./labels";
import { silhouettes } from "./silhouettes";
import { bounds, type Drawing, type Point } from "./strokes";

export type Formation =
  | { kind: "name" }
  | { kind: "text"; text: string }
  | { kind: "shape"; shape: Shape }
  | { kind: "sketch"; drawing: Drawing };

export const displayFont = '730 140px "Sky Display", Georgia, serif';

function textMask(ctx: CanvasRenderingContext2D, text: string, stack: boolean) {
  ctx.font = displayFont;
  ctx.textAlign = "center";
  ctx.letterSpacing = "7px";
  const words = text.trim().split(/\s+/);
  let lines = [text];
  if (stack && words.length > 1) {
    let best = Infinity;
    for (let i = 1; i < words.length; i++) {
      const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      const score = Math.max(...pair.map((line) => ctx.measureText(line).width));
      if (score < best) {
        best = score;
        lines = pair;
      }
    }
  }
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const k = Math.min(1, 960 / Math.max(1, width));
  ctx.translate(512, 256);
  ctx.scale(k, k);
  lines.forEach((line, i) => ctx.fillText(line, 0, 50 + (i - (lines.length - 1) / 2) * 133));
}

function sketchMask(ctx: CanvasRenderingContext2D, drawing: Drawing) {
  const { left, top, width, height } = bounds(drawing);
  const scale = Math.min(880 / Math.max(1, width), 450 / Math.max(1, height));
  ctx.translate(512, 256);
  ctx.scale(scale, scale);
  ctx.translate(-left - width / 2, -top - height / 2);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(width, height) * 0.048;
  ctx.beginPath();
  for (const stroke of drawing) {
    ctx.moveTo(stroke[0].x, stroke[0].y);
    for (const p of stroke) ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function mask(form: Formation, portrait: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  if (form.kind === "shape") {
    ctx.translate(262, 6);
    ctx.scale(5, 5);
    ctx.fill(new Path2D(silhouettes[form.shape]), "evenodd");
  } else if (form.kind === "sketch") {
    sketchMask(ctx, form.drawing);
  } else {
    textMask(ctx, form.kind === "name" ? siteConfig.author.name : form.text, portrait);
  }
  return ctx.getImageData(0, 0, 1024, 512).data;
}

export function targets(form: Formation, w: number, h: number, count: number) {
  const portrait = w / h < 0.93;
  const pixels = mask(form, portrait);
  let l = 1024,
    t = 512,
    r = 0,
    b = 0;
  const indices: number[] = [];
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 110) continue;
    const x = (i / 4) % 1024,
      y = Math.floor(i / 4096);
    indices.push(i / 4);
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  if (indices.length === 0) return null;
  const name = form.kind === "name";
  const centerY = h * (name ? (portrait ? 0.33 : 0.347) : 0.365);
  const maxWidth = Math.min(w * (portrait ? 0.77 : 0.675), h * 1.24);
  const maxHeight = h * (name ? (portrait ? 0.285 : 0.225) : 0.38);
  const scale = Math.min(maxWidth / (r - l + 1), maxHeight / (b - t + 1));
  const span = Math.sqrt(indices.length / count) * scale;
  const points: Point[] = [];
  // Stratify by area inside the ink, retaining fine strokes and counters even
  // in small formations. A few stragglers fray the silhouette at the edge.
  for (let i = 0; i < count; i++) {
    const p = indices[Math.floor(((i + Math.random()) * indices.length) / count)];
    const spread = span * (Math.random() < 0.085 ? Math.random() * 15 : 0.68);
    points.push({
      x:
        w / 2 +
        ((p % 1024) - (l + r) / 2 + Math.random() - 0.5) * scale +
        (Math.random() - 0.5) * spread,
      y:
        centerY +
        (Math.floor(p / 1024) - (t + b) / 2 + Math.random() - 0.5) * scale +
        (Math.random() - 0.5) * spread,
    });
  }
  return { points, span, centerY };
}

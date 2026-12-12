import { labels, shapes, type Shape } from "./labels";
import { rasterize, type Drawing } from "./strokes";

interface Layer {
  bias: Float32Array;
  weights: Float32Array;
}

export type Prediction = { shape: Shape; score: number };

function convolution({ weights, bias }: Layer, pixels: Float32Array, size: number) {
  const area = size * size;
  const channels = pixels.length / area;
  const pooled = new Float32Array((bias.length * area) / 4);
  const plane = new Float32Array(area);
  // Accumulate into one channel at a time. We only need the maximum of each
  // 2x2 patch, so the next layer never needs a full resolution copy.
  for (let c = 0; c < bias.length; c++) {
    plane.fill(bias[c]);
    let k = c * channels * 9;
    for (let d = 0; d < channels; d++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const weight = weights[k++];
          const delta = d * area + dy * size + dx;
          for (let y = Math.max(-dy, 0); y < size - Math.max(0, dy); y++) {
            const end = (y + 1) * size - Math.max(0, dx);
            for (let i = y * size + Math.max(-dx, 0); i < end; i++) {
              plane[i] += pixels[i + delta] * weight;
            }
          }
        }
      }
    }
    let out = (c * area) / 4;
    for (let y = 0; y < size; y += 2) {
      for (let i = y * size; i < (y + 1) * size; i += 2) {
        pooled[out++] = Math.max(0, plane[i], plane[i + 1], plane[i + size], plane[i + size + 1]);
      }
    }
  }
  return pooled;
}

function dense({ weights, bias }: Layer, inputs: Float32Array) {
  let k = 0;
  return bias.map((value) => {
    for (const x of inputs) value += x * weights[k++];
    return value;
  });
}

export function readNetwork(bytes: ArrayBuffer) {
  let offset = 0;
  function layer(inputs: number, outputs: number): Layer {
    const bias = new Float32Array(bytes, offset, outputs);
    const scales = new Float32Array(bytes, offset + outputs * 4, outputs);
    const raw = new Int8Array(bytes, offset + outputs * 8, outputs * inputs);
    offset += outputs * (inputs + 8);
    const weights = Float32Array.from(raw, (n, i) => n * scales[Math.floor(i / inputs)]);
    return { bias, weights };
  }

  const first = layer(9, 12);
  const second = layer(12 * 9, 24);
  const third = layer(24 * 9, 32);
  const hidden = layer(512, 64);
  const output = layer(64, labels.length);
  if (bytes.byteLength !== offset) throw new Error("Incompatible sketch model");
  return (input: Float32Array) => {
    const a = convolution(first, input, 32);
    const b = convolution(second, a, 16);
    const c = convolution(third, b, 8);
    const embedding = dense(hidden, c).map((x) => Math.max(0, x));
    const logits = dense(output, embedding);
    const peak = Math.max(...logits);
    const probabilities = logits.map((x) => Math.exp(x - peak));
    const total = probabilities.reduce((a, b) => a + b, 0);
    return { scores: probabilities.map((x) => x / total), embedding };
  };
}

export type Network = ReturnType<typeof readNetwork>;

export function readInlineNetwork(data: string): Network | null {
  // A bad or incomplete bundle should still leave freehand drawing usable.
  try {
    const raw = atob(data.slice(data.indexOf(",") + 1));
    return readNetwork(Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer);
  } catch {
    return null;
  }
}

export type Study = { signature: Float32Array; prediction: Prediction | null };
export type Lesson = { signature: Float32Array; word: string };

function normalized(vector: Float32Array) {
  const norm = Math.hypot(...vector) || 1;
  return vector.map((v) => v / norm);
}

export function study(network: Network, drawing: Drawing): Study {
  const pixels = rasterize(drawing);
  const { scores, embedding } = network(pixels);
  const score = Math.max(...scores);
  const shape = shapes[scores.indexOf(score)];
  const prediction = shape && score >= 0.7 ? { shape, score } : null;

  // The penultimate layer encodes the subject. A coarse 8x8 density map
  // keeps the geometry of unfamiliar gestures the network hasn't seen.
  const grid = new Float32Array(64);
  for (let i = 0; i < pixels.length; i++)
    grid[Math.floor(i / 128) * 8 + Math.floor((i % 32) / 4)] += pixels[i];
  const signature = new Float32Array(128);
  signature.set(normalized(embedding));
  signature.set(normalized(grid), 64);
  return { signature, prediction };
}

// One-shot nearest-neighbour classification. Each half of a signature has
// unit norm, so the dot product divided by two is their mean cosine similarity.
export function recall(lessons: Lesson[], example: Study) {
  let best = 0.78;
  let match: Lesson | undefined;
  for (const lesson of lessons) {
    const similarity = lesson.signature.reduce((n, v, i) => n + v * example.signature[i], 0) / 2;
    if (similarity > best) {
      best = similarity;
      match = lesson;
    }
  }
  return match;
}

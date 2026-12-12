// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import modelData from "#/components/sky/doodles.bin?url&inline";
import { labels, shapes } from "#/components/sky/labels";
import { readSky, skyHash, textLimit } from "#/components/sky/postcard";
import { readInlineNetwork, readNetwork, recall, study } from "#/components/sky/recognition";
import { rasterize, type Drawing } from "#/components/sky/strokes";
import { silhouettes } from "#/components/sky/silhouettes";

const model = readFileSync(new URL("../../src/components/sky/doodles.bin", import.meta.url));
const network = readNetwork(Uint8Array.from(model).buffer);

function stroke(pairs: number[][]): Drawing {
  return [pairs.map(([x, y]) => ({ x, y }))];
}

const curve = (n: number, point: (t: number) => number[]) =>
  stroke(Array.from({ length: n + 1 }, (_, i) => point((i / n) * 2 * Math.PI)));
const circle = curve(56, (t) => [100 * Math.sin(t), 100 * Math.cos(t)]);
const star = curve(5, (t) => [100 * Math.sin(2 * t), -100 * Math.cos(2 * t)]);
const heart = curve(72, (t) => [
  16 * Math.sin(t) ** 3,
  -13 * Math.cos(t) + 5 * Math.cos(2 * t) + 2 * Math.cos(3 * t) + Math.cos(4 * t),
]);
const w = stroke([
  [-100, -100],
  [-20, 55],
  [0, -80],
  [52, 100],
  [100, -75],
]);

describe("local flock model", () => {
  it("includes the complete model in the stage bundle for offline use", () => {
    const inline = readInlineNetwork(modelData);
    expect(inline).not.toBeNull();
    expect(study(inline!, star)).toEqual(study(network, star));
    expect(readInlineNetwork("data:application/octet-stream;base64,AAAA")).toBeNull();
  });

  it("is independent of the scale and placement of a stroke", () => {
    const triangle = stroke([
      [0, 0],
      [64, 64],
      [128, 0],
      [0, 0],
    ]);
    const moved = triangle.map((line) =>
      line.map(({ x, y }) => ({ x: x * 2 + 165, y: y * 2 - 20 })),
    );
    expect(rasterize(triangle)).toEqual(rasterize(moved));
    expect(rasterize([[]]).every((n) => n === 0)).toBe(true);
  });

  it("reads the shipped weights and returns probabilities for every class", () => {
    const { scores } = network(rasterize(heart));
    expect(scores).toHaveLength(labels.length);
    expect(scores.reduce((n, v) => n + v, 0)).toBeCloseTo(1);
    expect(() => readNetwork(new ArrayBuffer(12))).toThrow();
    expect(Object.keys(silhouettes).sort()).toEqual([...shapes].sort());
  });

  it.each([
    { shape: "star", drawing: star },
    { shape: "heart", drawing: heart },
    { shape: "circle", drawing: circle },
  ])("sees a $shape", ({ shape, drawing }) => {
    expect(study(network, drawing).prediction?.shape).toBe(shape);
  });

  it("keeps unfamiliar strokes intact instead of forcing a motif", () => {
    expect(
      study(
        network,
        stroke([
          [0, 0],
          [100, 0],
        ]),
      ).prediction,
    ).toBeNull();
    expect(
      study(
        network,
        stroke([
          [0, 0],
          [0, 100],
          [100, 100],
          [100, 0],
          [0, 0],
        ]),
      ).prediction,
    ).toBeNull();
  });

  it("learns a new gesture from one example and keeps it distinct from others", () => {
    const learned = { signature: study(network, w).signature, word: "WOW" };
    const other = { signature: study(network, circle).signature, word: "Earth" };
    const smaller = study(
      network,
      stroke([
        [0, 9],
        [49, 85],
        [59, 10],
        [89, 115],
        [120, 19],
      ]),
    );
    expect(recall([learned], smaller)).toBe(learned);
    expect(recall([learned, other], study(network, circle))).toBe(other);
    expect(recall([learned], study(network, circle))).toBeUndefined();
    expect(recall([], smaller)).toBeUndefined();
  });
});

describe("sky links", () => {
  it.each(shapes)("restores %s at night", (shape) => {
    const form = { kind: "shape", shape } as const;
    expect(readSky(skyHash(form, true))).toEqual({ form, night: true });
  });
  it("round trips special characters and non-Latin text", () => {
    const form = { kind: "text", text: "a+b & #سلام" } as const;
    expect(readSky(skyHash(form, false))).toEqual({ form, night: false });
  });
  it("never serializes the sketch itself", () => {
    expect(skyHash({ kind: "sketch", drawing: w }, true)).toBe("#sky=night");
  });
  it("leaves unrelated hashes alone and bounds untrusted parameters", () => {
    expect(readSky("#terminal")).toBeNull();
    expect(readSky("#sky=night&shape=constructor")?.form.kind).toBe("name");
    expect(readSky("#sky=night&text=" + "a".repeat(textLimit + 1))?.form.kind).toBe("name");
    expect(readSky("#sky=" + "a".repeat(513))).toBeNull();
  });
});

// @vitest-environment node
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { builds, chapters, reel } from "#/lib/astra";

const asset = (path: string) => join(import.meta.dirname, "../../public", path);

describe("Astra gallery", () => {
  it("has a unique shareable id for every build", () => {
    const ids = builds.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it("leaves a gap before each chapter so seeking clears the previous caption", () => {
    const captions = readFileSync(asset(reel.captions), "utf8");
    const seconds = (time: string) =>
      time.split(":").reduce((sum, unit) => sum * 60 + Number(unit), 0);
    const cues = [...captions.matchAll(/^([\d:.]+) --> ([\d:.]+)/gm)];
    for (const { build, start } of chapters) {
      const index = cues.findIndex(([, from]) => seconds(from) === start);
      expect(index, build.name).toBeGreaterThan(0);
      expect(seconds(cues[index - 1][2]), build.name).toBeLessThan(start);
    }
  });

  it("ships the artwork, optional previews and captioned films within the Workers asset limit", () => {
    const files = new Set<string>();
    const films = [reel];
    for (const build of builds) {
      files.add(build.image).add(build.thumbnail);
      if (build.card) files.add(build.card);
      if (build.wordmark) files.add(build.wordmark);
      if (build.preview) files.add(build.preview);
      if (build.kind === "film") films.push(build.film);
    }
    for (const film of films) {
      files.add(film.src).add(film.poster).add(film.captions);
      expect(readFileSync(asset(film.captions), "utf8")).toMatch(/^WEBVTT\s+\d/);
    }
    for (const path of files) {
      const file = statSync(asset(path));
      expect(file.isFile(), path).toBe(true);
      expect(file.size, path).toBeGreaterThan(0);
      expect(file.size, path).toBeLessThanOrEqual(25 * 1024 * 1024);
    }
  });
});

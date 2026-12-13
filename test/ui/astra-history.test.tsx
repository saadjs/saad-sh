import { afterEach, expect, it, vi } from "vitest";
import { getRouter } from "#/router";

vi.mock("#/routeTree.gen", async () => {
  const { createRootRoute } = await import("@tanstack/react-router");
  return { routeTree: createRootRoute() };
});

afterEach(() => vi.restoreAllMocks());

it.each(["gallery", "standalone", "other frame"])(
  "keeps internal pages out of the host history only in the gallery (%s)",
  (mode) => {
    const frame = document.createElement("iframe");
    if (mode === "gallery") frame.dataset.astraPreview = "";
    vi.spyOn(window, "frameElement", "get").mockReturnValue(mode === "standalone" ? null : frame);
    const { history } = getRouter();
    try {
      const length = window.history.length;
      history.push("/projects");
      history.flush();
      expect(window.location.pathname).toBe("/projects");
      expect(window.history.length).toBe(length + (mode === "gallery" ? 0 : 1));
    } finally {
      history.destroy();
    }
  },
);

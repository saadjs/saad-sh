import { describe, expect, it } from "vitest";
import { mediaResponse } from "#/lib/media.server";

function movie(range: string, extra: Record<string, string> = {}) {
  const request = new Request("https://saad.sh/media/astra/reel.mp4", {
    headers: { range, ...extra },
  });
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of ["012", "3456", "789"])
        controller.enqueue(new TextEncoder().encode(chunk));
      controller.close();
    },
  });
  const file = new Response(body, { headers: { "content-type": "video/mp4", etag: '"v2"' } });
  return mediaResponse(request, file, 10);
}

describe("video seeking on Workers Static Assets", () => {
  it.each([
    ["0-1", "0-1", "01"],
    ["2-7", "2-7", "234567"],
    ["8-", "8-9", "89"],
    ["8-20", "8-9", "89"],
    ["-4", "6-9", "6789"],
    ["0-", "0-9", "0123456789"],
  ])("serves bytes=%s across chunk boundaries", async (range, contentRange, expected) => {
    const response = movie(`bytes=${range}`);
    expect(response.status).toBe(206);
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(response.headers.get("content-range")).toBe(`bytes ${contentRange}/10`);
    expect(response.headers.get("content-length")).toBe(String(expected.length));
    expect(response.headers.get("etag")).toBe('"v2"');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new TextEncoder().encode(expected),
    );
  });

  it.each(["10-", "-0", "5-2"])("rejects the unsatisfiable range %s", async (range) => {
    const response = movie(`bytes=${range}`);
    expect(response.status).toBe(416);
    expect(response.headers.get("content-range")).toBe("bytes */10");
    expect((await response.arrayBuffer()).byteLength).toBe(0);
  });

  it("sends the whole file after the viewer's copy changes", async () => {
    const response = movie("bytes=2-6", { "if-range": '"v1"' });
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new TextEncoder().encode("0123456789"),
    );
  });
});

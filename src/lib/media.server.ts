// Workers Static Assets can answer a video player's Range request with the
// entire file. Chrome and Safari need a partial response to seek reliably.
export function mediaResponse(request: Request, file: Response, fileSize?: number): Response {
  if (file.status !== 200 || file.headers.get("content-type") !== "video/mp4") return file;
  const headers = new Headers(file.headers);
  headers.set("Accept-Ranges", "bytes");
  const size = Number(headers.get("content-length") ?? fileSize);
  const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get("range") ?? "");
  const validator = request.headers.get("if-range");
  if (
    !file.body ||
    !size ||
    !range ||
    (!range[1] && !range[2]) ||
    (validator && validator !== headers.get("etag") && validator !== headers.get("last-modified"))
  )
    return new Response(file.body, { headers });

  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end) {
    void file.body.cancel();
    headers.delete("Content-Length");
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  const body = start === 0 && end === size - 1 ? file.body : sliceStream(file.body, start, end + 1);
  return new Response(body, { status: 206, headers });
}

// Avoid buffering a whole film per viewer, even for the two-byte probe Safari sends.
function sliceStream(source: ReadableStream<Uint8Array>, start: number, stop: number) {
  const { readable, writable } = new FixedLengthStream(stop - start);
  const writer = writable.getWriter();
  async function pump() {
    let offset = 0;
    for await (const chunk of source) {
      const next = offset + chunk.byteLength;
      if (next > start) {
        await writer.write(chunk.subarray(Math.max(0, start - offset), stop - offset));
      }
      if (next >= stop) break;
      offset = next;
    }
    await writer.close();
  }
  void pump().catch((error) => writer.abort(error));
  return readable;
}

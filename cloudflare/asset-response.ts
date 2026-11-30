/** Honour a single media byte range even when the asset binding returns 200. */
export function assetRangeResponse(request: Request, response: Response, packagedSize?: number): Response {
  const range = request.headers.get('Range');
  // The Workers asset binding can omit Content-Length until the outer HTTP response.
  const media = /^(?:video|audio)\//.test(response.headers.get('Content-Type') || '');
  const total = Number(response.headers.get('Content-Length')) || (media ? packagedSize || 0 : 0);
  if (request.method !== 'GET' || !range || response.status !== 200 || !response.body
      || !Number.isSafeInteger(total) || total <= 0) return response;
  const validator = request.headers.get('If-Range');
  if (validator) {
    const etag = response.headers.get('ETag');
    const modified = response.headers.get('Last-Modified');
    const dateMatch = modified && Number.isFinite(Date.parse(validator)) && Date.parse(validator) >= Date.parse(modified);
    if ((validator.startsWith('W/') || validator !== etag) && !dateMatch) return response;
  }
  const match = range.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return response;
  const start = match[1] ? Number(match[1]) : Math.max(0, total - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= total || (!match[1] && Number(match[2]) === 0)) {
    void response.body.cancel();
    headers.set('Content-Range', `bytes */${total}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Content-Length', String(end - start + 1));
  const reader = response.body.getReader();
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) { controller.close(); return; }
          const previous = offset; offset += value.length;
          if (offset <= start) continue;
          controller.enqueue(value.subarray(Math.max(0, start - previous), Math.min(value.length, end + 1 - previous)));
          if (offset > end) { controller.close(); await reader.cancel(); }
          return;
        }
      } catch (error) { controller.error(error); }
    },
    cancel(reason) { return reader.cancel(reason); },
  });
  return new Response(body, { status: 206, headers });
}

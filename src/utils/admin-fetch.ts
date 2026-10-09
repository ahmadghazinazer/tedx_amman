export const ADMIN_SESSION_EXPIRED = 'tedx-admin-session-expired';

export async function adminFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const callerSignal = init?.signal || (input instanceof Request ? input.signal : undefined);
  // Bound stalled requests, including bulk operations. Never retry a mutation:
  // the server may already have committed it when its response is lost.
  const controller = new AbortController();
  const abort = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) abort();
  else callerSignal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(new DOMException('The request timed out. Refresh to check its result.', 'TimeoutError')), 90_000);
  let response: Response;
  try {
    response = await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abort);
  }
  const url = input instanceof Request ? input.url : String(input);
  const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
  if (response.status === 401 && url.includes('/.netlify/functions/') && headers.has('Authorization')) {
    window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED));
  }
  return response;
}

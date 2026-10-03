export const ADMIN_SESSION_EXPIRED = 'tedx-admin-session-expired';

export async function adminFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  const url = input instanceof Request ? input.url : String(input);
  const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
  if (response.status === 401 && url.includes('/.netlify/functions/') && headers.has('Authorization')) {
    window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED));
  }
  return response;
}

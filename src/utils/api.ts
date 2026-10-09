import { adminFetch } from './admin-fetch';
/**
 * Resilient helper to call Netlify Serverless Functions.
 * Handles production, Netlify Dev (port 8888), and standalone Vite (port 5173 / localhost) gracefully.
 */
export async function fetchNetlifyFunction(name: string, options: RequestInit = {}): Promise<Response> {
  const canRetry = ['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase());
  const primaryUrl = `/.netlify/functions/${name}`;

  try {
    const response = await adminFetch(primaryUrl, options);

    // If we received 404/502 and are on a local non-8888 port (like Vite on 5173), try direct Netlify Dev server at :8888
    if (
      canRetry && (response.status === 404 || response.status === 502) &&
      typeof window !== 'undefined' &&
      window.location.hostname === 'localhost' &&
      window.location.port !== '8888'
    ) {
      const fallbackUrl = `http://localhost:8888/.netlify/functions/${name}`;
      return await adminFetch(fallbackUrl, options);
    }

    return response;
  } catch (err) {
    // A cancelled page/search request must not be restarted against another server.
    if (options.signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) throw err;
    // If the network call failed completely on local non-8888, try direct to :8888
    if (
      canRetry && typeof window !== 'undefined' &&
      window.location.hostname === 'localhost' &&
      window.location.port !== '8888'
    ) {
      const fallbackUrl = `http://localhost:8888/.netlify/functions/${name}`;
      return await adminFetch(fallbackUrl, options);
    }
    throw err;
  }
}

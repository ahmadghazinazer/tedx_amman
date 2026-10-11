// Temporary, secret-guarded compatibility probe. No database client, SMTP
// transport, customer data, HTTP handlers, or scheduled jobs are imported.
import bcrypt from 'bcryptjs';
import { generateBrandedTicketQr } from '../netlify/shared/branded-ticket-qr';
import { installServerAssets } from '../netlify/shared/server-assets';
import { bundledServerAssets } from './generated/server-assets';
installServerAssets(bundledServerAssets);

export default {
  async fetch(request: Request, env: { PROBE_GUARD: string }) {
    if (!env.PROBE_GUARD || request.headers.get('X-Probe-Guard') !== env.PROBE_GUARD) {
      return new Response('Not found', { status: 404 });
    }
    const path = new URL(request.url).pathname;
    if (path === '/qr') {
      const qr = await generateBrandedTicketQr('123e4567-e89b-42d3-a456-426614174000');
      return Response.json({ ok: qr.buffer.length > 1000, bytes: qr.buffer.length });
    }
    if (path === '/password') {
      // Same cost as the existing admin login's constant dummy hash.
      const matches = await bcrypt.compare('synthetic-probe-only', '$2b$12$EzGhBZnqcI9VykS7ho5/4uswDDoteKqxkANrRzBYHBfDsXUFiBaE6');
      return Response.json({ ok: matches === false, workFactor: 12 });
    }
    return new Response('Not found', { status: 404 });
  },
};

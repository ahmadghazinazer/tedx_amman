// Temporary guarded transport verification. Never the website entrypoint.
import { verifyRuntimeSmtp } from '../netlify/shared/smtp-runtime';

export default {
  async fetch(request: Request, env: { PROBE_GUARD: string }) {
    if (request.method !== 'GET' || !env.PROBE_GUARD || request.headers.get('X-Probe-Guard') !== env.PROBE_GUARD || new URL(request.url).pathname !== '/verify') {
      return new Response('Not found', { status: 404 });
    }
    try {
      // Existing runtime: reads/decrypts the active SMTP profile, then performs
      // EHLO/TLS/AUTH/QUIT only. No sendMail, RPC, queue or customer mutation.
      await verifyRuntimeSmtp();
      return Response.json({ verified: true, realEmailsSent: 0, productionMutations: 0 });
    } catch (error) {
      const failure = error as { code?: unknown; command?: unknown; message?: unknown };
      const message = typeof failure.message === 'string' ? failure.message : '';
      // Return classifications only, never raw errors/passwords/mail addresses.
      const unsupportedTlsOption = /not implemented|not supported|unsupported/i.test(message)
        ? ['minVersion', 'checkServerIdentity', 'secureContext', 'servername', 'rejectUnauthorized', 'ALPNProtocols'].find(option => message.includes(option)) || null : null;
      return Response.json({ verified: false, code: typeof failure.code === 'string' ? failure.code : 'SMTP_VERIFY_FAILED',
        command: ['CONN', 'AUTH', 'EHLO', 'STARTTLS'].includes(String(failure.command)) ? failure.command : null,
        unsupportedTlsOption, timeout: /timeout|timed out/i.test(message),
        realEmailsSent: 0, productionMutations: 0 }, { status: 503 });
    }
  },
};

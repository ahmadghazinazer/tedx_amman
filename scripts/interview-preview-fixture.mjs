// Local-only regression fixture. No real invitations, database writes, calendar events or email.
// Run after npm run build, then open http://127.0.0.1:8891/interview with TEST-TEST-TEST.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('dist');
const state = { verifications: 0, slotRequests: 0, bookings: 0 };
const slot = { id: 'fixture-slot', datetime: new Date(Date.now() + 86400000 * 3).toISOString(), duration_minutes: 10, status: 'available', label: 'Local test only' };
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:8891');
  const json = (value, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
  if (url.pathname === '/__interview_test__/state') return json(state);
  if (url.pathname.startsWith('/.netlify/functions/')) {
    const name = url.pathname.split('/').at(-1);
    if (['public-site-settings', 'site-settings'].includes(name)) return json({ settings: { comingSoonMode: false, activeEdition: '2027' }, pageControls: [] });
    if (name === 'invitation-access' && req.method === 'POST') {
      let body = ''; for await (const chunk of req) body += chunk;
      const data = JSON.parse(body);
      if (data.code !== 'TEST-TEST-TEST' || data.invitationType !== 'interview') return json({ error: 'Use the local fixture code TEST-TEST-TEST.' }, 400);
      state.verifications++;
      return json({ accessToken: 'local-fixture-only', invitation: { inviteeName: 'Local Candidate', inviteeEmail: 'candidate@example.org' } });
    }
    if (name === 'interview-slots' && req.method === 'GET') { state.slotRequests++; return json({ slots: [slot] }); }
    if (name === 'interview-booking' && req.method === 'POST') {
      let body = ''; for await (const chunk of req) body += chunk;
      const data = JSON.parse(body);
      if (data.invitationAccessToken !== 'local-fixture-only' || data.slotId !== slot.id) return json({ error: 'Invalid local fixture booking.' }, 400);
      state.bookings++;
      return json({ slotDateLabel: 'Local test date', slotTimeLabel: '7:00 PM', durationMinutes: 10, meetLink: 'https://example.org/local-interview', candidateEmailSent: false });
    }
    return json([]);
  }
  const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  const target = fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(root, 'index.html');
  res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(target).pipe(res);
}).listen(8891, '127.0.0.1', () => console.log('Local interview regression fixture: http://127.0.0.1:8891/interview (TEST-TEST-TEST)'));

import http from 'http';
import url from 'url';
import fs from 'fs';
import path from 'path';

/**
 * TEDxAmman Google Calendar & Google Meet Setup Helper
 *
 * This script guides you to connect your Google Workspace / Gmail account
 * so that the website can automatically generate dynamic Google Meet links
 * and insert interview events onto your Google Calendar.
 */

const REDIRECT_PORT = 3333;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/oauth2callback`;
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/meetings.space.created',
];

const envPath = path.join(process.cwd(), '.env');

function readEnv() {
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, 'utf-8');
  const env = {};
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim();
        env[key] = val;
      }
    }
  });
  return env;
}

function updateEnv(newVars) {
  let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf-8') : '';
  for (const [key, val] of Object.entries(newVars)) {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    const line = `${key}=${val}`;
    if (regex.test(content)) {
      content = content.replace(regex, line);
    } else {
      content += `\n${line}`;
    }
  }
  fs.writeFileSync(envPath, content.trim() + '\n', 'utf-8');
  console.log('✓ Successfully updated .env file');
}

async function startOAuthFlow(clientId, clientSecret) {
  console.log('\n============================================================');
  console.log('TEDxAmman Google Calendar OAuth 2.0 Authorization');
  console.log('============================================================\n');

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` + new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    login_hint: 'communication@tedxamman.org',
  }).toString();

  console.log('Step 1: Open this URL in your browser to authorize TEDxAmman:\n');
  console.log(authUrl);
  console.log('\nWaiting for your authorization on http://localhost:3333/oauth2callback ...\n');

  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const parsed = url.parse(req.url, true);
        if (parsed.pathname === '/oauth2callback') {
          const code = parsed.query.code;
          if (!code) {
            res.writeHead(400, { 'Content-Type': 'text/html' });
            res.end('<h1>Error: No authorization code received.</h1>');
            server.close();
            return reject(new Error('No code received'));
          }

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(`
            <html>
              <body style="font-family:sans-serif;background:#050505;color:#fff;text-align:center;padding:50px;">
                <h1 style="color:#e62b1e;">Authorization Successful!</h1>
                <p>Google Calendar has been connected. You can close this tab and return to the terminal.</p>
              </body>
            </html>
          `);
          server.close();

          console.log('Step 2: Exchanging code for refresh token...');
          const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              code: String(code),
              client_id: clientId,
              client_secret: clientSecret,
              redirect_uri: REDIRECT_URI,
              grant_type: 'authorization_code',
            }),
          });

          const tokenData = await tokenRes.json();
          if (!tokenRes.ok || !tokenData.refresh_token) {
            console.error('Failed to get refresh token:', tokenData);
            return reject(new Error(tokenData.error_description || 'No refresh_token returned'));
          }

          console.log('✓ Successfully received Refresh Token!');
          updateEnv({
            GOOGLE_CLIENT_ID: clientId,
            GOOGLE_CLIENT_SECRET: clientSecret,
            GOOGLE_REFRESH_TOKEN: tokenData.refresh_token,
          });

          // Test creating a sample event to verify Google Meet generation
          console.log('\nStep 3: Testing Google Calendar & Google Meet API...');
          const testEventRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              summary: 'TEDxAmman Google Meet API Test',
              description: 'Verifying automated Google Meet link generation.',
              start: { dateTime: new Date(Date.now() + 3600000).toISOString() },
              end: { dateTime: new Date(Date.now() + 4200000).toISOString() },
              conferenceData: {
                createRequest: {
                  requestId: `test-${Date.now()}`,
                  conferenceSolutionKey: { type: 'hangoutsMeet' },
                },
              },
            }),
          });

          const testEventData = await testEventRes.json();
          const meetUri = testEventData.hangoutLink || testEventData.conferenceData?.entryPoints?.[0]?.uri;

          if (meetUri) {
            console.log(`✓ VERIFICATION SUCCESSFUL!`);
            console.log(`✓ Auto-generated Google Meet link: ${meetUri}`);
            console.log(`✓ Event link: ${testEventData.htmlLink}`);

            // Delete the test event
            await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${testEventData.id}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${tokenData.access_token}` },
            });
            console.log(`✓ Cleaned up test calendar event.`);
          } else {
            console.log('Event created, but no Meet link returned. Check Google Workspace Meet permissions.');
          }

          resolve(tokenData);
        }
      } catch (err) {
        server.close();
        reject(err);
      }
    });

    server.listen(REDIRECT_PORT);
  });
}

async function main() {
  const currentEnv = readEnv();
  const clientId = process.argv[2] || currentEnv.GOOGLE_CLIENT_ID;
  const clientSecret = process.argv[3] || currentEnv.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.log(`
Usage:
  node scripts/setup_google_calendar.mjs <CLIENT_ID> <CLIENT_SECRET>

How to get your Google Client ID & Secret:
1. Go to Google Cloud Console (https://console.cloud.google.com)
2. Select or create your project.
3. Enable "Google Calendar API" (APIs & Services → Library → Search "Google Calendar API" → Enable).
4. Go to APIs & Services → Credentials → Create Credentials → OAuth Client ID.
5. Application type: "Web application"
6. Authorized redirect URIs: Add "${REDIRECT_URI}"
7. Copy the Client ID and Client Secret, then run:
   node scripts/setup_google_calendar.mjs YOUR_CLIENT_ID YOUR_CLIENT_SECRET
`);
    return;
  }

  await startOAuthFlow(clientId, clientSecret);
}

main().catch(err => {
  console.error('\nOAuth setup failed:', err.message);
});

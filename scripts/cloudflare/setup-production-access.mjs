import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const preference = JSON.parse(await readFile('cloudflare/access-policy.json', 'utf8'));
if (preference.adminLoginGate !== 'enabled') throw new Error('The owner disabled the extra Cloudflare admin login. Do not reinstall it without an explicit request.');

// Production protection is installed before the authorized registrar cutover.
const privateDirectory = join(homedir(), '.config/tedx-cloudflare');
const credentials = JSON.parse(await readFile(join(privateDirectory, 'credentials.json'), 'utf8'));
const environment = JSON.parse(await readFile(join(privateDirectory, 'netlify-production-environment.json'), 'utf8'));
async function api(path, method = 'GET', body) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${credentials.api_token}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(`Cloudflare ${path}: ${response.status} ${JSON.stringify(data.errors)}`);
  return data.result;
}
const subscriptions = await api('subscriptions');
if (!subscriptions.some(item => item.rate_plan?.id === 'teams_free' && item.price === 0)) {
  throw new Error('Complete Zero Trust Free setup before configuring Access. This script cannot purchase a plan.');
}
const organization = await api('access/organizations');
const adminResponse = await fetch(`${environment.SUPABASE_URL}/rest/v1/admin_users?select=email,recovery_email&status=eq.active`, {
  headers: { apikey: environment.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${environment.SUPABASE_SERVICE_ROLE_KEY}` },
});
if (!adminResponse.ok) throw new Error('Unable to read the active admin allowlist.');
const admins = await adminResponse.json();
const emails = [...new Set(admins.flatMap(admin => [admin.email, admin.recovery_email]).filter(email => typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)).map(email => email.toLowerCase()))];
if (!emails.length) throw new Error('No active administrator email addresses. Refusing an empty or broad allowlist.');
const providers = await api('access/identity_providers');
const otp = providers.find(provider => provider.type === 'onetimepin')
  || await api('access/identity_providers', 'POST', { name: 'TEDxAmman admin email verification', type: 'onetimepin', config: {} });
const host = 'tedxamman.org';
const name = 'TEDxAmman production admin';
const desired = {
  name, type: 'self_hosted', domain: `${host}/admin`,
  destinations: [
    { type: 'public', uri: `${host}/admin` },
    { type: 'public', uri: `${host}/.netlify/functions/admin-*` },
    { type: 'public', uri: `www.${host}/admin` },
    { type: 'public', uri: `www.${host}/.netlify/functions/admin-*` },
  ],
  session_duration: '8h', allowed_idps: [otp.id],
  auto_redirect_to_identity: true, app_launcher_visible: false,
  policies: [{ name: 'Active TEDxAmman administrators', decision: 'allow', precedence: 1,
    include: emails.map(email => ({ email: { email } })), exclude: [], require: [],
  }],
};
const applications = await api('access/apps');
const existing = applications.find(app => app.name === name && app.domain === desired.domain);
// Do not overwrite an existing policy silently; inspect it on repeat runs.
const app = existing || await api('access/apps', 'POST', desired);
const policies = await api(`access/apps/${app.id}/policies`);
const allow = policies[0];
const policyEmails = (allow?.include || []).map(rule => rule.email?.email?.toLowerCase());
if (policies.length !== 1 || allow.decision !== 'allow' || allow.exclude?.length || allow.require?.length
  || JSON.stringify([...policyEmails].sort()) !== JSON.stringify([...emails].sort())
  || app.allowed_idps?.length !== 1 || app.allowed_idps[0] !== otp.id
  || JSON.stringify(app.destinations?.map(item => item.uri).sort()) !== JSON.stringify(desired.destinations.map(item => item.uri).sort())) {
  throw new Error('Access app differs from the exact admin allowlist or protected paths. Review it before proceeding; no existing policy was overwritten.');
}
await mkdir('.cloudflare', { recursive: true });
await writeFile('.cloudflare/production-access-state.json', JSON.stringify({
  checkedAt: new Date().toISOString(), applicationId: app.id,
  organization: organization.auth_domain, domain: app.domain,
  destinations: app.destinations, sessionDuration: app.session_duration,
  allowlistedAdministrators: emails.length, identityProviderType: otp.type,
  productionChanged: true, subscriptionPrice: 0,
}, null, 2));
console.log(`Zero Trust Free verified. Production admin Access application ${app.id}; ${emails.length} explicit admin email addresses; exact protected production paths verified.`);

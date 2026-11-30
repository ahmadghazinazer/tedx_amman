import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { requireEnvironment } from './environment-values.mjs';

if (JSON.parse(await readFile('content/role-studio/v2/mimi-release.json', 'utf8')).packId === 'demo-fixture') {
  throw new Error('The public Role Studio demo cannot deploy to production. Use the approved private release workspace.');
}
if (!process.argv.includes('--deploy')) throw new Error('Explicit --deploy required.');
const directory = join(homedir(), '.config/tedx-cloudflare');
const credentials = JSON.parse(await readFile(join(directory, 'credentials.json'), 'utf8'));
const inventory = JSON.parse(await readFile('.cloudflare/environment-inventory.json', 'utf8'));
if (!inventory.productionReady || inventory.unresolvedMaskedNames.length) throw new Error('Original production keys must be recovered first.');
const environment = JSON.parse(await readFile('.cloudflare/production-secrets.json', 'utf8'));
requireEnvironment(environment, inventory.productionNames);
const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
const liveProduction = config.env.production.vars.CF_RUN_SCHEDULES === 'true';
if (!['false','true'].includes(config.env.production.vars.CF_RUN_SCHEDULES) || config.env.production.workers_dev !== false) throw new Error('Explicit scheduler mode and a disabled production workers.dev address required.');
if (liveProduction) {
  const activation = JSON.parse(await readFile('.cloudflare/production-scheduler-activation.json','utf8'));
  if (!activation.netlifyExecutionStopped || !activation.schedulesEnabled || activation.worker !== 'tedxamman') throw new Error('Completed scheduler handoff required for live production updates.');
}
const headers = { Authorization: `Bearer ${credentials.api_token}` };
const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/subscriptions`, { headers });
const subscriptions = await response.json();
if (!response.ok || !subscriptions.success || !subscriptions.result.some(s => s.rate_plan?.id === 'free' && s.price === 0)) throw new Error('Workers Free plan could not be verified.');
if (liveProduction) {
  const current = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/workers/scripts/tedxamman/settings`, {headers});
  const data = await current.json();
  if (!current.ok || !data.success || data.result.bindings.find(b => b.name === 'CF_RUN_SCHEDULES')?.text !== 'true') throw new Error('This updater cannot perform an initial scheduler activation. Use the guarded handoff script.');
}
// Read the service-role schema without executing maintenance or claiming jobs.
// Refuse the upload if the new dispatcher routine has not been installed first.
const schemaResponse = await fetch((environment.SUPABASE_URL || environment.VITE_SUPABASE_URL) + '/rest/v1/', {
  headers: { apikey: environment.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${environment.SUPABASE_SERVICE_ROLE_KEY}`, Accept: 'application/openapi+json' },
  signal: AbortSignal.timeout(10000),
});
if (!schemaResponse.ok) throw new Error('Cannot verify the email-dispatch database migration before deployment.');
const schema = await schemaResponse.json();
const studioRoutines = ['role_studio_create', 'role_studio_stage', 'role_studio_submit', 'role_studio_manage', 'role_studio_discardable'];
if (studioRoutines.some(name => !schema.paths?.['/rpc/' + name]?.post)) {
  throw new Error('Apply setup_db_phase72_role_studio.sql before releasing the private organizer rehearsal.');
}
const rehearsalRoutines = ['role_studio_v2_create', 'role_studio_v2_open', 'role_studio_v2_write',
  'role_studio_v2_stage_media', 'role_studio_v2_route_counts'];
if (rehearsalRoutines.some(name => !schema.paths?.['/rpc/' + name]?.post)) {
  throw new Error('Apply setup_db_phase73a_role_studio.sql before releasing Role Studio V2.');
}
if (!schema.definitions?.role_studio_uploads?.properties?.prompt_team_id) {
  throw new Error('Apply setup_db_phase73a_required_role_media.sql before releasing the required photo and video stage.');
}
const shiftRoutines = ['role_studio_shift_create', 'role_studio_shift_open', 'role_studio_shift_write', 'role_studio_shift_stage'];
if (shiftRoutines.some(name => !schema.paths?.['/rpc/' + name]?.post)) {
  throw new Error('Apply setup_db_phase74_role_studio_shift.sql before releasing the five-team Role Studio.');
}
const eventTables = ['event_applications', 'event_workshop', 'event_programmes'];
const eventRoutines = ['submit_event_application', 'edit_event_programme', 'update_event_workshop'];
if (eventTables.some(name => !schema.paths?.['/' + name]?.get) ||
    eventRoutines.some(name => !schema.paths?.['/rpc/' + name]?.post)) {
  throw new Error('Apply setup_db_phase67_public_intake_programme.sql before deploying this Worker.');
}
const adminRoutines = ['admin_match_password', 'admin_end_session', 'admin_update_mfa', 'admin_finish_mfa_login',
  'admin_finish_password_reset', 'admin_mutate_team_member', 'admin_set_unpaid_order_payment'];
if (!schema.paths?.['/admin_unpaid_registrations']?.get ||
    adminRoutines.some(name => !schema.paths?.['/rpc/'+name]?.post) ||
    !schema.definitions?.admin_users?.properties?.revoked_session_ids ||
    !schema.definitions?.admin_users?.properties?.totp_last_step) {
  throw new Error('Apply admin dashboard database phases 62 through 64 before deploying this Worker.');
}
if (!schema.paths?.['/rpc/public_ticket_checkout_receipt']?.post ||
    !schema.paths?.['/rpc/create_public_ticket_checkout']?.post ||
    !schema.definitions?.ticket_checkout_requests?.properties?.confirmation_email_status) {
  throw new Error('Apply setup_db_phase65_ticket_checkout_retries.sql before deploying this Worker.');
}
const capacityGuard = await fetch((environment.SUPABASE_URL || environment.VITE_SUPABASE_URL) + '/rest/v1/rpc/ticket_reactivation_capacity_ready', {
  method: 'POST',
  headers: { apikey: environment.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${environment.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
  body: '{}', signal: AbortSignal.timeout(10000),
});
if (!capacityGuard.ok || await capacityGuard.json() !== true) {
  throw new Error('Install the enabled ticket reactivation guard from setup_db_phase66_ticket_reactivation_capacity.sql before deploying this Worker.');
}
if (!schema.paths?.['/rpc/prepare_email_dispatch']?.post) throw new Error('Apply setup_db_phase41_email_dispatch_preflight.sql before deploying this Worker.');
for(const routine of ['partner_require_access','partner_meeting_context','partner_communication_report','partner_queue_email','partner_email_eligible','sponsor_calendar_claim_team_updates','sponsor_calendar_finish_team_update','sponsor_calendar_invite_team','sponsor_meeting_remind_now','sponsor_meeting_channel_eligible','sponsor_calendar_schedule','sponsor_calendar_claim_operations','sponsor_calendar_finish_operation','sponsor_calendar_invitation_eligible','sponsor_calendar_claim','sponsor_calendar_commit','sponsor_calendar_action','sponsor_dashboard','sponsor_notification_tick','sponsor_commit_notification','sponsor_verify_password','sponsor_issue_invite','whatsapp_bridge_exchange'])if(!schema.paths?.['/rpc/'+routine]?.post)throw new Error('Apply setup_db_phase43_whatsapp_workspace.sql and setup_db_phase44_sponsorship_workspace.sql and calendar migrations through setup_db_phase52_partnership_communications.sql before deploying this Worker.');
for(const routine of ['curation_dashboard','curation_mutate','curation_provision_member','curation_issue_invite','curation_activate_account','curation_verify_password','curation_calendar_claim','curation_calendar_action','curation_notification_tick','curation_email_eligible','admin_mutate_speaker','admin_review_speaker_nomination','curation_set_nomination_intake','curation_dossier_report','curation_save_dossier','curation_save_resource','curation_queue_outreach','curation_outreach_receipt','curation_outreach_eligible','curation_cancel_outreach'])if(!schema.paths?.['/rpc/'+routine]?.post)throw new Error('Apply Curation database phases53–60 before deploying this Worker.');
// Phase60 changes an existing routine, so its presence alone cannot prove the
// removed-attendee and corrected-phone delivery guards are installed.
const migrationResponse=await fetch((environment.SUPABASE_URL||environment.VITE_SUPABASE_URL)+'/rest/v1/rpc/curation_delivery_safety_version',{
 method:'POST',headers:{apikey:environment.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${environment.SUPABASE_SERVICE_ROLE_KEY}`,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(10000),
});
if(!migrationResponse.ok||await migrationResponse.json()!==60)throw new Error('Apply phase60 Curation reminder delivery safety before deployment.');
// The public site reads its sanitized server endpoint. Raw browser-role table
// access must remain closed so saved private contact links cannot bypass it.
const publicKey=environment.VITE_SUPABASE_ANON_KEY||environment.SUPABASE_ANON_KEY;
if(!publicKey)throw new Error('Public database-role key is required to verify team contact privacy.');
const teamPrivacyResponse=await fetch((environment.SUPABASE_URL||environment.VITE_SUPABASE_URL)+'/rest/v1/team_members?select=links&limit=0',{
 headers:{apikey:publicKey,Authorization:`Bearer ${publicKey}`},signal:AbortSignal.timeout(10000),
});
const teamPrivacyBody=await teamPrivacyResponse.json();
if(![401,403].includes(teamPrivacyResponse.status)||teamPrivacyBody.code!=='42501')throw new Error('Apply phase61 team contact privacy before deployment.');
const queueResponse=await fetch('https://api.cloudflare.com/client/v4/accounts/'+credentials.account_id+'/queues',{headers});
const queues=await queueResponse.json();if(!queueResponse.ok||!queues.success||!queues.result.some(q=>q.queue_name==='tedxamman-email-dispatch'))throw new Error('Provision the Free email queue before deployment.');
async function wrangler(args) {
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], {
    stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CLOUDFLARE_API_TOKEN: credentials.api_token, CLOUDFLARE_ACCOUNT_ID: credentials.account_id, WRANGLER_SEND_METRICS: 'false' },
  });
  // Never print secret values, binding dumps or provider error bodies.
  child.stdout.resume(); child.stderr.resume();
  const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', resolve); });
  if (code !== 0) throw new Error(`Wrangler ${args[0]} exited ${code}.`);
}
// Ship code and connection secrets in the same Worker version. A separate
// secret update can otherwise let the scheduler run new code against the old DB.
await wrangler(['deploy', '--env', 'production', '--secrets-file', '.cloudflare/production-secrets.json']);
console.log(liveProduction ? 'Live production Worker and static assets updated; scheduler mode retained.' : 'Production Worker and static assets staged; schedulers disabled.');
const check = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/workers/scripts/tedxamman/settings`, { headers });
const settings = await check.json();
if (!check.ok || !settings.success) throw new Error('Cannot verify production bindings.');
const names = settings.result.bindings.filter(b => b.type === 'secret_text').map(b => b.name).sort();
if (JSON.stringify(names) !== JSON.stringify([...inventory.productionNames].sort())) throw new Error('Production secret binding names do not match the reviewed inventory.');
const schedule = settings.result.bindings.find(b => b.name === 'CF_RUN_SCHEDULES');
if (schedule?.text !== config.env.production.vars.CF_RUN_SCHEDULES) throw new Error('Verified production scheduler mode was not retained.');
await writeFile('.cloudflare/production-deployment.json', JSON.stringify({ checkedAt: new Date().toISOString(), worker: 'tedxamman', productionSecretsBound: names.length, originalKeysPreserved: true, schedulesEnabled: liveProduction, customDomainsConnected: liveProduction, subscriptionPrice: 0 }, null, 2));
console.log(`${names.length} original production secret bindings verified on Cloudflare Free.`);

import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Run the real booking handler with provider boundaries replaced. No network,
// SMTP delivery or live candidate records are involved in these scenarios.
const bundle = await build({
  entryPoints: ['netlify/functions/interview-booking.ts'], bundle: true, write: false,
  format: 'esm', platform: 'node', logLevel: 'silent',
  plugins: [{ name: 'interview-delivery-fixtures', setup(builder) {
    builder.onResolve({ filter: /^(?:@supabase\/supabase-js|.*\/(?:email-utils|google-calendar|invitation-security|admin-security))$/ }, args => ({ path: args.path, namespace: 'fixture' }));
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, args => {
      if (args.path === '@supabase/supabase-js') return { contents: `
        export function createClient(){return {
          from(){let selected='',updating=false;const chain={
            select(value){selected=value;return chain;},eq(){return chain;},gt(){return chain;},ilike(){return chain;},update(){updating=true;return chain;},
            async maybeSingle(){const s=globalThis.__interviewDeliveryFixture;
              if(updating)return {data:s.cancelled?null:{id:s.slot.id},error:null};
              return {data:selected.includes('status')?{...s.slot,status:'available'}:null,error:null};},
            then(resolve){return Promise.resolve({data:[],error:null,count:1}).then(resolve);}
          };return chain;},
          async rpc(){return {data:{slot:globalThis.__interviewDeliveryFixture.slot,replayed:false},error:null};}
        };}
      ` };
      if (args.path.endsWith('/email-utils')) return { contents: `export const EMAIL_CONFIG={SMTP_USER:'wrong-environment-sender@example.test',ADMIN_ALERT_EMAILS:['manager@example.test']};export async function sendSecureEmail(options){globalThis.__interviewDeliveryFixture.emails.push(options);return {success:true};}` };
      if (args.path.endsWith('/google-calendar')) return { contents: `export async function createGoogleCalendarMeeting(params){const s=globalThis.__interviewDeliveryFixture;s.creates.push(params);return s.calendarOK?{success:true,eventId:params.eventId,meetLink:s.slot.meet_link}:{success:false,error:'Provider response uncertain'};}export async function cancelGoogleCalendarMeeting(id){globalThis.__interviewDeliveryFixture.cancellations.push(id);return true;}` };
      if (args.path.endsWith('/invitation-security')) return { contents: `export function verifyInvitationAccess(){return {accessJti:'fixture',sub:'fixture',invitationType:'interview'};}` };
      return { contents: `export function getCorsHeaders(){return {};}` };
    });
  } }],
});
const { handler } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('booking confirmations never issue another calendar invitation on success, uncertain API failure or a cancellation race', async () => {
  type Fixture = {slot:{id:string;datetime:string;duration_minutes:number;meet_link:string;status:string};calendarOK:boolean;cancelled:boolean;emails:{html:string;attachments?:unknown[]}[];creates:{eventId:string}[];cancellations:string[]};
  const state = globalThis as typeof globalThis & { __interviewDeliveryFixture?: Fixture };
  for (const scenario of ['success', 'uncertain', 'cancelled']) {
    state.__interviewDeliveryFixture = {
      slot: { id: '10000000-0000-4000-8000-000000000001', datetime: new Date(Date.now()+86400000).toISOString(), duration_minutes: 15, meet_link: 'https://meet.google.com/abc-defg-hij', status: 'booked' },
      calendarOK: scenario !== 'uncertain', cancelled: scenario === 'cancelled', emails: [], creates: [], cancellations: [],
    };
    const s = state.__interviewDeliveryFixture;
    const response = await handler({ httpMethod: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invitationAccessToken: 'fixture', firstName: 'Test', lastName: 'Candidate', email: 'candidate@example.test', phone: '+962790000000', slotId: s.slot.id }) }, {});
    assert.equal(s.creates.length, 1);
    assert.equal(s.creates[0].eventId, s.slot.id.replaceAll('-', ''));
    if (scenario === 'cancelled') {
      assert.equal(response.statusCode, 409);
      assert.equal(s.emails.length, 0);
      assert.equal(s.cancellations.length, 1);
    } else {
      assert.equal(response.statusCode, 200);
      assert.equal(s.emails.length, 2);
      for (const email of s.emails) {
        assert.deepEqual(email.attachments || [], [], 'No independent REQUEST/ICS attachment');
        assert.doesNotMatch(email.html, /invitation.*(?:is attached|also attached)/i);
        assert.match(email.html, /communication@tedxamman\.org/);
      }
      assert.match(s.emails[0].html, scenario === 'success' ? /sent separately/ : /still needs to confirm/);
    }
  }
  delete state.__interviewDeliveryFixture;
});

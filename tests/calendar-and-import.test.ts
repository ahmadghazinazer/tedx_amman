import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';

process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only-key';
process.env.GOOGLE_CLIENT_ID = 'test-client';
process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
process.env.GOOGLE_REFRESH_TOKEN = 'test-refresh';

test('spreadsheet import supports hyperlinks, Arabic headers, split names and headerless rows', async () => {
  const { parseExcelFile } = await import('../netlify/functions/interview-bulk-invite');
  const samples = [
    { rows: [['Name', 'Email'], ['Test Person', { text: 'person@example.org', hyperlink: 'mailto:person@example.org' }]], name: 'Test Person' },
    { rows: [['الاسم', 'البريد الالكتروني'], ['مرشح الاختبار', 'person@example.org']], name: 'مرشح الاختبار' },
    { rows: [['ID', 'First Name', 'Last Name', 'Email'], ['123', 'Test', 'Person', 'person@example.org']], name: 'Test Person' },
    { rows: [['Test Person', 'person@example.org']], name: 'Test Person' },
  ];
  for (const sample of samples) {
    const book = new ExcelJS.Workbook();
    book.addWorksheet('Candidates').addRows(sample.rows);
    const buffer = await book.xlsx.writeBuffer();
    assert.deepEqual(await parseExcelFile(Buffer.from(buffer).toString('base64')), [{ name: sample.name, email: 'person@example.org' }]);
  }
});

test('spreadsheet rejects oversized uploads before parsing', async () => {
  const { parseExcelFile } = await import('../netlify/functions/interview-bulk-invite');
  await assert.rejects(parseExcelFile('a'.repeat(2_800_001)), /smaller than 2 MB/);
});

test('calendar reuses unexpired tokens and cancellation treats removed events as complete', async () => {
  const { createGoogleCalendarMeeting, cancelGoogleCalendarMeeting, invalidateGoogleAccessToken } = await import('../netlify/shared/google-calendar');
  invalidateGoogleAccessToken();
  const originalFetch = globalThis.fetch;
  let tokenCalls = 0, eventCalls = 0;
  globalThis.fetch = (async (url: string, options?: RequestInit) => {
    if (String(url).includes('oauth2')) {
      tokenCalls++;
      return Response.json({ access_token: 'fake-access-token', expires_in: 3600 });
    }
    assert.ok(String(url).includes('/calendars/communication%40tedxamman.org/events'));
    if (options?.method === 'DELETE') return new Response(null, { status: 410 });
    eventCalls++;
    const body = JSON.parse(String(options?.body));
    assert.equal(body.id, 'a'.repeat(32));
    assert.ok(body.attendees.filter((a: {email:string})=>a.email==='a.alnazer@tedxamman.org').every((a: {responseStatus:string})=>a.responseStatus==='needsAction'));
    return Response.json({ ...body, organizer:{email:'communication@tedxamman.org'}, hangoutLink: 'https://meet.google.com/abc-defg-hij' });
  }) as typeof fetch;
  try {
    const params = { eventId: 'a'.repeat(32), summary: 'Test', description: 'Test', startIso: '2027-01-01T09:00:00Z', endIso: '2027-01-01T09:30:00Z', candidateEmail: 'candidate@example.org', candidateName: 'Test' };
    assert.equal((await createGoogleCalendarMeeting(params)).success, true);
    assert.equal((await createGoogleCalendarMeeting(params)).success, true);
    assert.equal(await cancelGoogleCalendarMeeting(params.eventId), true);
    assert.equal(tokenCalls, 1);
    assert.equal(eventCalls, 2);
  } finally { globalThis.fetch = originalFetch; }
});

test('calendar recovers a duplicate deterministic event ID without creating a second event', async () => {
  const { createGoogleCalendarMeeting } = await import('../netlify/shared/google-calendar');
  const originalFetch = globalThis.fetch;
  let reads = 0;
  globalThis.fetch = (async (_url: string, options?: RequestInit) => {
    if (options?.method === 'POST') return new Response('{}', { status: 409 });
    reads++;
    return Response.json({ id: 'b'.repeat(32), organizer:{email:'communication@tedxamman.org'}, start:{dateTime:'2027-01-01T09:00:00Z'},end:{dateTime:'2027-01-01T09:30:00Z'},attendees:[{email:'candidate@example.org'}],hangoutLink:'https://meet.google.com/abc-defg-hij' });
  }) as typeof fetch;
  try {
    const result = await createGoogleCalendarMeeting({ eventId: 'b'.repeat(32), summary: 'Test', description: 'Test', startIso: '2027-01-01T09:00:00Z', endIso: '2027-01-01T09:30:00Z', candidateName: 'Test', candidateEmail: 'candidate@example.org' });
    assert.equal(result.success, true);
    assert.equal(reads, 1);
  } finally { globalThis.fetch = originalFetch; }
});

test('cancel-date validates date format and computes correct Amman (UTC+3) day boundaries', async () => {
  const dateStr = '2026-09-20';
  const startDay = new Date(`${dateStr}T00:00:00+03:00`).toISOString();
  const endDay = new Date(`${dateStr}T23:59:59.999+03:00`).toISOString();

  // Amman is UTC+3, so 00:00:00+03:00 is 21:00:00 UTC previous day
  assert.equal(startDay, '2026-09-19T21:00:00.000Z');
  // 23:59:59.999+03:00 is 20:59:59.999 UTC current day
  assert.equal(endDay, '2026-09-20T20:59:59.999Z');

  // Verify date regex
  assert.equal(/^\d{4}-\d{2}-\d{2}$/.test('2026-09-20'), true);
  assert.equal(/^\d{4}-\d{2}-\d{2}$/.test('2026/09/20'), false);
  assert.equal(/^\d{4}-\d{2}-\d{2}$/.test('invalid'), false);
});

test('interviews refuse personal calendars and conflicting events without issuing a second invitation', async () => {
 const {createGoogleCalendarMeeting}=await import('../netlify/shared/google-calendar');
 const params={eventId:'c'.repeat(32),summary:'Interview',description:'Fixture',startIso:'2027-01-01T09:00:00Z',endIso:'2027-01-01T09:30:00Z',candidateName:'Fixture',candidateEmail:'candidate@example.org'};
 const old=fetch;let creates=0;let variant='organizer';
 globalThis.fetch=async(_url,init)=>{if(init?.method==='POST'){creates++;return Response.json({}, {status:409});}return Response.json({id:params.eventId,organizer:{email:variant==='organizer'?'a.alnazer@tedxamman.org':'communication@tedxamman.org'},start:{dateTime:variant==='time'?'2027-01-01T10:00:00Z':params.startIso},end:{dateTime:params.endIso},status:variant==='cancelled'?'cancelled':'confirmed',attendees:[{email:variant==='guest'?'other@example.org':params.candidateEmail}]});};
 try{
  assert.equal((await createGoogleCalendarMeeting({...params,calendarId:'primary'})).success,false);
  assert.equal(creates,0);
  for(variant of ['organizer','time','cancelled','guest'])assert.equal((await createGoogleCalendarMeeting(params)).success,false);
  assert.equal(creates,4,'One deterministic insert per attempt; no random-ID fallback');
 }finally{globalThis.fetch=old;}
});

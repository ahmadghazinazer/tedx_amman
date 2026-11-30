import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import type { HandlerContext, HandlerEvent } from '@netlify/functions';
import { signInvitationAccess } from '../netlify/shared/invitation-security';
import { requestEvent } from '../cloudflare/adapter';

process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only-key';
process.env.INVITATION_ACCESS_SECRET = 'local-organizer-validation-test-secret';
const { handler } = await import('../netlify/functions/organizer-registration');

const pdf = Buffer.from('%PDF-1.4\n' + 'Synthetic fixture\n'.repeat(40) + '%%EOF');
const paddedPdf = (size: number) => {
  const bytes = Buffer.alloc(size, ' ');
  bytes.write('%PDF-1.4\n'); bytes.write('%%EOF', size - 5);
  return bytes;
};
const upload = (bytes: Buffer, name = 'cv.pdf', type = 'application/pdf') => ({ data: bytes.toString('base64'), name, type });
function registration() {
  return {
    firstName: 'Synthetic', lastName: 'Organizer', email: 'organizer@example.test',
    phone: '0000000000', address: 'Fixture address', gender: 'Prefer not to say', dateOfBirth: '2000-01-01',
    tshirtSize: 'M', hoodieSize: 'M', pantsSize: 'M', shoeSize: '40', attendedTedx: 'No', organizedTedx: 'No',
    preferredPosition: 'operations', motivation: 'Synthetic validation fixture',
    tedProfileName: 'Synthetic Organizer', tedProfileUrl: 'https://www.ted.com/profiles/12345678',
    invitationAccessToken: signInvitationAccess({ sub: randomUUID(), accessJti: randomUUID(), invitationType: 'organizer',
      inviteeName: 'Synthetic Organizer', inviteeEmail: 'organizer@example.test' }),
    formalPhoto: upload(Buffer.from('89504e470d0a1a0a', 'hex'), 'photo.png', 'image/png'),
    signedNdaEnglish: upload(pdf, 'english.pdf'), signedNdaArabic: upload(pdf, 'arabic.pdf'), ndaAccepted: true,
  };
}
async function submit(payload: object, viaCloudflare = false) {
  const body = JSON.stringify(payload);
  const event = viaCloudflare
    ? await requestEvent(new Request('https://tedxamman.org/.netlify/functions/organizer-registration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }))
    : { httpMethod: 'POST', headers: {}, body, isBase64Encoded: false } as HandlerEvent;
  const response = await handler(event, {} as HandlerContext);
  assert.ok(response);
  return { status: response.statusCode, body: JSON.parse(response.body || '{}') };
}

test('missing or empty CVs are rejected before uploads, database access or email', async () => {
  const originalFetch = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = (async () => { networkCalls++; throw new Error('Unexpected network call'); }) as typeof fetch;
  try {
    for (const cvResume of [undefined, null, {}, { data: '', name: 'empty.pdf', type: 'application/pdf' }]) {
      const result = await submit({ ...registration(), cvResume });
      assert.equal(result.status, 400);
      assert.equal(result.body.reason, 'cv_resume_required');
    }
    assert.equal(networkCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('invalid and oversized CVs cannot satisfy the required document check', async () => {
  const originalFetch = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = (async () => { networkCalls++; throw new Error('Unexpected network call'); }) as typeof fetch;
  try {
    for (const cvResume of [upload(Buffer.from('not a PDF')), upload(Buffer.alloc(10 * 1024 * 1024 + 1)), upload(pdf, 'cv.txt', 'text/plain')]) {
      const result = await submit({ ...registration(), cvResume });
      assert.equal(result.status, 400);
      assert.equal(result.body.reason, 'invalid_document');
    }
    assert.equal(networkCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('raising the CV limit preserves the 2 MB photo and NDA limits', async () => {
  const originalFetch = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = (async () => { networkCalls++; throw new Error('Unexpected network call'); }) as typeof fetch;
  try {
    for (const field of ['formalPhoto', 'signedNdaEnglish', 'signedNdaArabic']) {
      const result = await submit({ ...registration(), cvResume: upload(pdf), [field]: field === 'formalPhoto'
        ? upload(Buffer.alloc(2 * 1024 * 1024 + 1), 'photo.png', 'image/png') : upload(paddedPdf(2 * 1024 * 1024 + 1)) });
      assert.equal(result.status, 400);
      assert.equal(result.body.reason, 'invalid_document');
    }
    assert.equal(networkCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('an exact 10 MB CV and 16 MB of attachments pass Cloudflare and reach the private atomic registration request', async () => {
  const originalFetch = globalThis.fetch;
  const paths: string[] = [];
  let savedDocuments: Record<string, { path: string; sha256: string; size: number; type: string }> | undefined;
  let cleanup = false;
  globalThis.fetch = (async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    assert.equal(url.hostname, 'example.supabase.co');
    if (init?.method === 'POST' && url.pathname.startsWith('/storage/v1/object/organizer-documents/')) {
      paths.push(url.pathname);
      return Response.json({ Key: url.pathname });
    }
    if (url.pathname === '/rest/v1/rpc/complete_organizer_registration') {
      savedDocuments = JSON.parse(String(init?.body)).p_documents;
      // Stop before receipt emails: this fixture exercises the existing duplicate-registration rollback.
      return Response.json({ message: 'already_completed', code: 'P0001' }, { status: 409 });
    }
    if (init?.method === 'DELETE' && url.pathname === '/storage/v1/object/organizer-documents') {
      cleanup = true;
      return Response.json([]);
    }
    throw new Error('Unexpected network operation');
  }) as typeof fetch;
  try {
    const cv = paddedPdf(10 * 1024 * 1024);
    const photo = Buffer.alloc(2 * 1024 * 1024); Buffer.from('89504e470d0a1a0a', 'hex').copy(photo);
    const result = await submit({ ...registration(), cvResume: upload(cv),
      formalPhoto: upload(photo, 'photo.png', 'image/png'),
      signedNdaEnglish: upload(paddedPdf(2 * 1024 * 1024), 'english.pdf'),
      signedNdaArabic: upload(paddedPdf(2 * 1024 * 1024), 'arabic.pdf'),
    }, true);
    assert.equal(result.status, 409);
    assert.equal(result.body.reason, 'registration_already_completed');
    assert.equal(paths.length, 6);
    assert.ok(savedDocuments?.cvResume);
    assert.match(savedDocuments.cvResume.path, /^[0-9a-f-]+\/cvResume-[0-9a-f-]+\.pdf$/);
    assert.equal(savedDocuments.cvResume.sha256, createHash('sha256').update(cv).digest('hex'));
    assert.equal(savedDocuments.cvResume.size, cv.length);
    assert.equal(savedDocuments.cvResume.type, 'application/pdf');
    assert.equal(cleanup, true);
  } finally { globalThis.fetch = originalFetch; }
});

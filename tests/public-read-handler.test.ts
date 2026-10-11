import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HandlerEvent } from '@netlify/functions';
import { publicReadHandler } from '../netlify/shared/public-read-handler';

const event = (method: string): HandlerEvent => ({
  httpMethod: method, path: '/.netlify/functions/public-speakers',
  headers: { Authorization: 'Bearer valid-admin', cookie: 'session=admin', origin: 'https://tedxamman.org' },
  multiValueHeaders: { AUTHORIZATION: ['Bearer valid-admin'], Cookie: ['session=admin'], accept: ['application/json'] },
  queryStringParameters: { year: '2027' }, multiValueQueryStringParameters: {},
  body: null, isBase64Encoded: false, rawUrl: '', rawQuery: '',
});

test('public read endpoints strip admin credentials without changing public filters', async () => {
  const handler = publicReadHandler(async input => {
    assert.deepEqual(input.headers, { origin: 'https://tedxamman.org' });
    assert.deepEqual(input.multiValueHeaders, { accept: ['application/json'] });
    assert.deepEqual(input.queryStringParameters, { year: '2027' });
    return { statusCode: 200, body: '{"public":true}' };
  });
  const request = event('GET');
  assert.equal((await handler(request, {} as never, () => {}))?.statusCode, 200);
  assert.equal(request.headers.Authorization, 'Bearer valid-admin');
});

test('public read endpoints reject all mutations before reaching a shared admin handler', async () => {
  let calls = 0;
  const handler = publicReadHandler(async () => { calls++; return { statusCode: 200, body: '' }; });
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    assert.equal((await handler(event(method), {} as never, () => {}))?.statusCode, 405);
  }
  assert.equal(calls, 0);
});

test('public HEAD uses the public GET projection and returns no body', async () => {
  const handler = publicReadHandler(async input => {
    assert.equal(input.httpMethod, 'GET');
    return { statusCode: 200, body: '{"public":true}' };
  });
  assert.equal((await handler(event('HEAD'), {} as never, () => {}))?.body, '');
  const options = publicReadHandler(async () => ({ statusCode: 204, body: 'ignored', headers: { 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' } }));
  const reply = await options(event('OPTIONS'), {} as never, () => {});
  assert.equal(reply?.headers?.['Access-Control-Allow-Methods'], 'GET, HEAD, OPTIONS');
  assert.equal(reply?.body, '');
});

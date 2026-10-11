import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { assetRangeResponse } from '../cloudflare/asset-response';

const data = Uint8Array.from({length:100},(_,i)=>i);
const asset = () => new Response(data,{headers:{'Content-Type':'video/mp4','Content-Length':'100',ETag:'"current"'}});
test('Cloudflare media ranges stream only the requested bytes', async () => {
  for(const [range,start,end] of [['bytes=10-29',10,29],['bytes=90-',90,99],['bytes=-8',92,99]] as const) {
    const response=assetRangeResponse(new Request('https://site.test/film.mp4',{headers:{Range:range}}),asset());
    assert.equal(response.status,206);assert.equal(response.headers.get('Content-Range'),`bytes ${start}-${end}/100`);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()),data.slice(start,end+1));
  }
});
test('Cloudflare media ranges reject impossible positions and respect If-Range', async () => {
  for(const range of ['bytes=100-','bytes=70-40','bytes=-0']) {
    const response=assetRangeResponse(new Request('https://site.test/film.mp4',{headers:{Range:range}}),asset());
    assert.equal(response.status,416);assert.equal(response.headers.get('Content-Range'),'bytes */100');
  }
  const request=new Request('https://site.test/film.mp4',{headers:{Range:'bytes=10-29','If-Range':'"stale"'}});
  assert.equal(assetRangeResponse(request,asset()).status,200);
});
test('Cloudflare ranges use packaged video length when the binding omits it', async () => {
  const response=assetRangeResponse(new Request('https://site.test/film.mp4',{headers:{Range:'bytes=5-9'}}),new Response(data,{headers:{'Content-Type':'video/mp4'}}),100);
  assert.equal(response.status,206);assert.equal(response.headers.get('Content-Length'),'5');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()),data.slice(5,10));
});

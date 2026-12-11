import assert from 'node:assert/strict';
import {test} from 'node:test';

test('API responde con cabeceras base y HSTS en producción', async (t) => {
  const previous=process.env.NODE_ENV;
  process.env.NODE_ENV='production';
  try {
    const {createApp}=await import('../backend/server.mjs');
    const server=createApp({db:null,jwtSecret:''}).listen(0,'127.0.0.1');
    t.after(()=>new Promise<void>(resolve=>server.close(()=>resolve())));
    await new Promise<void>(resolve=>server.once('listening',()=>resolve()));
    const address=server.address();
    assert.ok(address&&typeof address!=='string');
    const response=await fetch(`http://127.0.0.1:${address.port}/api/auth/status`);
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-security-policy')||'missing',/default-src 'self'/);
    assert.equal(response.headers.get('strict-transport-security'),'max-age=63072000; includeSubDomains');
    assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    assert.equal(response.headers.get('x-frame-options'),'DENY');
    assert.equal(response.headers.get('permissions-policy'),'camera=(), microphone=(), geolocation=()');
    assert.equal(response.headers.get('referrer-policy'),'strict-origin-when-cross-origin');
    assert.equal(response.headers.get('cross-origin-opener-policy'),'same-origin');
    await response.body?.cancel();
  } finally {
    if(previous===undefined)delete process.env.NODE_ENV;
    else process.env.NODE_ENV=previous;
  }
});

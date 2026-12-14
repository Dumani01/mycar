import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../backend/server.mjs';

async function check(db: unknown) {
  const server=createApp({db:db as never,jwtSecret:'mycar-test-secret-with-at-least-32-chars'}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  try {
    const address=server.address();
    if(!address||typeof address==='string')throw new Error('No test address');
    const response=await fetch(`http://127.0.0.1:${address.port}/api/health`);
    return {status:response.status,body:await response.json(),cache:response.headers.get('cache-control')};
  } finally {
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
}

test('health verifies SQL connectivity without exposing an error',async()=>{
  const connected=await check({execute:async()=>[[{ok:1}],[]]});
  assert.equal(connected.status,200);
  assert.deepEqual(connected.body,{status:'ok',database:'connected'});
  assert.equal(connected.cache,'no-store');
  const disconnected=await check({execute:async()=>{throw new Error('private database detail');}});
  assert.equal(disconnected.status,503);
  assert.deepEqual(disconnected.body,{status:'unavailable',database:'disconnected'});
  assert.equal(JSON.stringify(disconnected.body).includes('private database detail'),false);
  const unconfigured=await check(null);
  assert.equal(unconfigured.status,503);
  assert.deepEqual(unconfigured.body,{status:'unavailable',database:'unconfigured'});
});

import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {test} from 'node:test';
import jwt from 'jsonwebtoken';
import {createApp} from '../backend/server.mjs';
import {decodeVin} from '../backend/vin.mjs';

const VIN='1HGCM82633A004352';
const secret='mycar-vin-test-secret-at-least-32-characters';

test('vPIC receives a normalized VIN and model year, and returns attributed suggestions',async()=>{
  let requestedUrl='';
  const result=await decodeVin(` ${VIN.toLowerCase()} `,{
    modelYear:2022,
    fetchImpl:async(url)=>{
      requestedUrl=url;
      return {ok:true,json:async()=>({Results:[{Make:' TOYOTA ',Model:' Corolla ',ModelYear:'2022'}]})};
    },
  });
  assert.match(requestedUrl,/vpic\.nhtsa\.dot\.gov\/api\/vehicles\/DecodeVinValues\//);
  assert.equal(new URL(requestedUrl).searchParams.get('modelyear'),'2022');
  assert.deepEqual(result.suggestions,{make:'TOYOTA',model:'Corolla',modelYear:2022});
  assert.equal(result.vin,VIN);
  assert.equal(result.found,true);
  assert.equal(result.manualEntry,true);
  assert.equal(result.source.name,'NHTSA vPIC');
});

test('empty vPIC result preserves manual entry without inventing vehicle details',async()=>{
  const result=await decodeVin(VIN,{fetchImpl:async()=>({ok:true,json:async()=>({Results:[]})})});
  assert.equal(result.found,false);
  assert.deepEqual(result.suggestions,{make:null,model:null,modelYear:null});
  assert.equal(result.manualEntry,true);
});

test('VIN and model year validation avoid unnecessary external requests',async()=>{
  let called=false;
  const fetchImpl=async()=>{called=true;throw new Error('unexpected fetch');};
  await assert.rejects(decodeVin('1IOQ',{fetchImpl}),(error)=>error.code==='INVALID_VIN');
  await assert.rejects(decodeVin(VIN,{modelYear:'2022x',fetchImpl}),(error)=>error.code==='INVALID_YEAR');
  assert.equal(called,false);
});

test('upstream timeout, HTTP failure and malformed JSON are classified',async()=>{
  await assert.rejects(
    decodeVin(VIN,{fetchImpl:async()=>{throw new DOMException('timed out','TimeoutError');}}),
    (error)=>error.code==='UPSTREAM_TIMEOUT',
  );
  await assert.rejects(
    decodeVin(VIN,{fetchImpl:async()=>({ok:false,status:503})}),
    (error)=>error.code==='UPSTREAM_FAILURE',
  );
  await assert.rejects(
    decodeVin(VIN,{fetchImpl:async()=>({ok:true,json:async()=>{throw new SyntaxError('invalid');}})}),
    (error)=>error.code==='UPSTREAM_FAILURE',
  );
});

test('VIN endpoint requires authentication and offers manual entry on invalid or failed lookup',async()=>{
  const db={execute:async(sql)=>{
    if(sql.startsWith('SELECT id FROM auth_sessions'))return [[{id:'00000000-0000-4000-8000-000000000001'}],[]];
    if(sql.startsWith('SELECT id,email'))return [[{id:'owner-1',email:'owner@example.test',full_name:'Owner',is_active:1,password_hash:'fixture-hash'}],[]];
    if(sql.startsWith('SELECT role_code'))return [[{role_code:'propietario'}],[]];
    throw new Error(`Unexpected SQL: ${sql}`);
  }};
  let upstreamFails=false;
  const app=createApp({db,jwtSecret:secret,fetchImpl:async()=>{
    if(upstreamFails)throw new DOMException('timed out','TimeoutError');
    return {ok:true,json:async()=>({Results:[]})};
  }});
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const token=jwt.sign({sub:'owner-1',jti:'00000000-0000-4000-8000-000000000001',credential:createHmac('sha256',secret).update('fixture-hash').digest('hex')},secret,{issuer:'mycar',audience:'mycar-web'});
  const get=(path)=>fetch(base+path,{headers:{authorization:`Bearer ${token}`}});
  try{
    assert.equal((await fetch(`${base}/api/vin/${VIN}`)).status,401);
    let response=await get('/api/vin/invalid');
    assert.equal(response.status,400);
    assert.equal((await response.json()).manualEntry,true);
    response=await get(`/api/vin/${VIN}?modelYear=2022`);
    assert.equal(response.status,200);
    assert.equal((await response.json()).found,false);
    upstreamFails=true;
    response=await get(`/api/vin/${VIN}`);
    assert.equal(response.status,504);
    assert.equal((await response.json()).manualEntry,true);
  }finally{server.close();}
});

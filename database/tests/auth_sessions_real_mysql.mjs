import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import {createDatabase,installAuthRoutes} from '../../backend/auth.mjs';
import {withDatabaseContext} from '../../backend/postgres.mjs';
import {createApp} from '../../backend/server.mjs';
import {consentFixture} from './consent-fixture.mjs';

// Ejecución explícita sobre una instancia QA aislada con migraciones 001–008.
// Crea una cuenta identificable; no borra registros ni modifica cuentas previas.
const db=createDatabase();
const qaQuery=(...args)=>withDatabaseContext({roles:['administrador'],scope:'qa_fixture'},()=>db.execute(...args));
if(!db)throw new Error('Configura la conexión MySQL QA antes de ejecutar esta prueba.');
const secret=process.env.JWT_SECRET;
if(!secret||secret.length<32)throw new Error('Configura JWT_SECRET para esta prueba.');
const run=`sessions${Date.now()}`;
const account={email:`${run}@example.test`,password:randomBytes(24).toString('hex'),fullName:`QA ${run}`,...consentFixture};
let server,limitsServer;
try{
  server=createApp({db,jwtSecret:secret}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=async(path,{method='GET',body,cookie,token,csrf=true,expected=200}={})=>{
    const response=await fetch(base+path,{method,headers:{'content-type':'application/json',...(csrf?{'x-mycar-request':'same-origin'}:{}),...(cookie?{cookie}:{}),...(token?{authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>null);
    assert.equal(response.status,expected,`${method} ${path}: ${data?.error||response.status}`);
    return {data,cookie:response.headers.get('set-cookie')?.split(';')[0],setCookie:response.headers.get('set-cookie')};
  };
  const login=()=>call('/api/auth/login',{method:'POST',body:account});
  const user=(await call('/api/auth/register',{method:'POST',body:account,expected:201})).data.user;
  const first=await login(),second=await login(),third=await login();
  const firstId=jwt.decode(first.data.token).jti,secondId=jwt.decode(second.data.token).jti;
  assert.notEqual(firstId,secondId);
  assert.match(first.setCookie,/HttpOnly/);assert.match(first.setCookie,/SameSite=Strict/);
  const [rows]=await qaQuery('SELECT id,user_id,expires_at,revoked_at,created_at FROM auth_sessions WHERE user_id=?',[user.id]);
  assert.equal(rows.length,3);
  assert.ok(rows.every(row=>row.expires_at>row.created_at&&row.revoked_at===null));

  await call('/api/auth/logout',{method:'POST',cookie:first.cookie,csrf:false,expected:403});
  await call('/api/auth/me',{cookie:first.cookie});
  assert.match((await call('/api/auth/logout',{method:'POST',cookie:first.cookie,expected:204})).setCookie,/Max-Age=0/);
  await call('/api/auth/me',{cookie:first.cookie,expected:401});
  await call('/api/auth/me',{token:first.data.token,expected:401});
  await call('/api/auth/me',{cookie:second.cookie});
  await call('/api/auth/logout',{method:'POST',cookie:first.cookie,expected:204});
  await call('/api/auth/logout',{method:'POST',expected:204});

  const {sub,credential}=jwt.decode(second.data.token);
  const options={issuer:'mycar',audience:'mycar-web',expiresIn:'8h'};
  await call('/api/auth/me',{token:jwt.sign({sub,credential},secret,options),expected:401});
  await call('/api/auth/me',{token:jwt.sign({sub,credential,jti:'12345678-1234-4123-8123-123456789abc'},secret,options),expected:401});
  // El JWT sigue vigente: es la fila del servidor la que debe impedir acceso.
  await qaQuery('UPDATE auth_sessions SET created_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 2 HOUR),expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 HOUR) WHERE id=?',[jwt.decode(third.data.token).jti]);
  await call('/api/auth/me',{cookie:third.cookie,expected:401});

  const fourth=await login();
  const newPassword=randomBytes(24).toString('hex');
  await call('/api/auth/password',{method:'POST',cookie:second.cookie,body:{currentPassword:account.password,newPassword},expected:204});
  for(const session of [first,second,third,fourth])await call('/api/auth/me',{cookie:session.cookie,expected:401});
  const [revocations]=await qaQuery('SELECT COUNT(*) AS count FROM auth_sessions WHERE user_id=? AND revoked_at IS NULL',[user.id]);
  assert.equal(revocations[0].count,0);
  await call('/api/auth/login',{method:'POST',body:account,expected:401});
  account.password=newPassword;
  const fresh=await login();
  await call('/api/auth/me',{cookie:fresh.cookie});

  // La cuota usa un reloj inyectado: comprobamos recuperación sin pausas reales.
  let now=Date.now();
  const limitsApp=express();limitsApp.use(express.json());
  installAuthRoutes(limitsApp,{db,secret,rateClock:()=>now});
  limitsServer=limitsApp.listen(0,'127.0.0.1');
  await new Promise(resolve=>limitsServer.once('listening',resolve));
  const limitsBase=`http://127.0.0.1:${limitsServer.address().port}`;
  const limitedPost=(path,body)=>fetch(limitsBase+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  for(let i=0;i<10;i++){
    assert.equal((await limitedPost('/api/auth/login',{email:i%2?` ${account.email.toUpperCase()} `:account.email,password:'incorrect-password'})).status,401);
    assert.equal((await limitedPost('/api/auth/login',{email:`missing-${run}@example.test`,password:'incorrect-password'})).status,401);
  }
  const known=await limitedPost('/api/auth/login',account),unknown=await limitedPost('/api/auth/login',{email:`missing-${run}@example.test`,password:'incorrect-password'});
  assert.equal(known.status,429);assert.equal(unknown.status,429);
  assert.deepEqual(await known.json(),await unknown.json());assert.equal(known.headers.get('retry-after'),'900');
  now+=900001;
  assert.equal((await limitedPost('/api/auth/login',account)).status,200);
  for(let i=0;i<10;i++)assert.equal((await limitedPost('/api/auth/register',{})).status,400);
  const registration=await limitedPost('/api/auth/register',{});
  assert.equal(registration.status,429);assert.equal(registration.headers.get('retry-after'),'3600');
  now+=3600001;
  assert.equal((await limitedPost('/api/auth/register',{})).status,400);
  for(let i=0;i<60;i++)assert.equal((await limitedPost('/api/auth/login',{email:`invalid-${i}@example.test`})).status,400);
  const ip=await limitedPost('/api/auth/login',{email:'new-invalid@example.test'});
  assert.equal(ip.status,429);assert.equal(ip.headers.get('retry-after'),'60');
  now+=60001;
  assert.equal((await limitedPost('/api/auth/login',{email:'new-invalid@example.test'})).status,400);

  console.log(JSON.stringify({run,database:process.env.DB_NAME,result:'PASS',persistedSessions:true,logoutReplayRejected:true,otherSessionPreserved:true,logoutCsrf:true,allSessionsRevokedByPassword:true,legacyAndExpiredSessionsRejected:true,loginAccountLimit:true,loginIpLimit:true,registerLimit:true,rateRecoveryWithoutWaiting:true,limitsScope:'Por proceso, memoria acotada a 10000 claves; no distribuido'},null,2));
}finally{
  if(limitsServer)await new Promise(resolve=>limitsServer.close(resolve));
  if(server)await new Promise(resolve=>server.close(resolve));
  await db.end();
}

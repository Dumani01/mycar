import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import nodemailer from 'nodemailer';
import {createDatabase} from '../../backend/auth.mjs';
import {withDatabaseContext} from '../../backend/postgres.mjs';
import {createApp} from '../../backend/server.mjs';
import {createRecoveryMailer} from '../../backend/password-recovery.mjs';
import {consentFixture} from './consent-fixture.mjs';

const db=createDatabase();
const qaQuery=(...args)=>withDatabaseContext({roles:['administrador'],scope:'qa_fixture'},()=>db.execute(...args));assert.ok(db,'Configura backend/.env.');
const run=`recovery${Date.now()}`,messages=[];
const transport=nodemailer.createTransport({streamTransport:true,buffer:true,newline:'unix'});
const mailer=createRecoveryMailer({MYCAR_PUBLIC_ORIGIN:'http://127.0.0.1:5173',SMTP_HOST:'smtp.example.test',SMTP_PORT:'587',SMTP_USER:'qa',SMTP_PASSWORD:'qa-only',SMTP_FROM:'mycar@example.test'},()=>({sendMail:async mail=>{messages.push({to:mail.to,text:mail.text});return transport.sendMail(mail);}}));
const app=createApp({db,recoveryMailer:mailer});
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const base=`http://127.0.0.1:${server.address().port}`,password=randomBytes(24).toString('hex');
const owner={email:`${run}@example.test`,password,fullName:`QA ${run}`,...consentFixture};
let failureServer;
const post=async(path,body,{expected=200,cookie,host}={})=>{
  const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{}),...(host?{host}:{})},body:JSON.stringify(body)});
  const data=await response.json().catch(()=>null);assert.equal(response.status,expected,`${path}: ${data?.error||response.status}`);
  return {data,headers:response.headers,cookie:response.headers.get('set-cookie')?.split(';')[0]};
};
const request=async email=>{const result=await post('/api/auth/recovery/request',{email},{expected:202,host:'attacker.example'});await app.locals.drainRecovery();return result;};
const latestToken=email=>new URL(messages.filter(mail=>mail.to===email&&mail.text.includes('#recover=')).at(-1).text.match(/http[^\s]+/)[0]).hash.slice('#recover='.length);
try{
  const user=(await post('/api/auth/register',owner,{expected:201})).data.user;
  const other={...owner,email:`other-${run}@example.test`};await post('/api/auth/register',other,{expected:201});
  const first=await post('/api/auth/login',owner),second=await post('/api/auth/login',owner),otherSession=await post('/api/auth/login',other);
  const known=await request(` ${owner.email.toUpperCase()} `),unknown=await request(`missing-${run}@example.test`);
  assert.deepEqual(known.data,unknown.data);assert.equal(known.headers.get('cache-control'),'no-store');
  assert.equal(messages.length,1);assert.ok(messages[0].text.includes('http://127.0.0.1:5173/#recover='));assert.ok(!messages[0].text.includes('attacker.example'));
  const expired=latestToken(owner.email);
  const [tokens]=await qaQuery('SELECT token_hash,expires_at,created_at FROM password_reset_tokens WHERE user_id=?',[user.id]);
  assert.equal(tokens[0].token_hash,createHash('sha256').update(expired).digest('hex'));
  assert.ok(!JSON.stringify(tokens).includes(expired));assert.equal(tokens[0].expires_at-tokens[0].created_at,1200000);
  await qaQuery('UPDATE password_reset_tokens SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE user_id=?',[user.id]);
  await post('/api/auth/recovery/reset',{token:expired,newPassword:randomBytes(24).toString('hex')},{expected:400});
  await request(owner.email);const superseded=latestToken(owner.email);
  await request(owner.email);const token=latestToken(owner.email);assert.notEqual(token,superseded);
  const nextA=randomBytes(24).toString('hex'),nextB=randomBytes(24).toString('hex');
  await post('/api/auth/recovery/reset',{token:superseded,newPassword:nextA},{expected:400});
  await post('/api/auth/recovery/reset',{token:'invalid',newPassword:nextA},{expected:400});
  await post('/api/auth/recovery/reset',{token,newPassword:'short'},{expected:400});
  await post('/api/auth/recovery/reset',{token,newPassword:'🚗'.repeat(19)},{expected:400});
  await post('/api/auth/recovery/reset',{token,newPassword:password},{expected:400});
  const responses=await Promise.all([nextA,nextB].map(newPassword=>fetch(base+'/api/auth/recovery/reset',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,newPassword})})));
  assert.deepEqual(responses.map(response=>response.status).sort(),[204,400]);
  await app.locals.drainRecovery();
  const next=responses[0].status===204?nextA:nextB;
  for(const session of [first,second])assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie:session.cookie}})).status,401);
  assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie:otherSession.cookie}})).status,200);
  await post('/api/auth/login',owner,{expected:401});await post('/api/auth/login',{...owner,password:next});
  await post('/api/auth/recovery/reset',{token,newPassword:nextB},{expected:400});
  assert.equal(messages.filter(mail=>mail.text.includes('se ha restablecido')).length,1);
  // Un cambio autenticado también invalida enlaces que aún no se han usado.
  await request(other.email);const beforeChange=latestToken(other.email);
  await post('/api/auth/password',{currentPassword:password,newPassword:nextA},{cookie:otherSession.cookie,expected:204});
  await post('/api/auth/recovery/reset',{token:beforeChange,newPassword:nextB},{expected:400});
  // Fallo SMTP: misma respuesta pública; el token de la entrega fallida queda inutilizable.
  const failureApp=createApp({db,recoveryMailer:{origin:'http://127.0.0.1:5173',sendReset:async()=>{throw new Error('controlled failure');}}});
  failureServer=failureApp.listen(0,'127.0.0.1');await new Promise(resolve=>failureServer.once('listening',resolve));
  const failed=await fetch(`http://127.0.0.1:${failureServer.address().port}/api/auth/recovery/request`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:other.email})});
  assert.equal(failed.status,202);assert.deepEqual(await failed.json(),known.data);await failureApp.locals.drainRecovery();
  const [active]=await qaQuery('SELECT id FROM password_reset_tokens WHERE user_id=(SELECT id FROM users WHERE email=?) AND used_at IS NULL',[other.email]);assert.equal(active.length,0);
  console.log(JSON.stringify({result:'PASS',run,storage:'sha256 only',ttlMinutes:20,enumerationResponseEqual:true,fixedOrigin:true,expiredAndSupersededRejected:true,concurrentSingleUse:true,allOldSessionsRevoked:true,otherOwnerUnaffected:true,passwordChangeInvalidatesLinks:true,smtpFailureInvalidatesToken:true,externalDelivery:false}));
}finally{if(failureServer)await new Promise(resolve=>failureServer.close(resolve));await app.locals.drainRecovery();await new Promise(resolve=>server.close(resolve));await db.end();}

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createMicrosoftTokenProvider} from '../backend/microsoft-mail-token.mjs';
import {createRecoveryMailer} from '../backend/password-recovery.mjs';
const config={SMTP_USER:'taller@example.test',MICROSOFT_TENANT_ID:'common',MICROSOFT_CLIENT_ID:'12345678-1234-4123-8123-123456789abc',MICROSOFT_CLIENT_SECRET:'qa-secret',MICROSOFT_REFRESH_TOKEN:'qa-refresh'};
const token=(provider:any,renew=false,user=config.SMTP_USER)=>new Promise<any>((resolve,reject)=>provider(user,renew,(error:any,value:string,expires:number)=>error?reject(error):resolve({value,expires})));

test('Microsoft OAuth comparte renovación, usa endpoint fijo y rota tokens solo en memoria',async()=>{
  let now=100000,calls=0;const sent:any[]=[];
  const provider=createMicrosoftTokenProvider(config,{clock:()=>now,fetchImpl:async(url:string,options:any)=>{
    calls++;sent.push({url,body:new URLSearchParams(options.body)});return {ok:true,json:async()=>({access_token:`qa-access-${calls}`,expires_in:3600,refresh_token:`qa-refresh-${calls}`})};
  }});assert.ok(provider);
  assert.equal((await Promise.all([token(provider),token(provider)])).every(result=>result.value==='qa-access-1'),true);assert.equal(calls,1);
  assert.equal(sent[0].url,'https://login.microsoftonline.com/common/oauth2/v2.0/token');assert.equal(sent[0].body.get('scope'),'https://outlook.office.com/SMTP.Send offline_access');assert.equal(sent[0].body.get('grant_type'),'refresh_token');
  assert.equal((await token(provider)).value,'qa-access-1');assert.equal(calls,1);
  assert.equal((await token(provider,true)).value,'qa-access-2');assert.equal(sent[1].body.get('refresh_token'),'qa-refresh-1');
  now+=3600000;assert.equal((await token(provider)).value,'qa-access-3');
  await assert.rejects(token(provider,false,'other@example.test'),/no permitida/);assert.equal(calls,3);
  assert.equal(config.MICROSOFT_REFRESH_TOKEN,'qa-refresh');
});

test('Microsoft OAuth rechaza configuración y fallos sin filtrar respuestas ni usar contraseña',async()=>{
  assert.equal(createMicrosoftTokenProvider({...config,MICROSOFT_TENANT_ID:'evil.example/path'}),null);
  assert.equal(createMicrosoftTokenProvider({...config,MICROSOFT_CLIENT_ID:'incorrect'}),null);
  assert.equal(createMicrosoftTokenProvider({...config,MICROSOFT_REFRESH_TOKEN:''}),null);
  const provider=createMicrosoftTokenProvider(config,{fetchImpl:async()=>{throw new Error('private token must never escape');}});
  await assert.rejects(token(provider),(error:any)=>!error.message.includes('private token')&&error.message.includes('No se pudo autorizar'));
  let options:any;const env={...config,MYCAR_PUBLIC_ORIGIN:'https://mycar.example',SMTP_AUTH_MODE:'microsoft-oauth2',SMTP_HOST:'smtp.office365.com',SMTP_PORT:'587',SMTP_FROM:config.SMTP_USER,SMTP_PASSWORD:'must-not-be-used'};
  assert.ok(createRecoveryMailer(env,(value:any)=>{options=value;return {sendMail:async()=>{}};}));
  assert.equal(options.auth.type,'OAuth2');assert.equal(typeof options.auth.provisionCallback,'function');assert.equal(options.auth.pass,undefined);assert.equal(options.requireTLS,true);
  assert.equal(createRecoveryMailer({...env,SMTP_FROM:'other@example.test'}),null);
  assert.equal(createRecoveryMailer({...env,MICROSOFT_REFRESH_TOKEN:''}),null);
  assert.equal(createRecoveryMailer({...env,SMTP_HOST:'evil.example'}),null);
});

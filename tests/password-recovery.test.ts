import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import {createRecoveryMailer,installRecoveryRoutes,recoveryOrigin} from '../backend/password-recovery.mjs';

test('recuperación exige origen fijo y SMTP autenticado con TLS',async()=>{
  assert.equal(recoveryOrigin('https://mycar.example/path'),null);
  assert.equal(recoveryOrigin('https://user:pass@mycar.example'),null);
  assert.equal(recoveryOrigin('https://mycar.example/?redirect=x'),null);
  assert.equal(recoveryOrigin('http://mycar.example'),null);
  assert.equal(recoveryOrigin('http://localhost:5173',true),null);
  assert.equal(recoveryOrigin('http://127.0.0.1:5173'),'http://127.0.0.1:5173');
  assert.equal(recoveryOrigin('https://mycar.example'),'https://mycar.example');
  const env={MYCAR_PUBLIC_ORIGIN:'https://mycar.example',SMTP_HOST:'smtp.example',SMTP_USER:'user',SMTP_PASSWORD:'secret',SMTP_FROM:'mycar@example.test'};
  let options:any;const sent:any[]=[];
  const factory=(value:any)=>{options=value;return {sendMail:async(message:any)=>{sent.push(message);}};};
  assert.equal(createRecoveryMailer({...env,SMTP_PASSWORD:''},factory),null);
  assert.equal(createRecoveryMailer({...env,SMTP_FROM:'unsafe\r\nBcc: x@y.test'},factory),null);
  assert.equal(createRecoveryMailer({...env,SMTP_PORT:'25'},factory),null);
  const mailer=createRecoveryMailer(env,factory);assert.ok(mailer);
  assert.equal(options.requireTLS,true);assert.equal(options.secure,false);
  assert.equal(options.disableFileAccess,true);assert.equal(options.disableUrlAccess,true);
  assert.equal(options.debug,false);assert.equal(options.logger,false);
  await mailer.sendReset('owner@example.test','https://mycar.example/#recover=token');
  await mailer.sendConfirmation('owner@example.test');
  assert.equal(sent.length,2);assert.match(sent[0].text,/20 minutos/);
  assert.ok(!sent[1].text.includes('recover='));assert.ok(!('html'in sent[0]));
});

test('recuperación no configurada falla explícitamente y las respuestas no se almacenan',async()=>{
  const app=express();app.use(express.json());installRecoveryRoutes(app,{db:null,mailer:null});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try{
    const base=`http://127.0.0.1:${(server.address()as any).port}`;
    const status=await fetch(base+'/api/auth/recovery/status');assert.deepEqual(await status.json(),{configured:false});assert.equal(status.headers.get('cache-control'),'no-store');
    const response=await fetch(base+'/api/auth/recovery/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'owner@example.test'})});
    assert.equal(response.status,503);assert.match((await response.json()).error,/no está configurada/);
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});

test('cuotas de recuperación normalizan correo y se recuperan sin bloquear login',async()=>{
  let now=Date.now();
  const app=express();app.use(express.json());
  const recovery=installRecoveryRoutes(app,{clock:()=>now,db:{getConnection:async()=>({beginTransaction:async()=>{},rollback:async()=>{},release:()=>{},execute:async()=>[[]]})},mailer:{origin:'https://mycar.example',sendReset:async()=>{}}});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try{
    const base=`http://127.0.0.1:${(server.address()as any).port}`;
    const post=(email:string)=>fetch(base+'/api/auth/recovery/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})});
    for(let i=0;i<3;i++)assert.equal((await post(i%2?' OWNER@EXAMPLE.TEST ':'owner@example.test')).status,202);
    const limited=await post('owner@example.test');assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'3600');
    now+=3600001;assert.equal((await post('owner@example.test')).status,202);
    for(let i=0;i<19;i++)assert.equal((await post(`unknown-${i}@example.test`)).status,202);
    assert.equal((await post('last@example.test')).status,429);
    now+=900001;assert.equal((await post('last@example.test')).status,202);
    await recovery.drain();
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import {createApp} from '../backend/server.mjs';
import {installAuthRoutes} from '../backend/auth.mjs';

const secret='mycar-test-secret-with-at-least-32-chars';
const currentConsent={acceptTerms:true,acceptPrivacy:true,termsVersion:'2026-12-10-v1',privacyVersion:'2026-12-10-v2'};

function fakeDatabase(){
  const users=new Map();
  const roles=new Map();
  const vehicles=[];
  const sessions=new Map();
  const connection={
    beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
    execute:async(sql,params)=>{
      if(sql.startsWith('SELECT password_hash,is_active'))return [[users.get(params[0])].filter(Boolean),[]];
      if(sql.startsWith('UPDATE users SET password_hash')){users.get(params[1]).password_hash=params[0];return [[],[]];}
      if(sql.startsWith('UPDATE password_reset_tokens'))return [[],[]];
      if(sql.startsWith('INSERT INTO auth_sessions')){sessions.set(params[0],{id:params[0],userId:params[1],expiresAt:new Date(params[2].replace(' ','T')+'Z').getTime(),revokedAt:null});return [[],[]];}
      if(sql.startsWith('UPDATE auth_sessions')){for(const session of sessions.values())if(session.userId===params[0])session.revokedAt??=Date.now();return [[],[]];}
      if(sql.startsWith('INSERT INTO users')){
        if([...users.values()].some(user=>user.email===params[1]))throw Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'});
        users.set(params[0],{id:params[0],email:params[1],password_hash:params[2],full_name:params[3],is_active:1});return [[],[]];
      }
      if(sql.startsWith('INSERT INTO user_roles')){roles.set(params[0],[params[1]]);return [[],[]];}
      if(sql.startsWith('INSERT INTO consents'))return [[],[]];
      throw new Error(`Unexpected transaction SQL: ${sql}`);
    },
  };
  return {
    getConnection:async()=>connection,
    execute:async(sql,params)=>{
      if(sql.startsWith('SELECT id,kind FROM policy_versions'))return [[{id:'terms-current',kind:'terms'},{id:'privacy-current',kind:'privacy'}],[]];
      if(sql.includes('GROUP_CONCAT')){const row=[...users.values()].find(user=>user.email===params[0]);return [row?[{...row,role_codes:roles.get(row.id)?.join(',')}]:[],[]];}
      if(sql.startsWith('SELECT id,email'))return [[users.get(params[0])].filter(Boolean),[]];
      if(sql.startsWith('SELECT role_code'))return [(roles.get(params[0])||[]).map(role_code=>({role_code})),[]];
      if(sql.startsWith('SELECT id FROM auth_sessions')){const session=sessions.get(params[0]);return [session&&session.userId===params[1]&&session.revokedAt===null&&session.expiresAt>Date.now()?[{id:session.id}]:[],[]];}
      if(sql.startsWith('UPDATE auth_sessions')){const session=sessions.get(params[0]);if(session?.userId===params[1])session.revokedAt??=Date.now();return [[],[]];}
      if(sql.startsWith('INSERT INTO vehicles')){
        if(vehicles.some(vehicle=>vehicle.ownerId===params[1]&&vehicle.plate===params[5]))throw Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'});
        vehicles.push({id:params[0],ownerId:params[1],make:params[2],model:params[3],modelYear:params[4],plate:params[5],vin:params[6],market:params[7],trimName:params[8]});return [[],[]];
      }
      if(sql.startsWith('SELECT id,make,model'))return [vehicles.filter(vehicle=>vehicle.ownerId===params[0]).map(({ownerId,...vehicle})=>vehicle),[]];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    deactivate(id){users.get(id).is_active=0;},
    grantRole(id,role){roles.set(id,[role]);},
    expireSession(id){sessions.get(id).expiresAt=Date.now()-1;},
    sessions,
  };
}

test('solo un administrador crea mecánicos y la respuesta no revela la contraseña',async()=>{
  const db=fakeDatabase();
  const server=createApp({db,jwtSecret:'mycar-test-secret-with-at-least-32-chars'}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body,token)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
  try{
    const created=await post('/api/auth/register',{email:'admin@example.test',password:'long-password-123',fullName:'Admin',...currentConsent});
    const user=(await created.json()).user;
    const login=await post('/api/auth/login',{email:'admin@example.test',password:'long-password-123'});
    const token=(await login.json()).token;
    const mechanic={email:'mechanic@example.test',password:'another-long-password',fullName:'Mecánico Uno'};
    assert.equal((await post('/api/staff/mechanics',mechanic,token)).status,403);
    db.grantRole(user.id,'administrador');
    assert.equal((await post('/api/staff/mechanics',{...mechanic,password:'short'},token)).status,400);
    const response=await post('/api/staff/mechanics',mechanic,token);
    assert.equal(response.status,201);
    const body=await response.json();
    assert.deepEqual(body.mechanic.roles,['mecanico']);
    assert.equal(JSON.stringify(body).includes(mechanic.password),false);
    assert.equal((await post('/api/staff/mechanics',mechanic,token)).status,409);
    const staffLogin=await post('/api/auth/login',{email:mechanic.email,password:mechanic.password});
    assert.equal(staffLogin.status,200);
    assert.deepEqual((await staffLogin.json()).user.roles,['mecanico']);
  }finally{server.close();}
});

test('registro, sesión y rechazo de token alterado o usuario desactivado',async()=>{
  const db=fakeDatabase();
  const server=createApp({db,jwtSecret:'mycar-test-secret-with-at-least-32-chars'}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  try{
    let response=await post('/api/auth/register',{email:'dumani@example.test',password:'long-password-123',fullName:'Dumani',...currentConsent});
    assert.equal(response.status,201);
    const {user}=await response.json();
    assert.deepEqual(user.roles,['propietario']);
    assert.equal((await post('/api/auth/register',{email:'dumani@example.test',password:'long-password-123',fullName:'Dumani',...currentConsent})).status,409);
    assert.equal((await post('/api/auth/login',{email:'dumani@example.test',password:'wrong-password'})).status,401);
    response=await post('/api/auth/login',{email:'dumani@example.test',password:'long-password-123'});
    assert.equal(response.status,200);
    const {token}=await response.json();
    assert.equal((await fetch(base+'/api/auth/me')).status,401);
    assert.equal((await fetch(base+'/api/auth/me',{headers:{authorization:`Bearer ${token}alterado`}})).status,401);
    response=await fetch(base+'/api/auth/me',{headers:{authorization:`Bearer ${token}`}});
    assert.equal(response.status,200);
    assert.equal((await response.json()).user.id,user.id);
    db.deactivate(user.id);
    assert.equal((await fetch(base+'/api/auth/me',{headers:{authorization:`Bearer ${token}`}})).status,401);
  }finally{server.close();}
});

test('cada propietario consulta sus vehículos y la API rechaza identidades y datos ajenos',async()=>{
  const db=fakeDatabase();
  const server=createApp({db,jwtSecret:'mycar-test-secret-with-at-least-32-chars'}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body,token)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
  try{
    const tokens=[];
    for(const name of ['ana','bea']){
      assert.equal((await post('/api/auth/register',{email:`${name}@example.test`,password:'long-password-123',fullName:name,...currentConsent})).status,201);
      const response=await post('/api/auth/login',{email:`${name}@example.test`,password:'long-password-123'});
      tokens.push((await response.json()).token);
    }
    const vehicle={make:'Toyota',model:'Corolla',modelYear:2022,plate:'ABC-123',market:'Costa Rica',trimName:'Versión declarada',ownerId:'someone-else'};
    assert.equal((await post('/api/vehicles',vehicle)).status,401);
    assert.equal((await post('/api/vehicles',{...vehicle,modelYear:'2022'},tokens[0])).status,400);
    let response=await post('/api/vehicles',vehicle,tokens[0]);
    assert.equal(response.status,201);
    const saved=(await response.json()).vehicle;
    assert.equal(saved.plate,'ABC-123');
    assert.equal(saved.market,'Costa Rica');
    assert.equal(saved.trimName,'Versión declarada');
    assert.equal((await post('/api/vehicles',vehicle,tokens[0])).status,409);
    response=await fetch(base+'/api/vehicles',{headers:{authorization:`Bearer ${tokens[1]}`}});
    assert.deepEqual((await response.json()).vehicles,[]);
    response=await fetch(base+'/api/vehicles',{headers:{authorization:`Bearer ${tokens[0]}`}});
    const ownVehicles=(await response.json()).vehicles;
    assert.equal(ownVehicles.length,1);
    assert.equal(ownVehicles[0].market,'Costa Rica');
  }finally{server.close();}
});

test('sesión por cookie HttpOnly, protección de escritura y cierre de sesión',async()=>{
  const db=fakeDatabase();
  const server=createApp({db,jwtSecret:'mycar-test-secret-with-at-least-32-chars'}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  try{
    await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'cookie@example.test',password:'long-password-123',fullName:'Cookie',...currentConsent})});
    const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'cookie@example.test',password:'long-password-123'})});
    assert.equal(login.status,200);
    const setCookie=login.headers.get('set-cookie')||'';
    assert.match(setCookie,/mycar_session=/);
    assert.match(setCookie,/HttpOnly/);
    assert.match(setCookie,/SameSite=Strict/);
    const cookie=setCookie.split(';')[0];
    assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie}})).status,200);
    const payload={make:'Toyota',model:'Corolla',modelYear:2022,plate:'ABC-123'};
    const write=(headers)=>fetch(base+'/api/vehicles',{method:'POST',headers:{cookie,'content-type':'application/json',...headers},body:JSON.stringify(payload)});
    assert.equal((await write({})).status,403);
    assert.equal((await write({'x-mycar-request':'same-origin'})).status,201);
    assert.equal((await fetch(base+'/api/auth/logout',{method:'POST',headers:{cookie}})).status,403);
    assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie}})).status,200);
    const logout=await fetch(base+'/api/auth/logout',{method:'POST',headers:{cookie,'x-mycar-request':'same-origin'}});
    assert.equal(logout.status,204);
    assert.match(logout.headers.get('set-cookie')||'',/Max-Age=0/);
    assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie}})).status,401);
    assert.equal((await fetch(base+'/api/auth/logout',{method:'POST',headers:{cookie,'x-mycar-request':'same-origin'}})).status,204);
  }finally{server.close();}
});

test('logout revoca una sesión; cambiar contraseña revoca todas y exige nuevas credenciales',async()=>{
  const db=fakeDatabase();
  const server=createApp({db,jwtSecret:secret}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body,cookie)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
  const get=cookie=>fetch(base+'/api/auth/me',{headers:{cookie}});
  const account={email:'sessions@example.test',password:'long-password-123',fullName:'Sesiones',...currentConsent};
  const login=async()=>{const response=await post('/api/auth/login',account);assert.equal(response.status,200);return {cookie:response.headers.get('set-cookie').split(';')[0],token:(await response.json()).token};};
  try{
    assert.equal((await post('/api/auth/register',account)).status,201);
    const first=await login(),second=await login();
    assert.notEqual(jwt.decode(first.token).jti,jwt.decode(second.token).jti);
    assert.equal((await post('/api/auth/logout',undefined,first.cookie)).status,204);
    assert.equal((await get(first.cookie)).status,401);
    assert.equal((await get(second.cookie)).status,200);
    const third=await login();
    const changed=await post('/api/auth/password',{currentPassword:account.password,newPassword:'updated-password-123'},second.cookie);
    assert.equal(changed.status,204);
    assert.match(changed.headers.get('set-cookie'),/Max-Age=0/);
    for(const session of [first,second,third]){
      assert.equal((await get(session.cookie)).status,401);
      assert.equal((await fetch(base+'/api/auth/me',{headers:{authorization:`Bearer ${session.token}`}})).status,401);
    }
    assert.equal([...db.sessions.values()].every(session=>session.revokedAt!==null),true);
    assert.equal((await post('/api/auth/login',account)).status,401);
    assert.equal((await post('/api/auth/login',{...account,password:'updated-password-123'})).status,200);
  }finally{server.close();}
});

test('tokens sin jti, sesión desconocida o sesión vencida en servidor se rechazan',async()=>{
  const db=fakeDatabase();
  const server=createApp({db,jwtSecret:secret}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const get=token=>fetch(base+'/api/auth/me',{headers:{authorization:`Bearer ${token}`}});
  const account={email:'legacy@example.test',password:'long-password-123',fullName:'Legacy',...currentConsent};
  try{
    await post('/api/auth/register',account);
    const response=await post('/api/auth/login',account);
    const {token}=await response.json();
    const {sub,credential,jti}=jwt.decode(token);
    const options={issuer:'mycar',audience:'mycar-web',expiresIn:'8h'};
    assert.equal((await get(jwt.sign({sub,credential},secret,options))).status,401);
    assert.equal((await get(jwt.sign({sub,credential,jti:'not-a-uuid'},secret,options))).status,401);
    assert.equal((await get(jwt.sign({sub,credential,jti:'12345678-1234-4123-8123-123456789abc'},secret,options))).status,401);
    assert.equal((await get(token)).status,200);
    db.expireSession(jti);
    assert.equal((await get(token)).status,401);
  }finally{server.close();}
});

async function rateFixture(run){
  let now=Date.now();
  const app=express();app.use(express.json());
  installAuthRoutes(app,{db:fakeDatabase(),secret,rateClock:()=>now});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  try{await run(post,ms=>{now+=ms;});}finally{server.close();}
}

test('login limita IP y correo normalizado sin revelar existencia y permite recuperar cuota',async()=>{
  await rateFixture(async(post,advance)=>{
    const account={email:'known@example.test',password:'long-password-123',fullName:'Known',...currentConsent};
    assert.equal((await post('/api/auth/register',account)).status,201);
    for(let i=0;i<10;i++){
      assert.equal((await post('/api/auth/login',{email:i%2?' KNOWN@EXAMPLE.TEST ':account.email,password:'incorrect-password'})).status,401);
      assert.equal((await post('/api/auth/login',{email:'missing@example.test',password:'incorrect-password'})).status,401);
    }
    const known=await post('/api/auth/login',account),missing=await post('/api/auth/login',{email:'missing@example.test',password:'incorrect-password'});
    assert.equal(known.status,429);assert.equal(missing.status,429);
    assert.deepEqual(await known.json(),await missing.json());
    assert.equal(known.headers.get('retry-after'),'900');
    advance(900001);
    assert.equal((await post('/api/auth/login',account)).status,200);
  });
});

test('login limita 60 solicitudes por IP por minuto aun con correos diferentes',async()=>{
  await rateFixture(async(post,advance)=>{
    for(let i=0;i<60;i++)assert.equal((await post('/api/auth/login',{email:`invalid-${i}@example.test`})).status,400);
    const blocked=await post('/api/auth/login',{email:'another@example.test'});
    assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'60');
    advance(60001);
    assert.equal((await post('/api/auth/login',{email:'another@example.test'})).status,400);
  });
});

test('registro limita 10 solicitudes por IP por hora y recupera la cuota',async()=>{
  await rateFixture(async(post,advance)=>{
    for(let i=0;i<10;i++)assert.equal((await post('/api/auth/register',{})).status,400);
    const blocked=await post('/api/auth/register',{});
    assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'3600');
    advance(3600001);
    assert.equal((await post('/api/auth/register',{})).status,400);
  });
});

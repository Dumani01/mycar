import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createApp} from '../backend/server.mjs';

function fakeDatabase(){
  const users=new Map();
  const roles=new Map();
  const vehicles=[];
  const connection={
    beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
    execute:async(sql,params)=>{
      if(sql.startsWith('SELECT password_hash,is_active'))return [[users.get(params[0])].filter(Boolean),[]];
      if(sql.startsWith('UPDATE users SET password_hash')){users.get(params[1]).password_hash=params[0];return [[],[]];}
      if(sql.startsWith('UPDATE password_reset_tokens'))return [[],[]];
      if(sql.startsWith('INSERT INTO users')){
        if([...users.values()].some(user=>user.email===params[1]))throw Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'});
        users.set(params[0],{id:params[0],email:params[1],password_hash:params[2],full_name:params[3],is_active:1});return [[],[]];
      }
      if(sql.startsWith('INSERT INTO user_roles')){roles.set(params[0],[params[1]]);return [[],[]];}
      throw new Error(`Unexpected transaction SQL: ${sql}`);
    },
  };
  return {
    getConnection:async()=>connection,
    execute:async(sql,params)=>{
      if(sql.includes('GROUP_CONCAT')){const row=[...users.values()].find(user=>user.email===params[0]);return [row?[{...row,role_codes:roles.get(row.id)?.join(',')}]:[],[]];}
      if(sql.startsWith('SELECT id,email'))return [[users.get(params[0])].filter(Boolean),[]];
      if(sql.startsWith('SELECT role_code'))return [(roles.get(params[0])||[]).map(role_code=>({role_code})),[]];
      if(sql.startsWith('INSERT INTO vehicles')){
        if(vehicles.some(vehicle=>vehicle.ownerId===params[1]&&vehicle.plate===params[5]))throw Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'});
        vehicles.push({id:params[0],ownerId:params[1],make:params[2],model:params[3],modelYear:params[4],plate:params[5],vin:params[6],market:params[7],trimName:params[8]});return [[],[]];
      }
      if(sql.startsWith('SELECT id,make,model'))return [vehicles.filter(vehicle=>vehicle.ownerId===params[0]).map(({ownerId,...vehicle})=>vehicle),[]];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    deactivate(id){users.get(id).is_active=0;},
    grantRole(id,role){roles.set(id,[role]);},
  };
}

test('solo un administrador crea mecánicos y la respuesta no revela la contraseña',async()=>{
  const db=fakeDatabase();
  const server=createApp({db,jwtSecret:'mycar-test-secret-with-at-least-32-chars'}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body,token)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
  try{
    const created=await post('/api/auth/register',{email:'admin@example.test',password:'long-password-123',fullName:'Admin'});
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
    let response=await post('/api/auth/register',{email:'dumani@example.test',password:'long-password-123',fullName:'Dumani'});
    assert.equal(response.status,201);
    const {user}=await response.json();
    assert.deepEqual(user.roles,['propietario']);
    assert.equal((await post('/api/auth/register',{email:'dumani@example.test',password:'long-password-123',fullName:'Dumani'})).status,409);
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
      assert.equal((await post('/api/auth/register',{email:`${name}@example.test`,password:'long-password-123',fullName:name})).status,201);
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
    await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'cookie@example.test',password:'long-password-123',fullName:'Cookie'})});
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
    const logout=await fetch(base+'/api/auth/logout',{method:'POST',headers:{cookie}});
    assert.equal(logout.status,204);
    assert.match(logout.headers.get('set-cookie')||'',/Max-Age=0/);
  }finally{server.close();}
});

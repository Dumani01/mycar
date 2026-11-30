import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createApp} from '../backend/server.mjs';

function fakeDatabase(){
  const users=new Map();
  const roles=new Map();
  const connection={
    beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
    execute:async(sql,params)=>{
      if(sql.startsWith('INSERT INTO users')){
        if([...users.values()].some(user=>user.email===params[1]))throw Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'});
        users.set(params[0],{id:params[0],email:params[1],password_hash:params[2],full_name:params[3],is_active:1});return [[],[]];
      }
      if(sql.startsWith('INSERT INTO user_roles')){roles.set(params[0],['propietario']);return [[],[]];}
      throw new Error(`Unexpected transaction SQL: ${sql}`);
    },
  };
  return {
    getConnection:async()=>connection,
    execute:async(sql,params)=>{
      if(sql.includes('GROUP_CONCAT')){const row=[...users.values()].find(user=>user.email===params[0]);return [row?[{...row,role_codes:roles.get(row.id)?.join(',')}]:[],[]];}
      if(sql.startsWith('SELECT id,email'))return [[users.get(params[0])].filter(Boolean),[]];
      if(sql.startsWith('SELECT role_code'))return [(roles.get(params[0])||[]).map(role_code=>({role_code})),[]];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    deactivate(id){users.get(id).is_active=0;},
  };
}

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

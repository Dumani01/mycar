import assert from 'node:assert/strict';
import {test} from 'node:test';
import bcrypt from 'bcrypt';
import {bootstrapAdmin} from '../backend/bootstrap-admin.mjs';

test('alta inicial del administrador es única, transaccional y guarda un hash',async()=>{
  const rows=[];const roles=[];let commits=0,rollbacks=0;
  const connection={
    beginTransaction:async()=>{},commit:async()=>{commits++;},rollback:async()=>{rollbacks++;},release:()=>{},
    execute:async(sql,params)=>{
      if(sql.startsWith('SELECT id FROM users'))return [rows.filter(row=>row.email===params[0]),[]];
      if(sql.startsWith('INSERT INTO users')){rows.push({id:params[0],email:params[1],hash:params[2],name:params[3]});return [[],[]];}
      if(sql.startsWith('INSERT INTO user_roles')){roles.push(params);return [[],[]];}
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
  const db={getConnection:async()=>connection};
  const input={db,email:' Admin@Example.test ',password:'a-strong-password-123',fullName:'Administración MyCar'};
  const result=await bootstrapAdmin(input);
  assert.equal(result.email,'admin@example.test');
  assert.equal(await bcrypt.compare(input.password,rows[0].hash),true);
  assert.deepEqual(roles,[[result.id,'administrador']]);
  assert.equal(commits,1);
  await assert.rejects(bootstrapAdmin(input),/Ya existe/);
  assert.equal(rollbacks,1);
  assert.equal(rows.length,1);
  await assert.rejects(bootstrapAdmin({...input,email:'other@example.test',password:'short'}),/contraseña/);
});

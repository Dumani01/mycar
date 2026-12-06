import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {test} from 'node:test';
import jwt from 'jsonwebtoken';
import {createApp} from '../backend/server.mjs';

const secret='mycar-test-secret-with-at-least-32-chars';
const ids={admin:'00000000-0000-4000-8000-000000000001',mechanic:'00000000-0000-4000-8000-000000000002',owner:'00000000-0000-4000-8000-000000000003'};
const estimateId='10000000-0000-4000-8000-000000000001';

function fakeDatabase(){
  const order={id:null,mechanicId:ids.mechanic,status:null,notes:null,checks:[]};
  let records=0;
  const execute=async(sql,params=[])=>{
    if(sql.startsWith('SELECT id FROM auth_sessions'))return [[{id:params[0]}],[]];
    if(sql.startsWith('SELECT id,email,full_name'))return [[{id:params[0],email:'user@example.test',full_name:'Test',is_active:1,password_hash:'fixture-hash'}],[]];
    if(sql.startsWith('SELECT role_code'))return [[{role_code:Object.keys(ids).find(key=>ids[key]===params[0])==='admin'?'administrador':Object.keys(ids).find(key=>ids[key]===params[0])==='mechanic'?'mecanico':'propietario'}],[]];
    if(sql.startsWith('SELECT id,request_id AS requestId,status FROM estimates'))return [[{id:estimateId,requestId:'request-1',status:'approved'}],[]];
    if(sql.startsWith('SELECT id FROM work_orders'))return [order.id?[{id:order.id}]:[],[]];
    if(sql.startsWith('SELECT u.id FROM users'))return [params[0]===ids.mechanic?[{id:ids.mechanic}]:[],[]];
    if(sql.startsWith('INSERT INTO work_orders')){order.id=params[0];order.status='assigned';return [[],[]];}
    if(sql.startsWith('INSERT INTO work_order_checks')){order.checks.push({positionNo:params[2],label:params[3],completedBy:null});return [[],[]];}
    if(sql.startsWith('SELECT id,mechanic_id AS mechanicId,status,notes'))return [order.id===params[0]?[{...order}]:[],[]];
    if(sql.startsWith('SELECT id,mechanic_id AS mechanicId,status'))return [order.id===params[0]?[{...order}]:[],[]];
    if(sql.startsWith('SELECT id,status,notes FROM work_orders'))return [order.id===params[0]?[{...order}]:[],[]];
    if(sql.includes("SET status='in_progress'")){order.status='in_progress';return [[],[]];}
    if(sql.startsWith('SELECT position_no AS positionNo'))return [order.checks.map(item=>({positionNo:item.positionNo})),[]];
    if(sql.startsWith('UPDATE work_orders SET notes=')){order.notes=params[0];return [[],[]];}
    if(sql.startsWith('UPDATE work_order_checks SET completed_by=')){const complete=sql.includes('completed_by=?');const item=order.checks.find(check=>check.positionNo===params.at(-1));item.completedBy=complete?ids.mechanic:null;return [[],[]];}
    if(sql.startsWith('SELECT completed_by AS completedBy'))return [order.checks.map(item=>({completedBy:item.completedBy})),[]];
    if(sql.includes("SET status='ready'")){order.status='ready';return [[],[]];}
    if(sql.includes("SET status='closed'")){order.status='closed';return [[],[]];}
    if(sql.startsWith('INSERT INTO maintenance_records')){records++;return [[],[]];}
    if(sql.startsWith('SELECT w.id,w.approved_estimate_id'))return [[{id:order.id,mechanicId:ids.mechanic,status:order.status,notes:order.notes}],[]];
    if(sql.startsWith('SELECT position_no AS positionNo,label'))return [order.checks,[]];
    if(sql.startsWith('SELECT u.id,u.full_name'))return [[{id:ids.mechanic,fullName:'Mecánico'}],[]];
    throw new Error(`Unexpected SQL: ${sql}`);
  };
  const db={execute,getConnection:async()=>({execute,beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{}})};
  return {db,order,get records(){return records;}};
}

test('asignación, ejecución y cierre respetan rol, checklist e idempotencia',async()=>{
  const fake=fakeDatabase();
  const server=createApp({db:fake.db,jwtSecret:secret}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=(path,role,body,method='POST')=>fetch(base+path,{method,headers:{authorization:`Bearer ${jwt.sign({sub:ids[role],jti:ids[role],credential:createHmac('sha256',secret).update('fixture-hash').digest('hex')},secret,{issuer:'mycar',audience:'mycar-web'})}`,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  try{
    assert.equal((await call(`/api/estimates/${estimateId}/work-order`,'owner',{mechanicId:ids.mechanic})).status,403);
    assert.equal((await call(`/api/estimates/${estimateId}/work-order`,'admin',{mechanicId:ids.owner})).status,422);
    const assigned=await call(`/api/estimates/${estimateId}/work-order`,'admin',{mechanicId:ids.mechanic});
    assert.equal(assigned.status,201);
    const id=(await assigned.json()).order.id;
    assert.equal((await call(`/api/estimates/${estimateId}/work-order`,'admin',{mechanicId:ids.mechanic})).status,409);
    assert.equal((await call(`/api/work-orders/${id}/close`,'admin')).status,409);
    assert.equal((await call(`/api/work-orders/${id}/start`,'owner')).status,403);
    assert.equal((await call(`/api/work-orders/${id}/start`,'mechanic')).status,200);
    assert.equal((await call(`/api/work-orders/${id}/ready`,'mechanic')).status,409);
    assert.equal((await call(`/api/work-orders/${id}/progress`,'mechanic',{notes:'Revisión realizada',completedPositions:[1,2,3]},'PUT')).status,200);
    assert.equal((await call(`/api/work-orders/${id}/ready`,'mechanic')).status,200);
    assert.equal((await call(`/api/work-orders/${id}/close`,'admin')).status,200);
    const repeated=await call(`/api/work-orders/${id}/close`,'admin');
    assert.equal(repeated.status,200);
    assert.equal((await repeated.json()).order.alreadyClosed,true);
    assert.equal(fake.records,1);
  }finally{server.close();}
});

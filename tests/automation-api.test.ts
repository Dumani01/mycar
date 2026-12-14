import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {installAutomationRoutes,installPreventivePlanRoutes} from '../backend/automation.mjs';

test('automation requires a secret and does not duplicate preventive, request or closure notices',async()=>{
  const notices=new Set<string>(),executions=new Set<string>();
  const db={execute:async(sql:string,args:string[]=[])=>{
    if(sql.includes('FROM preventive_plans p JOIN vehicles'))return [[{eventId:'plan-1',recipientId:'owner-1',subject:'Cambio de aceite'}],[]];
    if(sql.includes('FROM service_requests r JOIN user_roles'))return [[{eventId:'request-1',recipientId:'admin-1',subject:'Cambio de aceite'}],[]];
    if(sql.includes('FROM work_orders w JOIN estimates'))return [[{eventId:'order-1',recipientId:'owner-1',subject:'Cambio de aceite'}],[]];
    if(sql.startsWith('INSERT INTO notifications')){
      if(notices.has(args[2]))throw Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'});
      notices.add(args[2]);return [{affectedRows:1},[]];
    }
    if(sql.startsWith('INSERT INTO workflow_executions')){
      if(executions.has(args[2]))throw Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'});
      executions.add(args[2]);return [{affectedRows:1},[]];
    }
    throw new Error('Unexpected SQL');
  }};
  const app=express();app.use(express.json());installAutomationRoutes(app,{db,secret:'test-automation-secret-with-32-characters',startedAt:'2026-12-14T00:00:00Z'});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try{
    const address=server.address();if(!address||typeof address==='string')throw new Error('No port');
    const url=`http://127.0.0.1:${address.port}/api/automation/run`;
    const post=(job:string,key='test-automation-secret-with-32-characters')=>fetch(url,{method:'POST',headers:{'content-type':'application/json','x-mycar-automation-key':key},body:JSON.stringify({job})});
    assert.equal((await post('WF-02','invalid')).status,401);
    assert.equal((await post('WF-99')).status,400);
    assert.deepEqual(await (await post('WF-01')).json(),{job:'WF-01',scanned:1,created:1,duplicates:0});
    assert.deepEqual(await (await post('WF-01')).json(),{job:'WF-01',scanned:1,created:0,duplicates:1});
    assert.deepEqual(await (await post('WF-02')).json(),{job:'WF-02',scanned:1,created:1,duplicates:0});
    assert.deepEqual(await (await post('WF-02')).json(),{job:'WF-02',scanned:1,created:0,duplicates:1});
    assert.deepEqual(await (await post('WF-03')).json(),{job:'WF-03',scanned:1,created:1,duplicates:0});
    assert.equal(notices.size,3);assert.equal(executions.size,3);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});

test('only an administrator can validate a source-backed preventive plan for a known variant',async()=>{
  const inserts:string[][]=[];
  let variant={modelYear:2022,market:'Costa Rica',trimName:'1.8'};
  const db={execute:async(sql:string,args:string[]=[])=>{
    if(sql.startsWith('SELECT id,model_year'))return [[{id:'aaf1284c-1234-4123-8123-123456789abc',...variant}],[]];
    if(sql.startsWith('INSERT INTO preventive_plans')){inserts.push(args);return [{affectedRows:1},[]];}
    throw new Error('Unexpected SQL');
  }};
  const app=express();app.use(express.json());
  installPreventivePlanRoutes(app,{db,authenticate:(req,res,next)=>{req.user={id:'admin-1',roles:req.get('x-role')==='admin'?['administrador']:['propietario']};next();}});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try{
    const address=server.address();if(!address||typeof address==='string')throw new Error('No port');
    const url=`http://127.0.0.1:${address.port}/api/preventive-plans`;
    const body={vehicleId:'aaf1284c-1234-4123-8123-123456789abc',serviceLabel:'Revisar frenos',dueKm:50000,sourceUrl:'https://example.org/manual'};
    const post=(value:object,role='admin')=>fetch(url,{method:'POST',headers:{'content-type':'application/json','x-role':role},body:JSON.stringify(value)});
    assert.equal((await post(body,'owner')).status,403);
    assert.equal((await post({...body,sourceUrl:'javascript:alert(1)'})).status,400);
    variant={...variant,market:''};assert.equal((await post(body)).status,409);
    variant={...variant,market:'Costa Rica'};
    assert.equal((await post(body)).status,201);
    assert.equal(inserts.length,1);
    assert.equal(inserts[0][3],2022);assert.equal(inserts[0][4],'Costa Rica');assert.equal(inserts[0][5],'1.8');assert.equal(inserts[0][9],'admin-1');
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {installAutomationRoutes} from '../backend/automation.mjs';

test('automation requires a secret and does not duplicate request or closure notices',async()=>{
  const notices=new Set<string>(),executions=new Set<string>();
  const db={execute:async(sql:string,args:string[]=[])=>{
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
  const app=express();app.use(express.json());installAutomationRoutes(app,{db,secret:'test-automation-secret-with-32-characters'});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try{
    const address=server.address();if(!address||typeof address==='string')throw new Error('No port');
    const url=`http://127.0.0.1:${address.port}/api/automation/run`;
    const post=(job:string,key='test-automation-secret-with-32-characters')=>fetch(url,{method:'POST',headers:{'content-type':'application/json','x-mycar-automation-key':key},body:JSON.stringify({job})});
    assert.equal((await post('WF-02','invalid')).status,401);
    assert.equal((await post('WF-01')).status,400);
    assert.deepEqual(await (await post('WF-02')).json(),{job:'WF-02',scanned:1,created:1,duplicates:0});
    assert.deepEqual(await (await post('WF-02')).json(),{job:'WF-02',scanned:1,created:0,duplicates:1});
    assert.deepEqual(await (await post('WF-03')).json(),{job:'WF-03',scanned:1,created:1,duplicates:0});
    assert.equal(notices.size,2);assert.equal(executions.size,2);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});

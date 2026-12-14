import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createDatabase} from '../../backend/auth.mjs';
import {withDatabaseContext} from '../../backend/postgres.mjs';
import {bootstrapAdmin} from '../../backend/bootstrap-admin.mjs';
import {createApp} from '../../backend/server.mjs';
import {consentFixture} from './consent-fixture.mjs';
const db=createDatabase();
const qaQuery=(...args)=>withDatabaseContext({roles:['administrador'],scope:'qa_fixture'},()=>db.execute(...args));assert.ok(db,'Configura MySQL.');let server;
const run=`reports${Date.now()}`,password=randomBytes(24).toString('hex');
try{
  await bootstrapAdmin({db,email:`${run}.admin@example.test`,password,fullName:'QA administrador reportes'});
  server=createApp({db,jwtSecret:process.env.JWT_SECRET}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=async(path,{method='GET',body,cookie,expected=200,csrf=true}={})=>{
    const response=await fetch(base+path,{method,headers:{'content-type':'application/json',...(csrf?{'x-mycar-request':'same-origin'}:{}),...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>null);if(expected!==null)assert.equal(response.status,expected,`${path}: ${data?.error||response.status}`);return {data,status:response.status,cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  const login=async email=>(await call('/api/auth/login',{method:'POST',body:{email,password}})).cookie;
  const admin=await login(`${run}.admin@example.test`);const owners=[];
  for(const name of ['ana','bea','limit']){await call('/api/auth/register',{method:'POST',body:{email:`${run}.${name}@example.test`,password,fullName:`QA ${run} ${name}`,...consentFixture},expected:201});owners.push(await login(`${run}.${name}@example.test`));}
  const payload={clientKey:randomUUID(),title:`QA ${run} fallo`,category:'seguridad',description:'<script>window.__reportExecuted=true</script> <img src=x onerror="window.__reportExecuted=true"> SQL: \'); DROP TABLE users; -- Solo texto de prueba.'};
  await call('/api/bug-reports',{expected:401});
  await call('/api/bug-reports',{method:'POST',cookie:owners[0],body:payload,csrf:false,expected:403});
  for(const changes of [{description:{bad:'object'}},{description:'x'.repeat(4001)},{description:'short'},{description:'Control\0no permitido dentro del reporte'},{category:'script'},{title:'x'}])await call('/api/bug-reports',{method:'POST',cookie:owners[0],body:{...payload,...changes},expected:400});
  const report=(await call('/api/bug-reports',{method:'POST',cookie:owners[0],body:{...payload,reporter_id:'spoofed-user'},expected:201})).data.report;
  assert.equal(report.description,payload.description);
  const retry=await call('/api/bug-reports',{method:'POST',cookie:owners[0],body:payload});assert.equal(retry.data.report.id,report.id);assert.equal(retry.data.alreadyReceived,true);
  assert.ok(!(await call('/api/bug-reports',{cookie:owners[1]})).data.reports.some(r=>r.id===report.id));
  assert.ok((await call('/api/bug-reports',{cookie:admin})).data.reports.some(r=>r.id===report.id));
  await call(`/api/bug-reports/${report.id}`,{method:'PATCH',cookie:owners[0],body:{status:'resuelto'},expected:403});
  await call(`/api/bug-reports/${report.id}`,{method:'PATCH',cookie:admin,body:{status:'inventado'},expected:400});
  await call(`/api/bug-reports/${report.id}`,{method:'PATCH',cookie:admin,body:{status:'en_revision'},expected:204});
  assert.equal((await call('/api/bug-reports?status=en_revision',{cookie:owners[0]})).data.reports.find(r=>r.id===report.id).status,'en_revision');
  const attempts=await Promise.all(Array.from({length:6},()=>call('/api/bug-reports',{method:'POST',cookie:owners[2],body:{...payload,clientKey:randomUUID()},expected:null})));
  assert.equal(attempts.filter(r=>r.status===201).length,5);assert.equal(attempts.filter(r=>r.status===429).length,1);
  const [[count]]=await qaQuery('SELECT COUNT(*) AS count FROM users');assert.ok(count.count>=4);
  const [[audit]]=await qaQuery("SELECT COUNT(*) AS count FROM audit_events WHERE entity_id=? AND action='bug_report.created'",[report.id]);assert.equal(audit.count,1);
  console.log(JSON.stringify({result:'PASS',run,textPreserved:true,sqlNotExecuted:true,ownReportsOnly:true,adminStatus:true,csrf:true,validation:true,idempotency:true,concurrentRateLimit:true}));
}finally{if(server)await new Promise(resolve=>server.close(resolve));await db.end();}

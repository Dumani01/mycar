import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createDatabase} from '../../backend/auth.mjs';
import {withDatabaseContext} from '../../backend/postgres.mjs';
import {bootstrapAdmin} from '../../backend/bootstrap-admin.mjs';
import {createApp} from '../../backend/server.mjs';
import {consentFixture} from './consent-fixture.mjs';

// Desarrollo/QA: crea registros nuevos identificables y conserva la evidencia.
// No ejecutar sobre una base productiva. La conexión se toma del entorno.
const db=createDatabase();
const qaQuery=(...args)=>withDatabaseContext({roles:['administrador'],scope:'qa_fixture'},()=>db.execute(...args));assert.ok(db,'Configura MySQL para esta prueba.');
const run=`agenda${Date.now()}`,password=randomBytes(24).toString('hex');let server;
const sqlDate=date=>new Date(date).toISOString().slice(0,23).replace('T',' ');
try{
  await bootstrapAdmin({db,email:`${run}.admin@example.test`,password,fullName:`QA ${run} administrador`});
  server=createApp({db,jwtSecret:process.env.JWT_SECRET}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=async(path,{method='GET',body,cookie,expected=200}={})=>{
    const response=await fetch(base+path,{method,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>null);if(expected!==null)assert.equal(response.status,expected,`${method} ${path}: ${data?.error||response.status}`);
    return {data,status:response.status,cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  const login=async email=>(await call('/api/auth/login',{method:'POST',body:{email,password}})).cookie;
  const admin=await login(`${run}.admin@example.test`),owners=[];
  for(const name of ['ana','bea']){
    await call('/api/auth/register',{method:'POST',body:{email:`${run}.${name}@example.test`,password,fullName:`QA ${run} ${name}`,...consentFixture},expected:201});owners.push(await login(`${run}.${name}@example.test`));
  }
  await call('/api/staff/mechanics',{method:'POST',cookie:admin,body:{email:`${run}.mech@example.test`,password,fullName:`QA ${run} mecánico`},expected:201});
  const mechanic=await login(`${run}.mech@example.test`);
  const vehicles=[];
  for(let i=0;i<2;i++)vehicles.push((await call('/api/vehicles',{method:'POST',cookie:owners[i],body:{make:'Toyota',model:'Corolla',modelYear:2022,plate:`${run.toUpperCase()}${i}`},expected:201})).data.vehicle);
  const service=(await call('/api/services',{method:'POST',cookie:admin,body:{code:run.toUpperCase(),name:`QA ${run} revisión`,category:'servicio',estimatedMinutes:60,priceCRC:'1000.00',priceUSD:'2.00'},expected:201})).data.service;
  // El flujo general del runner usa el año siguiente; esta prueba usa otro tramo.
  const initial=new Date(Date.now()+2*365*86400000+Math.floor(Math.random()*30)*86400000);initial.setUTCHours(12,0,0,0);
  const at=hour=>new Date(initial.getTime()+hour*3600000).toISOString();
  const book=async(hour,ownerIndex=0,expected=201)=>call('/api/requests',{method:'POST',cookie:owners[ownerIndex],body:{vehicleId:vehicles[ownerIndex].id,serviceId:service.id,scheduledAt:at(hour),description:`QA ${run} reserva de prueba`},expected});
  const propose=(request,body,expected=201,cookie=owners[0])=>call(`/api/requests/${request.id}/changes`,{method:'POST',cookie,body,expected});
  const decide=(change,decision='approved',expected=200,cookie=admin)=>call(`/api/request-changes/${change.id}/decision`,{method:'POST',cookie,body:{decision,note:`QA ${run} decisión`},expected});
  const current=async(request)=>{
    const result=await call('/api/requests',{cookie:owners[0]});return result.data.requests.find(item=>item.id===request.id);
  };

  // Titularidad, roles y validación.
  const first=(await book(0)).data.request;
  await call(`/api/requests/${first.id}/changes`,{expected:401});
  await call(`/api/requests/${first.id}/changes`,{cookie:owners[1],expected:404});
  await call(`/api/requests/${first.id}/changes`,{cookie:mechanic,expected:403});
  await propose(first,{kind:'cancel',reason:'Cancelar por prueba'},404,owners[1]);
  await propose(first,{kind:'cancel',reason:'Cancelar por prueba'},403,mechanic);
  await propose(first,{kind:'reschedule',reason:'Prueba fecha inválida',scheduledAt:`${initial.getUTCFullYear()}-02-30T12:00:00Z`},400);
  await propose(first,{kind:'cancel',reason:'x'},400);

  // Propuesta pendiente no cambia ni reserva el nuevo horario; conflicto se revalida al decidir.
  const conflict=(await propose(first,{kind:'reschedule',reason:'Necesito otra hora',scheduledAt:at(2)})).data.change;
  assert.equal(new Date((await current(first)).scheduledAt).toISOString(),at(0));
  await book(2,1);
  await decide(conflict,'approved',403,owners[0]);
  await decide(conflict,'approved',409);
  assert.equal(new Date((await current(first)).scheduledAt).toISOString(),at(0));
  await decide(conflict,'rejected');
  assert.equal((await decide(conflict,'rejected')).data.alreadyDecided,true);
  await decide(conflict,'approved',409);

  // Reprogramación de reserva: conserva duración, versiona y renueva reserva 24 h.
  const reschedule=(await propose(first,{kind:'reschedule',reason:'Otra fecha disponible',scheduledAt:at(4)})).data.change;
  const applied=await decide(reschedule);assert.equal(applied.data.change.status,'approved');
  const latest=await current(first);assert.equal(new Date(latest.scheduledAt).toISOString(),at(4));assert.equal(latest.appointmentStatus,'proposed');assert.equal(latest.estimatedMinutes,60);assert.ok(new Date(latest.expiresAt).getTime()>Date.now()+23*3600000);
  const [history]=await qaQuery('SELECT version_no,status FROM appointments WHERE request_id=? ORDER BY version_no',[first.id]);
  assert.deepEqual(history.map(row=>[row.version_no,row.status]),[[1,'superseded'],[2,'proposed']]);
  await decide(reschedule);const [[{count:versions}]]=await qaQuery('SELECT COUNT(*) AS count FROM appointments WHERE request_id=?',[first.id]);assert.equal(versions,2);
  // Confirmar consulta la versión vigente (no siempre v1).
  await call(`/api/requests/${first.id}/confirm`,{method:'POST',cookie:admin});
  assert.equal((await current(first)).appointmentStatus,'confirmed');
  const confirmed=(await propose(first,{kind:'reschedule',reason:'Cambio de cita confirmada',scheduledAt:at(6)})).data.change;
  await decide(confirmed);const latestConfirmed=await current(first);assert.equal(latestConfirmed.appointmentStatus,'confirmed');assert.equal(latestConfirmed.expiresAt,null);assert.equal(new Date(latestConfirmed.scheduledAt).toISOString(),at(6));

  // Cancelar requiere decisión: hasta aprobar, el horario sigue reservado.
  const cancellation=(await propose(first,{kind:'cancel',reason:'Ya no puedo acudir'})).data.change;
  await book(6,1,409);await decide(cancellation);assert.equal((await current(first)).status,'cancelled');await book(6,1);
  await decide(cancellation);await propose(first,{kind:'cancel',reason:'Otra solicitud inválida'},409);

  // Mismo reintento no duplica; dos peticiones diferentes dejan una sola pendiente.
  const retryRequest=(await book(10)).data.request;
  const retryBody={kind:'reschedule',reason:'Reintento de la misma petición',scheduledAt:at(12)};
  const retries=await Promise.all([propose(retryRequest,retryBody,null),propose(retryRequest,retryBody,null)]);
  assert.deepEqual(retries.map(result=>result.status).sort(),[200,201]);assert.equal(retries[0].data.change.id,retries[1].data.change.id);
  await decide(retries[0].data.change,'rejected');
  const simultaneous=await Promise.all([propose(retryRequest,{kind:'cancel',reason:'Cancelar en concurrencia'},null),propose(retryRequest,{kind:'reschedule',reason:'Reprogramar en concurrencia',scheduledAt:at(14)},null)]);
  assert.deepEqual(simultaneous.map(result=>result.status).sort(),[201,409]);
  await decide(simultaneous.find(result=>result.status===201).data.change,'rejected');

  // Presupuesto posterior bloquea aprobación; rechazo sigue disponible y no atasca la petición.
  const contracted=(await book(20)).data.request;
  const beforeBudget=(await propose(contracted,{kind:'cancel',reason:'Cambiar antes del presupuesto'})).data.change;
  await call(`/api/requests/${contracted.id}/confirm`,{method:'POST',cookie:admin});
  await call(`/api/requests/${contracted.id}/estimates`,{method:'POST',cookie:admin,body:{currency:'CRC',lines:[{serviceId:service.id,quantity:1}]},expected:201});
  await decide(beforeBudget,'approved',409);await decide(beforeBudget,'rejected');
  await propose(contracted,{kind:'reschedule',reason:'No debe cambiar un trabajo cotizado',scheduledAt:at(22)},409);

  // Caducidad, horario pasado y versión de origen obsoleta se revalidan al aplicar.
  const expired=(await book(30)).data.request;
  const beforeExpiry=(await propose(expired,{kind:'cancel',reason:'Petición antes de vencer'})).data.change;
  await qaQuery("UPDATE appointments SET expires_at='2000-01-01 00:00:00.000' WHERE id=?",[expired.appointmentId]);
  await decide(beforeExpiry,'approved',409);await decide(beforeExpiry,'rejected');await propose(expired,{kind:'cancel',reason:'Reserva ya vencida'},409);
  const past=(await book(32)).data.request;
  await qaQuery("UPDATE appointments SET scheduled_at='2000-01-01 00:00:00.000' WHERE id=?",[past.appointmentId]);
  await call(`/api/requests/${past.id}/confirm`,{method:'POST',cookie:admin,expected:409});await propose(past,{kind:'cancel',reason:'Cita en el pasado'},409);
  const stale=(await book(34)).data.request;
  const staleChange=(await propose(stale,{kind:'reschedule',reason:'Versión de base a comprobar',scheduledAt:at(36)})).data.change;
  await qaQuery("UPDATE appointments SET status='superseded' WHERE id=?",[stale.appointmentId]);
  await qaQuery("INSERT INTO appointments (id,request_id,version_no,scheduled_at,estimated_minutes,expires_at,status) VALUES (?,?,2,?,60,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 24 HOUR),'proposed')",[randomUUID(),stale.id,sqlDate(at(35))]);
  await decide(staleChange,'approved',409);await decide(staleChange,'rejected');

  // Dos aprobaciones que compiten por un puesto no pueden ocuparlo a la vez.
  const a=(await book(40)).data.request,b=(await book(42)).data.request;
  const changeA=(await propose(a,{kind:'reschedule',reason:'Competencia por el único puesto',scheduledAt:at(44)})).data.change;
  const changeB=(await propose(b,{kind:'reschedule',reason:'Competencia por el único puesto',scheduledAt:at(44)})).data.change;
  const decisions=await Promise.all([decide(changeA,'approved',null),decide(changeB,'approved',null)]);assert.deepEqual(decisions.map(result=>result.status).sort(),[200,409]);
  const [audit]=await qaQuery("SELECT action,COUNT(*) AS count FROM audit_events WHERE entity_id=? GROUP BY action",[reschedule.id]);
  assert.equal(audit.find(event=>event.action==='appointment_change.requested').count,1);assert.equal(audit.find(event=>event.action==='appointment_change.approved').count,1);
  const changes=(await call(`/api/requests/${first.id}/changes`,{cookie:owners[0]})).data.changes;assert.equal(changes.length,4);
  console.log(JSON.stringify({result:'PASS',run,database:process.env.DB_NAME,ownerAdminPermissions:true,historyAndLatestVersion:true,pendingDoesNotReserve:true,conflictRevalidated:true,holdAndConfirmedPreserved:true,cancellationReleases:true,idempotency:true,concurrentPending:true,concurrentCapacity:true,contractedWorkBlocked:true,expiryAndStaleVersion:true,rejectionAlwaysResolves:true,utcAudit:true}));
}finally{if(server)await new Promise(resolve=>server.close(resolve));await db.end();}

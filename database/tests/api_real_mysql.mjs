import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createDatabase} from '../../backend/auth.mjs';
import {withDatabaseContext} from '../../backend/postgres.mjs';
import {bootstrapAdmin} from '../../backend/bootstrap-admin.mjs';
import {createApp} from '../../backend/server.mjs';
import {consentFixture} from './consent-fixture.mjs';

// Ejecución explícita: crea registros QA identificables y los conserva para inspección.
const db=createDatabase();
const qaQuery=(...args)=>withDatabaseContext({roles:['administrador'],scope:'qa_fixture'},()=>db.execute(...args));
if(!db)throw new Error('Configura backend/.env antes de ejecutar esta prueba.');
const run=`qa${Date.now()}`;
const password=randomBytes(24).toString('hex');
let server;
try{
  await bootstrapAdmin({db,email:`${run}.admin@example.test`,password,fullName:`QA ${run} administrador`});
  server=createApp({db,jwtSecret:process.env.JWT_SECRET}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const call=async(path,{method='GET',body,cookie,expected=200}={})=>{
    const response=await fetch(base+path,{method,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>null);
    assert.equal(response.status,expected,`${method} ${path}: ${data?.error||response.status}`);
    return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  const login=async(email)=>(await call('/api/auth/login',{method:'POST',body:{email,password}})).cookie;
  const admin=await login(`${run}.admin@example.test`);
  for(const person of ['ana','bea'])await call('/api/auth/register',{method:'POST',expected:201,body:{email:`${run}.${person}@example.test`,password,fullName:`QA ${run} ${person}`,...consentFixture}});
  const ana=await login(`${run}.ana@example.test`),bea=await login(`${run}.bea@example.test`);
  const anaId=(await call('/api/auth/me',{cookie:ana})).data.user.id,beaId=(await call('/api/auth/me',{cookie:bea})).data.user.id;
  await call('/api/auth/login',{method:'POST',expected:401,body:{email:`${run}.ana@example.test`,password:'invalid-password'}});
  await call('/api/auth/me',{cookie:ana});
  const mechanic=(await call('/api/staff/mechanics',{method:'POST',cookie:admin,expected:201,body:{email:`${run}.mechanic@example.test`,password,fullName:`QA ${run} mecánico`}})).data.mechanic;
  const mech=await login(`${run}.mechanic@example.test`);
  const vehicle=(await call('/api/vehicles',{method:'POST',cookie:ana,expected:201,body:{make:'Toyota',model:'Corolla',modelYear:2022,plate:run.toUpperCase(),market:'Por confirmar',trimName:'QA'}})).data.vehicle;
  assert.equal((await call('/api/vehicles',{cookie:bea})).data.vehicles.length,0);
  const secondVehicle=(await call('/api/vehicles',{method:'POST',cookie:bea,expected:201,body:{make:'Toyota',model:'Yaris',modelYear:2021,plate:`${run.toUpperCase()}B`,market:'Por confirmar',trimName:'QA'}})).data.vehicle;
  const [unscopedVehicles]=await withDatabaseContext({},()=>db.execute('SELECT id FROM vehicles'));
  const [anaVehicles]=await withDatabaseContext({userId:anaId,roles:['propietario'],scope:'user'},()=>db.execute('SELECT id FROM vehicles'));
  const [beaVehicles]=await withDatabaseContext({userId:beaId,roles:['propietario'],scope:'user'},()=>db.execute('SELECT id FROM vehicles'));
  assert.equal(unscopedVehicles.length,0,'RLS denies private rows without a user context');
  assert.deepEqual(anaVehicles.map(row=>row.id),[vehicle.id]);
  assert.deepEqual(beaVehicles.map(row=>row.id),[secondVehicle.id]);
  const photoSource='https://commons.wikimedia.org/wiki/File:2022_Toyota_Corolla_L_in_Classic_Silver_Metallic,_Front_Right,_03-20-2022.jpg';
  await call(`/api/vehicles/${vehicle.id}/photo`,{method:'PUT',cookie:bea,expected:404,body:{sourceUrl:photoSource}});
  const photo=(await call(`/api/vehicles/${vehicle.id}/photo`,{method:'PUT',cookie:ana,body:{sourceUrl:photoSource}})).data.photo;
  assert.equal(photo.photoAuthor,'Elise240SX');
  const persistedPhoto=(await call('/api/vehicles',{cookie:ana})).data.vehicles.find(item=>item.id===vehicle.id);
  assert.equal(persistedPhoto.photoSourceUrl,photo.photoSourceUrl);
  assert.equal(persistedPhoto.photoLicense,'CC BY-SA 4.0');
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:bea,expected:404,body:{valueKm:500}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:ana,expected:400,body:{valueKm:-1}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:ana,expected:201,body:{valueKm:12000}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:ana,expected:409,body:{valueKm:11999}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{cookie:bea,expected:404});
  const mileage=(await call(`/api/vehicles/${vehicle.id}/mileage`,{cookie:ana})).data.readings;
  assert.equal(mileage[0].valueKm,12000);
  assert.equal(mileage[0].source,'declared');
  const service=(await call('/api/services',{method:'POST',cookie:admin,expected:201,body:{code:run.toUpperCase(),name:`QA ${run} inspección`,category:'servicio',estimatedMinutes:60,priceCRC:'1000.00',priceUSD:'2.00'}})).data.service;
  assert.equal((await call('/api/services',{cookie:ana})).data.services.find(item=>item.id===service.id)?.estimatedMinutes,60,'RLS must preserve catalog reads for an authenticated owner');
  const scheduledAt=new Date(Date.now()+365*86400000+Math.random()*10000000000).toISOString();
  const request=(await call('/api/requests',{method:'POST',cookie:ana,expected:201,body:{vehicleId:vehicle.id,serviceId:service.id,scheduledAt,description:`Prueba QA ${run}`}})).data.request;
  await call(`/api/requests/${request.id}/confirm`,{method:'POST',cookie:ana,expected:403});
  await call(`/api/requests/${request.id}/confirm`,{method:'POST',cookie:admin});
  const estimate=(await call(`/api/requests/${request.id}/estimates`,{method:'POST',cookie:admin,expected:201,body:{currency:'CRC',lines:[{serviceId:service.id,quantity:1}]}})).data.estimate;
  assert.equal(estimate.total,'1130.00');
  await call(`/api/estimates/${estimate.id}/decision`,{method:'POST',cookie:bea,expected:404,body:{decision:'approved'}});
  await call(`/api/estimates/${estimate.id}/decision`,{method:'POST',cookie:ana,body:{decision:'approved'}});
  const order=(await call(`/api/estimates/${estimate.id}/work-order`,{method:'POST',cookie:admin,expected:201,body:{mechanicId:mechanic.id}})).data.order;
  await call(`/api/work-orders/${order.id}/start`,{method:'POST',cookie:mech});
  await call(`/api/work-orders/${order.id}/ready`,{method:'POST',cookie:mech,expected:409});
  await call(`/api/work-orders/${order.id}/progress`,{method:'PUT',cookie:mech,body:{notes:`QA ${run}: comprobación completa`,completedPositions:[1,2,3]}});
  let raceReady=false;
  if(process.env.MYCAR_SUPPLEMENTS_ENABLED==='true'){
    const path=`/api/work-orders/${order.id}/supplements`,clientKey=randomUUID();
    const body={clientKey,reason:'Pieza adicional detectada en inspección',lines:[{serviceId:service.id,quantity:2,unitPrice:'0.01'}]};
    await call(path,{method:'POST',cookie:mech,body,expected:403});
    const added=(await call(path,{method:'POST',cookie:admin,body,expected:201})).data.supplement;
    assert.equal(added.total,'2260.00'); // Ignora precio adulterado del cliente.
    assert.equal((await call(path,{method:'POST',cookie:admin,body})).data.alreadyCreated,true);
    await call(path,{cookie:bea,expected:404});
    await call(`${path}/${added.id}/decision`,{method:'POST',cookie:admin,body:{decision:'approved'},expected:403});
    await call(`${path}/${added.id}/complete`,{method:'POST',cookie:mech,body:{notes:'Trabajo adicional realizado'},expected:409});
    await call(`/api/work-orders/${order.id}/ready`,{method:'POST',cookie:mech,expected:409});
    const decisions=await Promise.all([1,2].map(()=>call(`${path}/${added.id}/decision`,{method:'POST',cookie:ana,body:{decision:'approved'}})));
    assert.equal(decisions.filter(r=>r.data.supplement.alreadyDecided).length,1);
    await call(`/api/work-orders/${order.id}/ready`,{method:'POST',cookie:mech,expected:409});
    const completions=await Promise.all([1,2].map(()=>call(`${path}/${added.id}/complete`,{method:'POST',cookie:mech,body:{notes:'Trabajo adicional realizado y revisado'}})));
    assert.equal(completions.filter(r=>r.data.supplement.alreadyCompleted).length,1);
    const rejected=(await call(path,{method:'POST',cookie:admin,expected:201,body:{...body,clientKey:randomUUID()}})).data.supplement;
    await call(`${path}/${rejected.id}/decision`,{method:'POST',cookie:ana,body:{decision:'rejected',note:'Prefiero otra alternativa'}});
    const expired=(await call(path,{method:'POST',cookie:admin,expected:201,body:{...body,clientKey:randomUUID()}})).data.supplement;
    await qaQuery('UPDATE work_order_supplements SET sent_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 2 DAY),valid_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 DAY) WHERE id=?',[expired.id]);
    await call(`${path}/${expired.id}/decision`,{method:'POST',cookie:ana,body:{decision:'approved'},expected:409});
    const renewed=(await call(path,{method:'POST',cookie:admin,expected:201,body:{...body,clientKey:randomUUID()}})).data.supplement;
    await call(`${path}/${renewed.id}/decision`,{method:'POST',cookie:ana,body:{decision:'rejected'}});
    const list=(await call(path,{cookie:ana})).data.supplements;
    assert.equal(list.length,4);assert.equal(list.find(s=>s.id===expired.id).status,'superseded');
    assert.equal((await call(`/api/requests/${request.id}/estimates`,{cookie:ana})).data.estimates[0].total,'1130.00');
    const raceBody={...body,clientKey:randomUUID()};
    const [created,ready]=await Promise.all([
      fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-mycar-request':'same-origin',cookie:admin},body:JSON.stringify(raceBody)}),
      fetch(`${base}/api/work-orders/${order.id}/ready`,{method:'POST',headers:{'x-mycar-request':'same-origin',cookie:mech}})
    ]);
    assert.ok(created.status===201&&ready.status===409||created.status===409&&ready.status===200,'Emisión y paso a listo deben excluirse bajo el bloqueo de orden.');
    raceReady=ready.status===200;
    if(created.status===201){const pending=(await created.json()).supplement;await call(`${path}/${pending.id}/decision`,{method:'POST',cookie:ana,body:{decision:'rejected'}});}
  }
  if(!raceReady)await call(`/api/work-orders/${order.id}/ready`,{method:'POST',cookie:mech});
  await call(`/api/work-orders/${order.id}/close`,{method:'POST',cookie:admin});
  assert.equal((await call(`/api/work-orders/${order.id}/close`,{method:'POST',cookie:admin})).data.order.alreadyClosed,true);
  assert.equal((await call('/api/work-orders',{cookie:bea})).data.orders.length,0);
  assert.ok((await call('/api/work-orders',{cookie:ana})).data.orders.some(item=>item.id===order.id&&item.status==='closed'));
  const [records]=await qaQuery('SELECT COUNT(*) AS count FROM maintenance_records WHERE work_order_id=?',[order.id]);
  assert.equal(records[0].count,1);
  const newPassword=randomBytes(24).toString('hex');
  await call('/api/auth/password',{method:'POST',cookie:ana,expected:401,body:{currentPassword:'incorrect-password',newPassword}});
  await call('/api/auth/password',{method:'POST',cookie:ana,expected:400,body:{currentPassword:password,newPassword:'short'}});
  await call('/api/auth/password',{method:'POST',cookie:ana,expected:204,body:{currentPassword:password,newPassword}});
  await call('/api/auth/me',{cookie:ana,expected:401});
  await call('/api/auth/login',{method:'POST',expected:401,body:{email:`${run}.ana@example.test`,password}});
  const fresh=await call('/api/auth/login',{method:'POST',body:{email:`${run}.ana@example.test`,password:newPassword}});
  await call('/api/auth/me',{cookie:fresh.cookie});
  console.log(JSON.stringify({run,database:process.env.DB_NAME,result:'PASS',orderId:order.id,maintenanceRecords:records[0].count,passwordChangeAndSessionInvalidation:true,scope:'API + MySQL real; interfaz visual pendiente'},null,2));
}finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  await db.end();
}

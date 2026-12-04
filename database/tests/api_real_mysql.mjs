import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createDatabase} from '../../backend/auth.mjs';
import {bootstrapAdmin} from '../../backend/bootstrap-admin.mjs';
import {createApp} from '../../backend/server.mjs';

// Ejecución explícita: crea registros QA identificables y los conserva para inspección.
const db=createDatabase();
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
  for(const person of ['ana','bea'])await call('/api/auth/register',{method:'POST',expected:201,body:{email:`${run}.${person}@example.test`,password,fullName:`QA ${run} ${person}`}});
  const ana=await login(`${run}.ana@example.test`),bea=await login(`${run}.bea@example.test`);
  await call('/api/auth/login',{method:'POST',expected:401,body:{email:`${run}.ana@example.test`,password:'invalid-password'}});
  await call('/api/auth/me',{cookie:ana});
  const mechanic=(await call('/api/staff/mechanics',{method:'POST',cookie:admin,expected:201,body:{email:`${run}.mechanic@example.test`,password,fullName:`QA ${run} mecánico`}})).data.mechanic;
  const mech=await login(`${run}.mechanic@example.test`);
  const vehicle=(await call('/api/vehicles',{method:'POST',cookie:ana,expected:201,body:{make:'Toyota',model:'Corolla',modelYear:2022,plate:run.toUpperCase(),market:'Por confirmar',trimName:'QA'}})).data.vehicle;
  assert.equal((await call('/api/vehicles',{cookie:bea})).data.vehicles.length,0);
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:bea,expected:404,body:{valueKm:500}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:ana,expected:400,body:{valueKm:-1}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:ana,expected:201,body:{valueKm:12000}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{method:'POST',cookie:ana,expected:409,body:{valueKm:11999}});
  await call(`/api/vehicles/${vehicle.id}/mileage`,{cookie:bea,expected:404});
  const mileage=(await call(`/api/vehicles/${vehicle.id}/mileage`,{cookie:ana})).data.readings;
  assert.equal(mileage[0].valueKm,12000);
  assert.equal(mileage[0].source,'declared');
  const service=(await call('/api/services',{method:'POST',cookie:admin,expected:201,body:{code:run.toUpperCase(),name:`QA ${run} inspección`,category:'servicio',estimatedMinutes:60,priceCRC:'1000.00',priceUSD:'2.00'}})).data.service;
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
  await call(`/api/work-orders/${order.id}/ready`,{method:'POST',cookie:mech});
  await call(`/api/work-orders/${order.id}/close`,{method:'POST',cookie:admin});
  assert.equal((await call(`/api/work-orders/${order.id}/close`,{method:'POST',cookie:admin})).data.order.alreadyClosed,true);
  assert.equal((await call('/api/work-orders',{cookie:bea})).data.orders.length,0);
  assert.ok((await call('/api/work-orders',{cookie:ana})).data.orders.some(item=>item.id===order.id&&item.status==='closed'));
  const [records]=await db.execute('SELECT COUNT(*) AS count FROM maintenance_records WHERE work_order_id=?',[order.id]);
  assert.equal(records[0].count,1);
  console.log(JSON.stringify({run,database:'mycar',result:'PASS',orderId:order.id,maintenanceRecords:records[0].count,scope:'API + MySQL real; interfaz visual pendiente'},null,2));
}finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  await db.end();
}

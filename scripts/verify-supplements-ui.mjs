import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createDatabase} from '../backend/auth.mjs';
import {bootstrapAdmin} from '../backend/bootstrap-admin.mjs';
import {createApp} from '../backend/server.mjs';

// Ejecución explícita: crea registros QA identificables y los conserva para inspección.
const db=createDatabase();
if(!db)throw new Error('Configura backend/.env antes de ejecutar esta prueba.');
const run=`qa${Date.now()}`;
const password=randomBytes(24).toString('hex');
let server,browser;
try{
  await bootstrapAdmin({db,email:`${run}.admin@example.test`,password,fullName:`QA ${run} administrador`});
  server=createApp({db,jwtSecret:process.env.JWT_SECRET,supplementsEnabled:true}).listen(0,'127.0.0.1');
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
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({timezoneId:'America/Costa_Rica'}),page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));let width=1440;
  const card=()=>page.locator(`[data-order-id="${order.id}"]`);
  const open=async(role,cookie)=>{
    await context.clearCookies();await context.addCookies([{name:'mycar_session',value:cookie.split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);
    await page.goto(base,{waitUntil:'networkidle'});
    const item=role==='administrador'?'Órdenes de trabajo':role==='mecanico'?'Mis órdenes':'Mis servicios';
    if(width<768){await page.getByRole('button',{name:'Abrir navegación',exact:true}).click();await page.locator('#navbar2-mobile-menu').getByRole('button',{name:'Mi taller',exact:true}).click();await page.locator('#navbar2-mobile-menu .rail-links').getByRole('button',{name:item,exact:true}).click();}
    else{await page.locator('.navbar2-desktop-nav').getByRole('button',{name:'Mi taller',exact:true}).click();await page.locator('#navbar2-mega-menu').getByRole('button',{name:item,exact:true}).click();}
    await card().getByRole('heading',{name:'Trabajos adicionales',exact:true}).waitFor();
  };
  await page.setViewportSize({width,height:1100});await open('administrador',admin);
  await card().getByRole('button',{name:'Proponer trabajo adicional',exact:true}).click();
  await card().getByLabel('Motivo del trabajo adicional',{exact:true}).fill('Pieza adicional encontrada durante la inspección');
  await card().getByLabel(`Cantidad adicional de ${service.name}`,{exact:true}).fill('2');
  await card().getByRole('button',{name:'Enviar propuesta adicional',exact:true}).click();
  await card().getByRole('status').filter({hasText:'Propuesta adicional enviada'}).waitFor();
  await mkdir('docs/qa',{recursive:true});
  for(const [role,cookie] of [['propietario',ana],['administrador',admin],['mecanico',mech]])for(const theme of ['dark','light'])for(const viewport of [390,1440]){
    width=viewport;await page.setViewportSize({width,height:1100});await page.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);await open(role,cookie);
    await card().getByText('Por decidir',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    if(role==='mecanico')assert.equal(await card().getByRole('button',{name:'Solicitar cierre',exact:true}).isDisabled(),true);
    await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`docs/qa/supplements-${role}-${width}-${theme}.png`,fullPage:true});
  }
  const failurePattern=`**/api/work-orders/${order.id}/supplements`;
  const failRead=route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA: consulta temporalmente no disponible'})});
  await page.route(failurePattern,failRead);await open('mecanico',mech);
  await card().getByRole('alert').filter({hasText:'consulta temporalmente no disponible'}).waitFor();
  assert.equal(await card().getByRole('button',{name:'Solicitar cierre',exact:true}).isDisabled(),true);
  await page.unroute(failurePattern,failRead);await card().getByRole('button',{name:'Reintentar adicionales',exact:true}).click();await card().getByText('Por decidir',{exact:true}).waitFor();
  await open('propietario',ana);await card().getByLabel('Comentario sobre el adicional',{exact:true}).fill('Autorizo el trabajo detallado');await card().getByRole('button',{name:'Aprobar adicional',exact:true}).click();await card().getByText('Aprobado',{exact:true}).waitFor();
  await open('mecanico',mech);assert.equal(await card().getByRole('button',{name:'Solicitar cierre',exact:true}).isDisabled(),true);
  await card().getByLabel('Observaciones del adicional',{exact:true}).fill('Pieza adicional instalada y funcionamiento verificado');await card().getByRole('button',{name:'Registrar adicional realizado',exact:true}).click();await card().getByText('Realizado',{exact:true}).waitFor();
  await card().getByRole('button',{name:'Solicitar cierre',exact:true}).click();await card().getByText('Lista para cierre',{exact:true}).waitFor();
  await open('administrador',admin);await card().getByRole('button',{name:'Cerrar servicio',exact:true}).click();await page.getByRole('status').filter({hasText:'Orden cerrada y añadida al historial.'}).waitFor();
  const [[closed]]=await db.execute('SELECT status FROM work_orders WHERE id=?',[order.id]);assert.equal(closed.status,'closed');
  const [[records]]=await db.execute('SELECT COUNT(*) AS count FROM maintenance_records WHERE work_order_id=?',[order.id]);assert.equal(records.count,1);
  assert.deepEqual(errors,[]);
  const result={result:'PASS',run,orderId:order.id,adminCreated:true,ownerApproved:true,mechanicCompleted:true,closureBlockedUntilCompleted:true,readFailureBlocksClosureAndRetries:true,adminClosed:true,records:1,themes:['dark','light'],widths:[390,1440],screenshots:12,pageErrors:errors};
  await writeFile('docs/qa/supplements-ui-result.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await db.end();}

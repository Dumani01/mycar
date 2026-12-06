import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../backend/server.mjs';
import {createDatabase} from '../backend/auth.mjs';
import {bootstrapAdmin} from '../backend/bootstrap-admin.mjs';

// Desarrollo local: crea registros QA nuevos; no opera sobre citas de clientes.
const db=createDatabase();assert.ok(db,'Configura la base local.');
const run=`agenda${Date.now()}`,password=randomBytes(24).toString('hex');let server,browser;
try{
  const adminEmail=`${run}.admin@example.test`,ownerEmail=`${run}.owner@example.test`;
  await bootstrapAdmin({db,email:adminEmail,password,fullName:`QA ${run} Administrador`});
  server=createApp({db}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const api=async(path,{body,cookie,method=body?'POST':'GET',expected=200}={})=>{
    const response=await fetch(base+path,{method,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>null);assert.equal(response.status,expected,`${path}: ${data?.error||response.status}`);return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  await api('/api/auth/register',{body:{email:ownerEmail,password,fullName:`QA ${run} Propietario`},expected:201});
  const admin=(await api('/api/auth/login',{body:{email:adminEmail,password}})).cookie;
  const owner=(await api('/api/auth/login',{body:{email:ownerEmail,password}})).cookie;
  const vehicle=(await api('/api/vehicles',{cookie:owner,body:{make:'Toyota',model:'Corolla',modelYear:2022,plate:run.toUpperCase()},expected:201})).data.vehicle;
  const service=(await api('/api/services',{cookie:admin,body:{code:run.toUpperCase(),name:`QA revisión ${run}`,category:'servicio',estimatedMinutes:60,priceCRC:'1000.00',priceUSD:'2.00'},expected:201})).data.service;
  const start=new Date(Math.ceil((Date.now()+365*86400000+Math.random()*180*86400000)/60000)*60000);
  const firstTarget=new Date(start.getTime()+86400000),secondTarget=new Date(start.getTime()+2*86400000);
  const request=(await api('/api/requests',{cookie:owner,body:{vehicleId:vehicle.id,serviceId:service.id,scheduledAt:start.toISOString(),description:`QA ${run}: revisión de agenda`},expected:201})).data.request;
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({timezoneId:'America/Costa_Rica'}),page=await context.newPage();let width=1440;
  const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
  const signIn=async cookie=>{await context.clearCookies();await context.addCookies([{name:'mycar_session',value:cookie.split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);};
  const open=async role=>{
    await page.goto(base,{waitUntil:'networkidle'});
    const item=role==='administrador'?'Solicitudes y agenda':'Citas y solicitudes';
    if(width<768){await page.getByRole('button',{name:'Abrir navegación',exact:true}).click();await page.locator('#navbar2-mobile-menu').getByRole('button',{name:'Mi taller',exact:true}).click();await page.locator('#navbar2-mobile-menu .rail-links').getByRole('button',{name:item,exact:true}).click();}
    else{await page.locator('.navbar2-desktop-nav').getByRole('button',{name:'Mi taller',exact:true}).click();await page.locator('#navbar2-mega-menu').getByRole('button',{name:item,exact:true}).click();}
    await page.locator(`[data-request-id="${request.id}"]`).getByRole('heading',{name:service.name,exact:true}).waitFor();
  };
  const card=()=>page.locator(`[data-request-id="${request.id}"]`);
  const localDate=date=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(date).replace(' ','T');
  const propose=async(kind,target)=>{
    await card().getByRole('button',{name:'Solicitar cambio de cita',exact:true}).click();
    await card().getByLabel('Tipo de cambio',{exact:true}).selectOption(kind);
    if(target)await card().getByLabel('Nueva fecha y hora preferida',{exact:true}).fill(localDate(target));
    await card().getByLabel('Motivo del cambio',{exact:true}).fill(`QA ${run}: necesito ajustar la visita`);
    await card().getByRole('button',{name:kind==='cancel'?'Solicitar cancelación':'Solicitar reprogramación',exact:true}).click();
    await card().getByRole('status').filter({hasText:'Solicitud enviada.'}).waitFor();
  };
  const budgetPattern=`**/api/requests/${request.id}/estimates`;
  const failBudget=route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA: consulta de presupuestos no disponible'})});
  await page.setViewportSize({width,height:1100});await signIn(owner);
  await page.route(budgetPattern,failBudget);await open('propietario');
  await card().getByRole('alert').filter({hasText:'No se pudieron comprobar los presupuestos'}).waitFor();
  assert.equal(await card().getByRole('button',{name:'Solicitar cambio de cita',exact:true}).count(),0);
  await page.unroute(budgetPattern,failBudget);await card().getByRole('button',{name:'Reintentar presupuestos',exact:true}).click();
  await card().getByRole('button',{name:'Solicitar cambio de cita',exact:true}).waitFor();await propose('reschedule',firstTarget);
  const current=async()=>(await api('/api/requests',{cookie:owner})).data.requests.find(item=>item.id===request.id);
  assert.equal(new Date((await current()).scheduledAt).toISOString(),start.toISOString());
  await signIn(admin);await open('administrador');await card().getByLabel('Comentario sobre el cambio',{exact:true}).fill('Probemos una fecha distinta.');await card().getByRole('button',{name:'Rechazar cambio',exact:true}).click();
  await card().getByRole('status').filter({hasText:'Cambio rechazado.'}).waitFor();assert.equal(new Date((await current()).scheduledAt).toISOString(),start.toISOString());
  await signIn(owner);await open('propietario');await propose('reschedule',secondTarget);
  await mkdir('docs/qa',{recursive:true});
  for(const role of ['propietario','administrador'])for(const theme of ['dark','light'])for(const viewport of [1440,390]){
    width=viewport;await page.setViewportSize({width,height:1100});await signIn(role==='propietario'?owner:admin);
    await page.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);await open(role);
    await card().getByText('Pendiente de decisión',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:`docs/qa/agenda-${role}-${width}-${theme}.png`,fullPage:true});
  }
  await page.route(budgetPattern,failBudget);await open('administrador');
  await card().getByRole('alert').filter({hasText:'No se pudieron comprobar los presupuestos'}).waitFor();
  assert.equal(await card().getByRole('button',{name:'Aprobar reprogramación',exact:true}).isDisabled(),true);
  assert.equal(await card().getByRole('button',{name:'Rechazar cambio',exact:true}).isEnabled(),true);
  await page.unroute(budgetPattern,failBudget);await card().getByRole('button',{name:'Reintentar presupuestos',exact:true}).click();
  await page.waitForFunction(id=>!document.querySelector(`[data-request-id="${id}"] .appointment-change-decision .primary`)?.disabled,request.id);
  const agendaPattern='**/api/requests';
  const failAgenda=route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA: consulta de agenda no disponible'})});
  await page.route(agendaPattern,failAgenda);
  await card().getByRole('button',{name:'Aprobar reprogramación',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'No se pudo actualizar la agenda.'}).waitFor();
  await card().getByRole('status').filter({hasText:'Cambio registrado. Actualiza la agenda'}).waitFor();
  assert.equal(await card().getByRole('button',{name:'Confirmar cita',exact:true}).isDisabled(),true);
  assert.equal(new Date((await current()).scheduledAt).toISOString(),secondTarget.toISOString());
  await page.unroute(agendaPattern,failAgenda);await page.getByRole('button',{name:'Reintentar agenda',exact:true}).click();
  await card().getByRole('status').filter({hasText:'Reprogramación aprobada.'}).waitFor();
  assert.equal(await card().getByRole('button',{name:'Confirmar cita',exact:true}).isEnabled(),true);
  await signIn(owner);await open('propietario');await propose('cancel');
  await signIn(admin);await open('administrador');await card().getByRole('button',{name:'Aprobar cancelación',exact:true}).click();
  await card().getByRole('status').filter({hasText:'Cancelación aprobada.'}).waitFor();assert.equal((await current()).status,'cancelled');
  await page.reload({waitUntil:'networkidle'});await open('administrador');await card().getByText('Cancelada',{exact:true}).waitFor();
  const expiredRequest=(await api('/api/requests',{cookie:owner,body:{vehicleId:vehicle.id,serviceId:service.id,scheduledAt:new Date(start.getTime()+10*86400000).toISOString(),description:`QA ${run}: reserva vencida`},expected:201})).data.request;
  await db.execute('UPDATE appointments SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 MINUTE) WHERE request_id=?',[expiredRequest.id]);
  await open('administrador');
  const expiredCard=page.locator(`[data-request-id="${expiredRequest.id}"]`);
  await expiredCard.getByText('Reserva vencida',{exact:true}).waitFor();
  assert.equal(await expiredCard.getByRole('button',{name:'Confirmar cita',exact:true}).isDisabled(),true);
  assert.deepEqual(pageErrors,[]);
  const result={result:'PASS',run,requestId:request.id,ownerRequested:true,originalHeldUntilDecision:true,rejectionPreservedSchedule:true,rescheduleApprovedAndReloaded:true,cancellationApproved:true,unknownEstimatesBlockChanges:true,adminRejectionRemainsAvailable:true,staleAgendaBlocksActionsAndRetries:true,expiredConfirmationDisabled:true,screenshots:8,themes:['dark','light'],widths:[1440,390],pageErrors};
  await writeFile('docs/qa/agenda-ui-result.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await db.end();}

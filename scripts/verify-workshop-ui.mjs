import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createDatabase} from '../backend/auth.mjs';
import {bootstrapAdmin} from '../backend/bootstrap-admin.mjs';
import {createApp} from '../backend/server.mjs';

// Desarrollo exclusivamente. Crea registros QA; no opera sobre servicios previos.
const db=createDatabase();assert.ok(db,'Configura MySQL de desarrollo.');
const run=`workshop${Date.now()}`,password=randomBytes(24).toString('hex');
const users={admin:{email:`${run}.admin@example.test`,name:`QA ${run} administrador`},owner:{email:`${run}.owner@example.test`,name:`QA ${run} propietario`},other:{email:`${run}.other@example.test`,name:`QA ${run} otro propietario`},mechanic:{email:`${run}.mechanic@example.test`,name:`QA ${run} mecánico`}};
let server,browser,page,phase='fixtures',width=1440;const errors=[],results=[],screenshots=[];
await mkdir('docs/qa',{recursive:true});
try{
  await bootstrapAdmin({db,email:users.admin.email,password,fullName:users.admin.name});
  server=createApp({db,supplementsEnabled:true}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const api=async(path,{cookie,body,method=body?'POST':'GET',expected=200}={})=>{
    const response=await fetch(base+path,{method,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>null);assert.equal(response.status,expected,`${path}: ${data?.error||response.status}`);
    return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  for(const key of ['owner','other'])await api('/api/auth/register',{body:{email:users[key].email,password,fullName:users[key].name},expected:201});
  const otherCookie=(await api('/api/auth/login',{body:{email:users.other.email,password}})).cookie;
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({timezoneId:'America/Costa_Rica'});page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  const cookies={};
  const remember=async key=>{const cookie=(await context.cookies(base+'/api')).find(c=>c.name==='mycar_session');assert.ok(cookie);cookies[key]=`mycar_session=${cookie.value}`;};
  const login=async key=>{
    await context.clearCookies();await page.goto(base,{waitUntil:'networkidle'});
    await page.getByRole('button',{name:'Acceder',exact:true}).click();
    await page.getByLabel('Correo electrónico',{exact:true}).fill(users[key].email);await page.getByLabel('Contraseña',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();
    await page.getByText(`Sesión de ${users[key].name} activa.`,{exact:false}).waitFor();await remember(key);
  };
  const switchTo=async key=>{await context.clearCookies();await context.addCookies([{name:'mycar_session',value:cookies[key].split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);await page.goto(base,{waitUntil:'networkidle'});};
  const navigate=async label=>{
    if(width<768){await page.getByRole('button',{name:'Abrir navegación',exact:true}).click();await page.locator('#navbar2-mobile-menu').getByRole('button',{name:'Mi taller',exact:true}).click();await page.locator('#navbar2-mobile-menu .rail-links').getByRole('button',{name:label,exact:true}).click();}
    else{await page.locator('.navbar2-desktop-nav').getByRole('button',{name:'Mi taller',exact:true}).click();await page.locator('#navbar2-mega-menu').getByRole('button',{name:label,exact:true}).click();}
  };
  const screenshot=async label=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${phase}: desbordamiento`);await page.evaluate(()=>window.scrollTo(0,0));const file=`workshop-${label}-${width}-${await page.locator('html').getAttribute('data-theme')||'theme'}.png`;await page.screenshot({path:`docs/qa/${file}`,fullPage:true});screenshots.push(file);};
  phase='admin-login-and-team';await page.setViewportSize({width,height:1100});await login('admin');await navigate('Equipo');
  await page.getByLabel('Nombre completo',{exact:true}).fill(users.mechanic.name);await page.getByLabel('Correo electrónico',{exact:true}).fill(users.mechanic.email);await page.getByLabel('Contraseña inicial',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Crear cuenta',exact:true}).click();await page.getByRole('status').filter({hasText:'Cuenta de mecánico creada.'}).waitFor();
  const mechanic=(await api('/api/mechanics',{cookie:cookies.admin})).data.mechanics.find(m=>m.fullName===users.mechanic.name);assert.ok(mechanic);
  const catalog=[];
  for(const [i,category,crc,usd] of [[0,'servicio','1000.00','2.00'],[1,'repuesto','500.00','1.00'],[2,'mano_obra','250.00','0.50']]){
    phase=`catalog-${category}`;await navigate('Catálogo de servicios');
    const form=page.locator('form.server-garage-form');
    const name=`QA ${run} ${category}`;await form.getByLabel('Código',{exact:true}).fill(`${run}_${i}`);await form.getByLabel('Nombre',{exact:true}).fill(name);await form.getByLabel('Categoría',{exact:false}).selectOption(category);
    if(category==='servicio')await form.getByLabel('Duración en minutos',{exact:true}).fill('60');
    await form.getByLabel('Precio CRC, opcional',{exact:true}).fill(crc);await form.getByLabel('Precio USD, opcional',{exact:true}).fill(usd);
    await form.getByRole('button',{name:'Guardar servicio',exact:true}).click();await page.getByRole('status').filter({hasText:'Elemento guardado en el catálogo'}).waitFor();
    const service=(await api('/api/services',{cookie:cookies.admin})).data.services.find(s=>s.name===name);assert.ok(service);catalog.push(service);
  }
  phase='owner-and-mechanic-login';await login('owner');await login('mechanic');
  const requestCard=id=>page.locator(`[data-request-id="${id}"]`),orderCard=id=>page.locator(`[data-order-id="${id}"]`);
  const localDate=date=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(date).replace(' ','T');
  for(const [caseNo,viewport,theme,currency] of [[0,1440,'dark','CRC'],[1,1440,'light','USD'],[2,390,'dark','CRC'],[3,390,'light','USD']]){
    width=viewport;await page.setViewportSize({width,height:1100});await page.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);
    const plate=`WF${String(Date.now()).slice(-11)}${caseNo}`,reason=`QA ${run} caso ${caseNo}: revisión del vehículo`;
    phase=`${caseNo}-vehicle`;await switchTo('owner');await navigate('Mis vehículos');
    await page.getByRole('button',{name:'Agregar vehículo',exact:true}).click();const vehicleForm=page.locator('form.server-garage-form');
    await vehicleForm.getByLabel('Placa',{exact:true}).fill(plate);await vehicleForm.getByRole('button',{name:'Buscar en mi garaje',exact:true}).click();
    await vehicleForm.getByLabel('Marca',{exact:true}).fill('Toyota');await vehicleForm.getByLabel('Modelo',{exact:true}).fill('Corolla');await vehicleForm.getByLabel('Año',{exact:true}).fill('2022');await vehicleForm.getByLabel('Mercado de origen',{exact:true}).fill('Por confirmar');await vehicleForm.getByLabel('Versión o acabado',{exact:true}).fill('Por confirmar');
    await vehicleForm.getByRole('button',{name:'Guardar vehículo',exact:true}).click();await page.getByRole('status').filter({hasText:'Vehículo guardado en la cuenta.'}).waitFor();
    const vehicle=(await api('/api/vehicles',{cookie:cookies.owner})).data.vehicles.find(v=>v.plate===plate);assert.ok(vehicle);
    phase=`${caseNo}-request`;await page.locator('.garage-card').filter({hasText:plate}).getByRole('button',{name:'Solicitar cita',exact:true}).click();
    const booking=page.locator('form.server-garage-form');await booking.getByLabel('Servicio',{exact:false}).selectOption(catalog[0].id);
    const start=new Date(Math.ceil((Date.now()+730*86400000+caseNo*86400000+Math.random()*365*86400000)/60000)*60000);
    await booking.getByLabel('Fecha y hora preferida',{exact:true}).fill(localDate(start));await booking.getByLabel('Motivo',{exact:true}).fill(reason);
    await booking.getByRole('button',{name:'Solicitar horario',exact:true}).click();await page.getByRole('status').filter({hasText:'Horario reservado por 24 horas.'}).waitFor();
    const request=(await api('/api/requests',{cookie:cookies.owner})).data.requests.find(r=>r.vehicleId===vehicle.id);assert.ok(request);
    phase=`${caseNo}-confirm`;await switchTo('admin');await navigate('Solicitudes y agenda');await requestCard(request.id).getByRole('button',{name:'Confirmar cita',exact:true}).click();await requestCard(request.id).getByText('Confirmada',{exact:true}).waitFor();
    const prepare=async()=>{
      await navigate('Presupuestos');const card=requestCard(request.id);await card.getByRole('button',{name:'Preparar propuesta',exact:true}).click();
      assert.equal(await card.getByLabel('Moneda',{exact:false}).inputValue(),'CRC');await card.getByLabel('Moneda',{exact:false}).selectOption(currency);
      for(let i=0;i<catalog.length;i++)await card.getByLabel(`Cantidad de ${catalog[i].name}`,{exact:true}).fill(i===1?'2':'1');
      await card.getByRole('button',{name:'Enviar presupuesto',exact:true}).click();await page.getByRole('status').filter({hasText:'Presupuesto enviado al propietario'}).waitFor();
    };
    phase=`${caseNo}-quote-v1`;await prepare();
    let quotes=(await api(`/api/requests/${request.id}/estimates`,{cookie:cookies.owner})).data.estimates;
    assert.equal(quotes[0].total,currency==='CRC'?'2542.50':'5.09');assert.equal(quotes[0].vat,currency==='CRC'?'292.50':'0.59');assert.equal(quotes[0].lines.length,3);
    phase=`${caseNo}-reject`;await switchTo('owner');await navigate('Presupuestos');
    await requestCard(request.id).getByLabel('Comentarios o cambios propuestos',{exact:true}).fill('Solicito una nueva propuesta con el desglose revisado');await requestCard(request.id).getByRole('button',{name:'Rechazar y proponer cambios',exact:true}).click();await requestCard(request.id).getByText('Rechazada',{exact:true}).waitFor();
    phase=`${caseNo}-quote-v2`;await switchTo('admin');await prepare();
    await requestCard(request.id).getByRole('heading',{name:'Propuesta v2',exact:true}).waitFor();
    phase=`${caseNo}-approve`;await switchTo('owner');await navigate('Presupuestos');
    const second=requestCard(request.id).locator('.server-estimate').filter({has:page.getByRole('heading',{name:'Propuesta v2',exact:true})});
    await second.getByRole('button',{name:'Aprobar presupuesto',exact:true}).click();await second.getByText('Aprobada',{exact:true}).waitFor();await screenshot(`presupuesto-${caseNo}`);
    quotes=(await api(`/api/requests/${request.id}/estimates`,{cookie:cookies.owner})).data.estimates;assert.equal(quotes[0].status,'approved');assert.equal(quotes[1].status,'rejected');
    phase=`${caseNo}-assign`;await switchTo('admin');await navigate('Presupuestos');
    await requestCard(request.id).getByLabel('Asignar mecánico',{exact:false}).selectOption(mechanic.id);await requestCard(request.id).getByRole('button',{name:'Asignar trabajo',exact:true}).click();await page.getByRole('status').filter({hasText:'Orden asignada al mecánico.'}).waitFor();
    const order=(await api('/api/work-orders',{cookie:cookies.admin})).data.orders.find(o=>o.requestId===request.id);assert.ok(order);
    phase=`${caseNo}-execute`;await switchTo('mechanic');await navigate('Mis órdenes');
    const failOrders=route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA: recarga de órdenes no disponible'})});
    if(caseNo===0)await page.route('**/api/work-orders',failOrders);
    await orderCard(order.id).getByRole('button',{name:'Iniciar trabajo',exact:true}).click();
    if(caseNo===0){await page.getByRole('alert').filter({hasText:'No se pudieron actualizar las órdenes.'}).waitFor();assert.equal(await orderCard(order.id).getByRole('button',{name:'Iniciar trabajo',exact:true}).isDisabled(),true);await page.getByRole('status').filter({hasText:'Operación registrada. Reintenta la consulta'}).waitFor();await page.unroute('**/api/work-orders',failOrders);await page.getByRole('button',{name:'Reintentar órdenes',exact:true}).click();}
    await orderCard(order.id).getByText('En ejecución',{exact:true}).waitFor();
    await orderCard(order.id).getByRole('button',{name:'Solicitar cierre',exact:true}).click();await page.getByRole('alert').filter({hasText:'Completa el checklist'}).waitFor();
    for(const label of ['Inspección inicial documentada','Trabajo presupuestado realizado','Revisión final completada'])await orderCard(order.id).getByLabel(label,{exact:true}).check();
    await orderCard(order.id).getByLabel('Observaciones',{exact:true}).fill(`QA ${run}: inspección, servicio y revisión final documentados`);await orderCard(order.id).getByRole('button',{name:'Guardar avance',exact:true}).click();await page.getByRole('status').filter({hasText:'Avance guardado.'}).waitFor();
    await page.reload({waitUntil:'networkidle'});await navigate('Mis órdenes');await orderCard(order.id).getByText('En ejecución',{exact:true}).waitFor();
    for(const label of ['Inspección inicial documentada','Trabajo presupuestado realizado','Revisión final completada'])assert.equal(await orderCard(order.id).getByLabel(label,{exact:true}).isChecked(),true);
    await screenshot(`mecanico-${caseNo}`);await orderCard(order.id).getByRole('button',{name:'Solicitar cierre',exact:true}).click();await orderCard(order.id).getByText('Lista para cierre',{exact:true}).waitFor();
    phase=`${caseNo}-close`;await switchTo('admin');await navigate('Órdenes de trabajo');await orderCard(order.id).getByRole('button',{name:'Cerrar servicio',exact:true}).click();await page.getByRole('status').filter({hasText:'Orden cerrada y añadida al historial.'}).waitFor();
    phase=`${caseNo}-history`;await switchTo('owner');await navigate('Historial');await orderCard(order.id).getByText('Cerrada',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Salir',exact:true}).click();await login('owner');await navigate('Historial');await orderCard(order.id).getByText('Cerrada',{exact:true}).waitFor();await screenshot(`historial-${caseNo}`);
    const otherOrders=(await api('/api/work-orders',{cookie:otherCookie})).data.orders;assert.ok(!otherOrders.some(o=>o.id===order.id));
    await api(`/api/requests/${request.id}/estimates`,{cookie:otherCookie,expected:404});
    await api(`/api/work-orders/${order.id}/close`,{cookie:cookies.admin,method:'POST'});
    const [[count]]=await db.execute('SELECT COUNT(*) AS count FROM maintenance_records WHERE work_order_id=?',[order.id]);assert.equal(count.count,1);
    results.push({width,theme,currency,requestId:request.id,orderId:order.id,versions:2,historyRows:count.count,total:quotes[0].total,reopenedSession:true});
  }
  phase='initial-load-failure-and-other-owner';cookies.other=otherCookie;
  await switchTo('other');
  const failInitial=route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA: primera consulta no disponible'})});
  await page.route('**/api/work-orders',failInitial);await navigate('Mis servicios');
  await page.getByRole('heading',{name:'Órdenes sin comprobar',exact:true}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'No hay órdenes en esta sección',exact:true}).count(),0);
  await page.unroute('**/api/work-orders',failInitial);await page.getByRole('button',{name:'Reintentar órdenes',exact:true}).click();
  await page.getByRole('heading',{name:'No hay órdenes en esta sección',exact:true}).waitFor();assert.equal(await page.locator('.server-work-order').count(),0);
  assert.deepEqual(errors,[]);
  const report={result:'PASS',run,setup:'Solo bootstrap de administrador y dos propietarios por API. Equipo y catálogo creados desde UI.',workflow:'Vehículo, cita, confirmación, propuesta/rechazo/nueva propuesta/aprobación, asignación, inicio, checklist, guardado, recarga, listo, cierre e historial desde UI.',cases:results,screenshots,pageErrors:errors,otherOwnerIsolated:true,orderRefreshFailureAndRecovery:true,initialFailureNotShownAsEmpty:true};
  await writeFile('docs/qa/workshop-ui-result.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(error){if(page)await page.screenshot({path:'docs/qa/workshop-failure.png',fullPage:true}).catch(()=>{});console.error(`Fallo en ${phase}: ${error.message}`);throw error;}
finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await db.end();}

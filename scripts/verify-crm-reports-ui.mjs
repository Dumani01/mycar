import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../backend/server.mjs';
import {createDatabase} from '../backend/auth.mjs';
import {bootstrapAdmin} from '../backend/bootstrap-admin.mjs';

// Solo desarrollo local: crea registros QA identificables, sin borrar datos.
const run=`ui${Date.now()}`,password=randomBytes(24).toString('hex');
const db=createDatabase();assert.ok(db,'Configura MySQL.');let server,browser;
try{
  const adminEmail=`${run}.admin@example.test`,ownerEmail=`${run}.owner@example.test`;
  await bootstrapAdmin({db,email:adminEmail,password,fullName:`QA CRM ${run} Admin`});
  server=createApp({db}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=async(path,body,cookie)=>{const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:JSON.stringify(body)});assert.ok(response.ok,`${path}: ${response.status}`);return {data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};};
  await post('/api/auth/register',{email:ownerEmail,password,fullName:`QA Cliente ${run}`});
  const admin=await post('/api/auth/login',{email:adminEmail,password}),owner=await post('/api/auth/login',{email:ownerEmail,password});
  await post('/api/vehicles',{make:'Toyota',model:'Corolla',modelYear:2022,plate:run.toUpperCase()},owner.cookie);
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext();
  const setSession=async(cookie)=>{await context.clearCookies();await context.addCookies([{name:'mycar_session',value:cookie.split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);};
  await setSession(admin.cookie);const page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  let width=1440;await page.setViewportSize({width,height:1100});
  const navigate=async(group,item)=>{
    if(width<768){await page.getByRole('button',{name:'Abrir navegación',exact:true}).click();await page.locator('#navbar2-mobile-menu').getByRole('button',{name:group,exact:true}).click();await page.locator('#navbar2-mobile-menu .rail-links').getByRole('button',{name:item,exact:true}).click();}
    else{await page.locator('.navbar2-desktop-nav').getByRole('button',{name:group,exact:true}).click();await page.locator('#navbar2-mega-menu').getByRole('button',{name:item,exact:true}).click();}
  };
  await page.goto(base,{waitUntil:'networkidle'});await navigate('Mi taller','CRM · Clientes');
  await page.getByLabel('Buscar contactos',{exact:true}).fill(run.toUpperCase());await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await page.getByRole('button',{name:new RegExp(`QA Cliente ${run}`)}).click();
  await page.locator('.crm-records').getByText('Toyota Corolla · 2022',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Agregar prospecto',exact:true}).click();
  await page.getByLabel('Nombre del contacto',{exact:true}).fill(`QA Prospecto ${run}`);
  await page.getByLabel('Correo del contacto',{exact:true}).fill(`${run}.prospect@example.test`);
  await page.getByRole('button',{name:'Guardar prospecto',exact:true}).click();
  await page.locator('.crm-detail').getByRole('heading',{name:`QA Prospecto ${run}`,exact:true}).waitFor();
  await page.getByRole('button',{name:'Editar prospecto',exact:true}).click();
  await page.getByLabel('Teléfono del prospecto',{exact:true}).fill('00000000');
  await page.getByRole('button',{name:'Guardar datos del prospecto',exact:true}).click();
  await page.locator('.crm-facts').getByText('00000000',{exact:true}).waitFor();
  await page.getByLabel('Etapa del contacto').selectOption('seguimiento');
  await page.getByText('Etapa actualizada.',{exact:true}).waitFor();
  await page.getByLabel('Título del seguimiento',{exact:true}).fill('Consulta de mantenimiento');
  await page.getByLabel('Detalle interno',{exact:true}).fill('Consultar disponibilidad con el cliente. Nota interna QA.');
  await page.getByRole('button',{name:'Guardar nota',exact:true}).click();
  await page.locator('.crm-activities').getByText('Consulta de mantenimiento',{exact:true}).waitFor();
  await page.getByLabel('Tipo de seguimiento').selectOption('tarea');
  await page.getByLabel('Título del seguimiento',{exact:true}).fill('Confirmar disponibilidad');
  await page.getByLabel('Vencimiento de la tarea',{exact:true}).fill('2026-12-20T09:00');
  await page.getByRole('button',{name:'Crear tarea',exact:true}).click();
  await page.getByRole('button',{name:'Completar tarea: Confirmar disponibilidad',exact:true}).click();
  await page.getByText('Tarea completada.',{exact:true}).waitFor();
  await mkdir('docs/qa',{recursive:true});
  for(const theme of ['dark','light'])for(const viewport of [1440,390]){
    width=viewport;await page.setViewportSize({width,height:1100});
    await page.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);
    await page.reload({waitUntil:'networkidle'});await navigate('Mi taller','CRM · Clientes');
    await page.getByLabel('Buscar contactos',{exact:true}).fill(`${run}.prospect`);await page.getByRole('button',{name:'Buscar',exact:true}).click();
    await page.getByRole('button',{name:new RegExp(`QA Prospecto ${run}`)}).click();
    await page.locator('.crm-activities').getByText('Consulta de mantenimiento',{exact:true}).waitFor();
    assert.equal(await page.getByLabel('Etapa del contacto').inputValue(),'seguimiento');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:`docs/qa/crm-${width}-${theme}.png`,fullPage:true});
  }
  width=390;await setSession(owner.cookie);await page.reload({waitUntil:'networkidle'});await navigate('Asistencia','Reportar un problema');
  const payload='<script>window.__reportExecuted=true</script> <img src=x onerror="window.__reportExecuted=true"> SQL: \'); DROP TABLE users; -- Texto de prueba QA.';
  await page.getByLabel('Título del problema',{exact:true}).fill(`QA ${run} reporte`);
  await page.getByLabel('Describe el problema',{exact:true}).fill(payload);
  await page.getByRole('button',{name:'Enviar reporte',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Reporte recibido'}).waitFor();
  const assertSafe=async()=>{
    const text=await page.locator('.bug-report-text').filter({hasText:'__reportExecuted'}).first().innerText();assert.equal(text,payload);
    assert.equal(await page.locator('.bug-report-list script,.bug-report-list img,.bug-report-list iframe').count(),0);
    assert.equal(await page.evaluate(()=>window.__reportExecuted),undefined);
  };
  await assertSafe();await page.reload({waitUntil:'networkidle'});await navigate('Asistencia','Reportar un problema');await assertSafe();
  await setSession(admin.cookie);await page.reload({waitUntil:'networkidle'});await navigate('Asistencia','Reportar un problema');await assertSafe();
  const row=page.locator('.bug-report-list li').filter({hasText:`QA ${run} reporte`});
  await row.getByRole('combobox').selectOption('en_revision');await page.getByRole('status').filter({hasText:'Estado del reporte actualizado'}).waitFor();
  for(const theme of ['dark','light'])for(const viewport of [1440,390]){
    width=viewport;await page.setViewportSize({width,height:1100});await page.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);
    await page.reload({waitUntil:'networkidle'});await navigate('Asistencia','Reportar un problema');await assertSafe();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:`docs/qa/reports-${width}-${theme}.png`,fullPage:true});
  }
  assert.deepEqual(errors,[]);
  const report={result:'PASS',run,crmCreateEditStageNoteTaskReload:true,accountAndVehicleVisible:true,reportsOwnerAdmin:true,reportStatusChanged:true,storedTextNotExecuted:true,widths:[1440,390],themes:['dark','light'],screenshots:8,overflow:false,pageErrors:errors};
  await writeFile('docs/qa/crm-reports-ui-result.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await db.end();}

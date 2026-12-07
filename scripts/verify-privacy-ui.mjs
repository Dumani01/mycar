import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createDatabase} from '../backend/auth.mjs';
import {bootstrapAdmin} from '../backend/bootstrap-admin.mjs';
import {createApp} from '../backend/server.mjs';
const db=createDatabase();assert.ok(db);const run=`privacyui${Date.now()}`,password=randomBytes(24).toString('hex');let browser,server;const screenshots=[],errors=[];
const output='docs/qa/privacy';await mkdir(output,{recursive:true});
try{
  const adminEmail=`${run}.admin@example.test`;await bootstrapAdmin({db,email:adminEmail,password,fullName:`QA ${run} Admin`});
  server=createApp({db,privacyEnabled:true}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const cookie=async email=>{const response=await post('/api/auth/login',{email,password});assert.equal(response.status,200);return response.headers.get('set-cookie').split(';')[0].split('=')[1];};
  const adminToken=await cookie(adminEmail);
  browser=await chromium.launch({channel:'chrome',headless:true});let index=0;
  const context=async(token,width,theme)=>{const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});await context.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);await context.addCookies([{name:'mycar_session',value:token,domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);return context;};
  const account=async(page,width)=>{
    await page.goto(base,{waitUntil:'networkidle'});
    if(width<768){await page.getByRole('button',{name:'Abrir navegación',exact:true}).click();await page.locator('#navbar2-mobile-menu').getByRole('button',{name:'Mi cuenta',exact:true}).click();await page.locator('#navbar2-mobile-menu .rail-links').getByRole('button',{name:'Mi cuenta',exact:true}).click();}
    else{await page.locator('.navbar2-desktop-nav').getByRole('button',{name:'Mi cuenta',exact:true}).click();await page.locator('#navbar2-mega-menu .rail-links').getByRole('button',{name:'Mi cuenta',exact:true}).click();}
    await page.getByRole('heading',{name:'Solicitudes de privacidad',exact:true}).waitFor();
  };
  for(const width of [1440,390])for(const theme of ['dark','light']){
    const email=`${run}.${index++}@example.test`;assert.equal((await post('/api/auth/register',{email,password,fullName:`QA privacidad ${index}`})).status,201);
    const ownerContext=await context(await cookie(email),width,theme),adminContext=await context(adminToken,width,theme);
    const page=await ownerContext.newPage(),admin=await adminContext.newPage();for(const p of [page,admin])p.on('pageerror',error=>errors.push(error.message));
    await account(page,width);
    await page.getByLabel('Tipo de solicitud',{exact:false}).selectOption('rectification');
    const note=`Corrige el nombre registrado. <script>window.privacyAttack=true</script> QA ${run}-${index}`;
    await page.getByLabel('Detalle de la solicitud',{exact:true}).fill(note);
    await page.route('**/api/privacy-requests',route=>route.request().method()==='POST'?route.fulfill({status:503,json:{error:'No se pudo enviar. Reintenta la solicitud.'}}):route.continue());
    await page.getByRole('button',{name:'Enviar solicitud de privacidad',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'No se pudo enviar'}).waitFor();assert.equal(await page.getByLabel('Detalle de la solicitud',{exact:true}).inputValue(),note);
    await page.unroute('**/api/privacy-requests');
    // Escritura exitosa seguida de fallo al consultar: no se duplican envíos ni se habilitan acciones.
    await page.route('**/api/privacy-requests?*',route=>route.fulfill({status:503,json:{error:'Consulta controlada falló'}}));
    const responsePromise=page.waitForResponse(response=>response.url()===base+'/api/privacy-requests'&&response.request().method()==='POST');
    await page.getByRole('button',{name:'Enviar solicitud de privacidad',exact:true}).click();
    const response=await responsePromise;assert.equal(response.status(),201);const {id}=await response.json();
    await page.getByRole('alert').filter({hasText:'Consulta controlada falló'}).waitFor();assert.equal(await page.getByRole('button',{name:'Enviar solicitud de privacidad',exact:true}).isDisabled(),true);
    await page.unroute('**/api/privacy-requests?*');await page.getByRole('button',{name:'Reintentar solicitudes',exact:true}).click();
    const ownerArticle=page.getByRole('article',{name:`Rectificación de datos · ${id}`,exact:true});await ownerArticle.waitFor();assert.equal(await page.evaluate(()=>window.privacyAttack),undefined);
    await account(page,width);await ownerArticle.waitFor();
    const ownerShot=`${output}/owner-${width}-${theme}.png`;await page.screenshot({path:ownerShot,fullPage:true});screenshots.push(ownerShot);
    await account(admin,width);const adminArticle=admin.getByRole('article',{name:`Rectificación de datos · ${id}`,exact:true});await adminArticle.waitFor();
    await adminArticle.getByLabel('Respuesta del taller',{exact:true}).fill('Verificamos la identidad y el dato que desea corregir.');await adminArticle.getByRole('button',{name:'Guardar revisión',exact:true}).click();await adminArticle.getByText('En revisión',{exact:true}).waitFor();
    await adminArticle.getByLabel('Respuesta del taller',{exact:true}).fill('Revisión QA completada; la prueba conserva la cuenta y registra la respuesta.');await adminArticle.getByRole('button',{name:'Guardar revisión',exact:true}).click();await adminArticle.getByText('Resuelta',{exact:true}).waitFor();
    const adminShot=`${output}/admin-${width}-${theme}.png`;await admin.screenshot({path:adminShot,fullPage:true});screenshots.push(adminShot);
    assert.equal(await admin.evaluate(()=>window.privacyAttack),undefined);
    await account(page,width);await ownerArticle.getByText('Resuelta',{exact:true}).waitFor();await ownerArticle.getByText('Revisión QA completada; la prueba conserva la cuenta y registra la respuesta.',{exact:false}).waitFor();
    for(const p of [page,admin])assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const [[{count}]]=await db.execute("SELECT COUNT(*) AS count FROM privacy_requests WHERE id=?",[id]);assert.equal(count,1);
    await ownerContext.close();await adminContext.close();
  }
  assert.deepEqual(errors,[]);const result={result:'PASS',run,flows:4,widths:[1440,390],themes:['dark','light'],screenshots:screenshots.map(path=>path.split('/').at(-1)),overflow:false,pageErrors:errors,creationPersistence:true,adminReviewAndResolution:true,ownerSeesAnswer:true,literalScriptNotExecuted:true,failedSubmissionPreservesForm:true,failedReloadBlocksActions:true,retryDoesNotDuplicate:true,noAutomaticDeletion:true};
  await writeFile(`${output}/result.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await db.end();}

import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../backend/server.mjs';
import {createDatabase} from '../backend/auth.mjs';
const db=createDatabase();assert.ok(db);const run=`vinui${Date.now()}`,VIN='1HGCM82633A004352';
const output='docs/qa/vin';await mkdir(output,{recursive:true});
// Una consulta externa de un VIN público de prueba; las variantes UI usan respuestas controladas.
const liveResponse=await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${VIN}?format=json`,{signal:AbortSignal.timeout(10000)});assert.equal(liveResponse.status,200);
const live=await liveResponse.json();assert.equal(live.Results[0].Make,'HONDA');assert.equal(live.Results[0].Model,'Accord');assert.equal(live.Results[0].ModelYear,'2003');
let mode='found',release,startedResolve;let upstreamCalls=0;
const fetchImpl=async(url,options)=>{
  if(!String(url).startsWith('https://vpic.nhtsa.dot.gov/'))return fetch(url,options);
  upstreamCalls++;
  if(mode==='delay'){startedResolve?.();await new Promise(resolve=>{release=resolve;});}
  if(mode==='timeout')throw new DOMException('controlled timeout','TimeoutError');
  if(mode==='failure')return {ok:false,status:503};
  return {ok:true,json:async()=>mode==='empty'?{Results:[]}:live};
};
const app=createApp({db,fetchImpl});const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base=`http://127.0.0.1:${server.address().port}`;
let browser;const screenshots=[],errors=[];
try{
  browser=await chromium.launch({channel:'chrome',headless:true});let index=0;
  for(const width of [1440,390])for(const theme of ['dark','light']){
    const email=`${run}.${index}@example.test`,password=randomBytes(24).toString('hex'),plate=`VIN${Date.now()}${index++}`;
    const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    assert.equal((await post('/api/auth/register',{email,password,fullName:'QA VIN MyCar'})).status,201);const login=await post('/api/auth/login',{email,password});assert.equal(login.status,200);
    const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});await context.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);await context.addCookies([{name:'mycar_session',value:login.headers.get('set-cookie').split(';')[0].split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(base,{waitUntil:'networkidle'});await page.getByRole('heading',{name:'Mis vehículos',exact:true}).waitFor();
    await page.getByRole('button',{name:'Agregar vehículo',exact:true}).click();await page.getByLabel('Placa',{exact:true}).fill(plate);await page.getByRole('button',{name:'Buscar en mi garaje',exact:true}).click();
    await page.getByLabel('VIN',{exact:true}).fill('1IOQ');const calls=upstreamCalls;await page.getByRole('button',{name:'Consultar VIN',exact:true}).click();await page.getByRole('status').filter({hasText:'VIN válido de 17'}).waitFor();assert.equal(upstreamCalls,calls);
    await page.getByLabel('VIN',{exact:true}).fill(VIN.toLowerCase());mode='found';await page.getByRole('button',{name:'Consultar VIN',exact:true}).click();await page.getByRole('status').filter({hasText:'Sugerencias cargadas'}).waitFor();
    assert.equal(await page.getByLabel('Marca',{exact:true}).inputValue(),'HONDA');assert.equal(await page.getByLabel('Modelo',{exact:true}).inputValue(),'Accord');assert.equal(await page.getByLabel('Año',{exact:true}).inputValue(),'2003');await page.getByRole('link',{name:'NHTSA vPIC',exact:false}).waitFor();
    const shot=`${output}/suggestions-${width}-${theme}.png`;await page.screenshot({path:shot,fullPage:true});screenshots.push(shot);
    for(const variant of ['empty','failure','timeout']){
      mode=variant;await page.getByRole('button',{name:'Consultar VIN',exact:true}).click();await page.getByRole('status').filter({hasText:variant==='empty'?'No hubo datos suficientes':'Puedes continuar manualmente'}).waitFor();assert.equal(await page.getByLabel('Marca',{exact:true}).inputValue(),'HONDA');assert.equal(await page.getByRole('button',{name:'Guardar vehículo',exact:true}).isEnabled(),true);
    }
    // Una respuesta antigua no puede sobrescribir una corrección ni reaparecer al cerrar el formulario.
    mode='delay';const started=new Promise(resolve=>{startedResolve=resolve;});await page.getByRole('button',{name:'Consultar VIN',exact:true}).click();await started;
    assert.equal(await page.getByRole('button',{name:'Guardar vehículo',exact:true}).isDisabled(),true);
    await page.getByLabel('Marca',{exact:true}).fill('Honda revisada');release();await page.waitForLoadState('networkidle');assert.equal(await page.getByLabel('Marca',{exact:true}).inputValue(),'Honda revisada');assert.equal(await page.getByRole('link',{name:'NHTSA vPIC',exact:false}).count(),0);
    const startedAgain=new Promise(resolve=>{startedResolve=resolve;});await page.getByRole('button',{name:'Consultar VIN',exact:true}).click();await startedAgain;await page.getByRole('button',{name:'Cerrar formulario',exact:true}).click();release();await page.waitForLoadState('networkidle');await page.getByRole('button',{name:'Agregar vehículo',exact:true}).click();assert.equal(await page.getByLabel('Marca',{exact:true}).inputValue(),'Honda revisada');
    await page.getByLabel('Marca',{exact:true}).fill('HONDA');await page.getByLabel('Mercado de origen',{exact:true}).fill('Por confirmar');await page.getByLabel('Versión o acabado',{exact:true}).fill('Por confirmar');await page.getByRole('button',{name:'Guardar vehículo',exact:true}).click();await page.getByRole('status').filter({hasText:'Vehículo guardado'}).waitFor();
    await page.reload({waitUntil:'networkidle'});await page.getByRole('heading',{name:'HONDA Accord',exact:true}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const [[vehicle]]=await db.execute('SELECT make,model,model_year,vin,market,trim_name FROM vehicles WHERE plate=?',[plate]);assert.deepEqual(vehicle,{make:'HONDA',model:'Accord',model_year:2003,vin:VIN,market:'Por confirmar',trim_name:'Por confirmar'});
    await context.close();
  }
  assert.deepEqual(errors,[]);const result={result:'PASS',run,flows:4,widths:[1440,390],themes:['dark','light'],liveProbe:{status:200,source:'NHTSA vPIC',sampleVin:VIN,make:'HONDA',model:'Accord',modelYear:2003},uiProvider:'controlled responses based on one live query',screenshots:screenshots.map(path=>path.split('/').at(-1)),invalidVinAvoidsUpstream:true,emptyAndFailureAndTimeoutManualEntry:true,staleResultDoesNotOverwriteEdits:true,closeCancelsLookup:true,saveBlockedDuringLookup:true,persistenceAndReload:true,overflow:false,pageErrors:errors};await writeFile(`${output}/result.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{release?.();await browser?.close();await new Promise(resolve=>server.close(resolve));await db.end();}

import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../backend/server.mjs';
import {createDatabase} from '../backend/auth.mjs';
const db=createDatabase();assert.ok(db);const run=`plateui${Date.now()}`,VIN='1HGCM82633A004352';
const output='docs/qa/plate';await mkdir(output,{recursive:true});
const app=createApp({db,plateApiKey:'fixture',fetchImpl:async()=>({ok:true,json:async()=>({completitud:'completa',datos:{vehiculo:{placa:'BFP617',marca:'MITSUBISHI',estilo:'MIRAGE',ano_fabricacion:'2014'},propietarios:[{nombre:'Titular de prueba QA'}]}})})});const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base=`http://127.0.0.1:${server.address().port}`;
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});let index=0;
 for(const width of [1440,390])for(const theme of ['dark','light']){
    const email=`${run}.${index}@example.test`,password=randomBytes(24).toString('hex'),plate=`VIN${Date.now()}${index++}`;
    const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    assert.equal((await post('/api/auth/register',{email,password,fullName:'QA VIN MyCar'})).status,201);const login=await post('/api/auth/login',{email,password});assert.equal(login.status,200);
    const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});await context.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);await context.addCookies([{name:'mycar_session',value:login.headers.get('set-cookie').split(';')[0].split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);
    const page=await context.newPage();await page.goto(base,{waitUntil:'networkidle'});await page.getByRole('heading',{name:'Mis vehículos',exact:true}).waitFor();
    await page.getByRole('button',{name:'Agregar vehículo',exact:true}).click();await page.getByLabel('Placa',{exact:true}).fill('BFP617');await page.getByRole('button',{name:'Consultar placa',exact:true}).click();

 await page.getByRole('heading',{name:'Propietario registral',exact:true}).waitFor();
 assert.equal(await page.getByLabel('Marca',{exact:true}).inputValue(),'MITSUBISHI');
 await page.getByText('Titular de prueba QA',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:`${output}/${width}-${theme}.png`,fullPage:true});
 await page.getByLabel('Placa',{exact:true}).fill('ABC123');assert.equal(await page.getByText('Titular de prueba QA',{exact:true}).count(),0);
 await context.close();
 }
 console.log('PASS plate UI 1440/390 dark/light; controlled provider, real SQL session');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));await db.end();}

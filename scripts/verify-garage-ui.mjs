import {chromium} from 'playwright';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
// Solo entorno local de desarrollo: crea registros QA y no los elimina.
await mkdir('docs/qa',{recursive:true});
const run=`visual${Date.now()}`,password=randomBytes(24).toString('hex');
const base='http://127.0.0.1:5173';
let cookie='';
async function api(path,body,method='POST'){
  const response=await fetch(base+path,{method,headers:{'content-type':'application/json','x-mycar-request':'same-origin',cookie},body:body?JSON.stringify(body):undefined});
  const data=await response.json();assert.ok(response.ok,`${path}: ${data.error||response.status}`);
  if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return data;
}
await api('/api/auth/register',{email:`${run}@example.test`,password,fullName:`QA ${run}`});
await api('/api/auth/login',{email:`${run}@example.test`,password});
const {vehicle}=await api('/api/vehicles',{make:'Toyota',model:'Corolla',modelYear:2022,plate:run.toUpperCase()});
await api(`/api/vehicles/${vehicle.id}/mileage`,{valueKm:12000});
await api(`/api/vehicles/${vehicle.id}/photo`,{sourceUrl:'https://commons.wikimedia.org/wiki/File:2022_Toyota_Corolla_L_in_Classic_Silver_Metallic,_Front_Right,_03-20-2022.jpg'},'PUT');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const context=await browser.newContext();
  await context.addCookies([{name:'mycar_session',value:cookie.slice(cookie.indexOf('=')+1),domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);
  const page=await context.newPage();
  for(const width of [1440,390])for(const theme of ['dark','light']){
    await page.setViewportSize({width,height:1000});
    await page.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);
    await page.goto(base,{waitUntil:'networkidle'});
    await page.locator('.vehicle-mileage').filter({hasText:/12[.,\s]000/}).waitFor();
    assert.equal(await page.locator('text=Esta sección consulta los datos de tu cuenta en el servidor.').count(),1);
    assert.ok(await page.locator('img').count()>0);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    assert.equal(overflow,false,`${width} ${theme} overflow`);
    await page.locator('.garage-card img').evaluate(image=>image.decode());
    await page.screenshot({path:`docs/qa/garage-${width}-${theme}.png`,fullPage:true});
  }
  await page.reload({waitUntil:'networkidle'});await page.locator('.vehicle-mileage').filter({hasText:/12[.,\s]000/}).waitFor();
  await page.getByLabel('Nueva lectura (km)').fill('13000');
  await page.getByRole('button',{name:'Guardar km',exact:true}).click();
  await page.getByText('Kilometraje guardado en tu cuenta.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Elegir fotografía',exact:true}).click();
  await page.getByRole('button',{name:'Usar esta fotografía',exact:true}).click();
  await page.getByRole('button',{name:'Elegir fotografía',exact:true}).waitFor();
  await page.reload({waitUntil:'networkidle'});
  await page.locator('.vehicle-mileage').filter({hasText:/13[.,\s]000/}).waitFor();
  await page.locator('.garage-card img').evaluate(image=>image.decode());
  console.log(JSON.stringify({run,sessionReload:true,screenshots:4,overflow:false,photoSaved:true,mileageSaved:true,uiPhotoSelection:true,uiMileageUpdate:true}));
}finally{await browser.close();}

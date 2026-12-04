import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createApp} from '../backend/server.mjs';
import {createDatabase} from '../backend/auth.mjs';

// Prueba local con cuenta QA nueva. No usa ni modifica contraseñas personales.
const db=createDatabase();assert.ok(db,'Configura backend/.env.');
const server=createApp({db}).listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const base=`http://127.0.0.1:${server.address().port}`;
const run=`passwordui${Date.now()}`,email=`${run}@example.test`,password=randomBytes(24).toString('hex'),next=randomBytes(24).toString('hex');
let browser;
const post=(path,body,cookie)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:JSON.stringify(body)});
try{
  assert.equal((await post('/api/auth/register',{email,password,fullName:'QA acceso MyCar'})).status,201);
  const login=await post('/api/auth/login',{email,password});assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext();
  await context.addCookies([{name:'mycar_session',value:cookie.split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);
  const page=await context.newPage();await mkdir('docs/qa',{recursive:true});
  const account=async width=>{
    await page.goto(base,{waitUntil:'networkidle'});
    await page.getByText('Sesión de QA acceso MyCar activa.',{exact:false}).waitFor();
    if(width<768){await page.getByRole('button',{name:'Abrir navegación',exact:true}).click();await page.locator('#navbar2-mobile-menu').getByRole('button',{name:'Mi cuenta',exact:true}).click();await page.locator('#navbar2-mobile-menu .rail-links').getByRole('button',{name:'Mi cuenta',exact:true}).click();}
    else{await page.locator('.navbar2-desktop-nav').getByRole('button',{name:'Mi cuenta',exact:true}).click();await page.locator('#navbar2-mega-menu .rail-links').getByRole('button',{name:'Mi cuenta',exact:true}).click();}
    await page.getByRole('heading',{name:'Cambiar contraseña',exact:true}).waitFor();
  };
  for(const width of [1440,390])for(const theme of ['dark','light']){
    await page.setViewportSize({width,height:1000});await page.addInitScript(value=>localStorage.setItem('mycar-theme',value),theme);
    await account(width);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:`docs/qa/password-${width}-${theme}.png`,fullPage:true});
  }
  await page.getByLabel('Contraseña actual',{exact:true}).fill(password);
  await page.getByLabel('Nueva contraseña',{exact:true}).fill(next);
  await page.getByLabel('Confirmar nueva contraseña',{exact:true}).fill('different-password');
  await page.getByRole('button',{name:'Guardar nueva contraseña',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'no coinciden'}).waitFor();
  await page.getByLabel('Confirmar nueva contraseña',{exact:true}).fill(next);
  await page.getByLabel('Contraseña actual',{exact:true}).fill('wrong-password');
  await page.getByRole('button',{name:'Guardar nueva contraseña',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'actual no es correcta'}).waitFor();
  assert.equal(await page.getByLabel('Nueva contraseña',{exact:true}).inputValue(),next);
  await page.getByLabel('Contraseña actual',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Guardar nueva contraseña',exact:true}).click();
  await page.getByRole('heading',{name:'Bienvenido a MyCar',exact:true}).waitFor();
  assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie}})).status,401);
  assert.equal((await post('/api/auth/login',{email,password})).status,401);
  await page.getByLabel('Correo electrónico',{exact:true}).fill(email);
  await page.getByLabel('Contraseña',{exact:true}).fill(next);
  await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();
  await page.getByRole('heading',{name:'Mis vehículos',exact:true}).waitFor();
  console.log(JSON.stringify({result:'PASS',run,themes:2,widths:[1440,390],screenshots:4,overflow:false,mismatchHandled:true,incorrectCurrentHandled:true,formPreservedOnError:true,oldSessionRejected:true,newLoginFromUi:true}));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));await db.end();}

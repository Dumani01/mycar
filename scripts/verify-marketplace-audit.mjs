import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {chromium} from 'playwright';
import {createDatabase} from '../backend/auth.mjs';
import {createApp} from '../backend/server.mjs';
const db=createDatabase(),run=`marketaudit${Date.now()}`,password=randomBytes(24).toString('hex'),out='docs/qa/marketplace-audit';await mkdir(out,{recursive:true});let server,browser,photoQueries=0;const errors=[],shots=[];
const measured={execute:async(sql,args)=>{if(sql.includes('FROM marketplace_photos WHERE listing_id IN'))photoQueries++;return db.execute(sql,args);},getConnection:()=>db.getConnection()};
try{
 server=createApp({db:measured,marketplaceEnabled:true}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}`;
 const post=(path,body)=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-mycar-request':'same-origin'},body:JSON.stringify(body)});
 const email=`${run}@example.test`;assert.equal((await post('/api/auth/register',{email,password,fullName:'QA Marketplace audit'})).status,201);const login=await post('/api/auth/login',{email,password}),cookie=login.headers.get('set-cookie').split(';')[0],user=(await login.json()).user;
 const ids=[];const connection=await db.getConnection();
 try{await connection.beginTransaction();for(let i=0;i<105;i++){
   const vehicle=randomUUID(),id=randomUUID();ids.push(id);
   await connection.execute('INSERT INTO vehicles (id,owner_id,make,model,model_year,plate) VALUES (?,?,?,?,?,?)',[vehicle,user.id,'QA','Audit',2022,`QA${Date.now()}${i}`]);
   await connection.execute("INSERT INTO marketplace_listings (id,seller_id,vehicle_id,client_key,input_sha256,status,title,description,price,currency_code,location_label,contact_kind,contact_value,make,model,model_year,created_at,updated_at) VALUES (?,?,?,?,?,'withdrawn',?,?,100,'CRC','QA','email','qa@example.test','QA','Audit',2022,'2026-12-01 00:00:00.000','2026-12-01 00:00:00.000')",[id,user.id,vehicle,randomUUID(),'a'.repeat(64),`QA audit ${i}`,`Prueba ${run}; sin venta real.`]);
 }const image=await sharp({create:{width:8,height:8,channels:3,background:'#e3af35'}}).webp().toBuffer();for(const position of [6,2])await connection.execute('INSERT INTO marketplace_photos (id,listing_id,position_no,image_data,content_sha256,width_px,height_px,created_at) VALUES (?,?,?,?,?,8,8,UTC_TIMESTAMP(3))',[randomUUID(),ids.slice().sort().reverse()[0],position,image,'b'.repeat(64)]);await connection.commit();}catch(e){await connection.rollback();throw e;}finally{connection.release();}
 const get=async(path,expected=200)=>{const r=await fetch(base+path,{headers:{cookie}});assert.equal(r.status,expected);return r.json();};
 const found=[],counts=[];let next=0;
 do{const before=photoQueries,data=await get(`/api/marketplace/mine?offset=${next}&limit=24`);counts.push(photoQueries-before);if(next===0)assert.deepEqual(data.listings[0].photos.map(p=>p.position),[2,6]);found.push(...data.listings.map(l=>l.id));next=data.nextOffset;}while(next!==null);
 assert.deepEqual(found,ids.slice().sort().reverse());assert.equal(new Set(found).size,105);assert.deepEqual(counts,[1,1,1,1,1]);assert.equal((await get('/api/marketplace/mine?offset=105')).nextOffset,null);await get('/api/marketplace/mine?limit=101',400);
 browser=await chromium.launch({channel:'chrome',headless:true});
 for(const width of [1440,390])for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});await context.addInitScript(t=>localStorage.setItem('mycar-theme',t),theme);await context.addCookies([{name:'mycar_session',value:cookie.split('=')[1],domain:'127.0.0.1',path:'/api',httpOnly:true,sameSite:'Strict'}]);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  let garageFails=false,mineFails=false,laterFails=false,laterRequests=0;
  await page.route('**/api/vehicles',r=>garageFails?r.fulfill({status:503,json:{error:'Fallo QA del garaje'}}):r.continue());
  await page.route('**/api/marketplace/mine?*',async r=>{const offset=Number(new URL(r.request().url()).searchParams.get('offset'));if(offset)laterRequests++;if(mineFails||offset&&laterFails)return r.fulfill({status:503,json:{error:'Fallo QA de publicaciones'}});await r.continue();});
  const open=async()=>{await page.goto(base,{waitUntil:'networkidle'});if(width<981){await page.getByRole('button',{name:'Abrir navegación',exact:true}).click();await page.locator('#navbar2-mobile-menu').getByRole('button',{name:'Marketplace',exact:true}).click();}else await page.locator('.navbar2-desktop-nav').getByRole('button',{name:'Marketplace',exact:true}).click();await page.getByRole('button',{name:'Mis publicaciones',exact:true}).click();};
  garageFails=true;await open();await page.locator('.market-owned').first().waitFor();assert.equal(await page.locator('.market-owned').count(),24);await page.getByRole('alert').filter({hasText:'Fallo QA del garaje'}).waitFor();assert.equal(await page.getByRole('button',{name:'Vender mi vehículo',exact:true}).isDisabled(),true);
  laterFails=true;await page.getByRole('button',{name:'Cargar más publicaciones',exact:true}).dblclick();await page.getByRole('alert').filter({hasText:'Fallo QA de publicaciones'}).waitFor();assert.equal(laterRequests,1);assert.equal(await page.locator('.market-owned').count(),24);
  const shot=`${out}/retry-${width}-${theme}.png`;await page.getByRole('button',{name:'Reintentar publicaciones',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:shot});shots.push(shot);
  laterFails=false;await page.getByRole('button',{name:'Reintentar publicaciones',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.market-owned').length===48);
  while(await page.getByRole('button',{name:'Cargar más publicaciones',exact:true}).count()){const button=page.getByRole('button',{name:'Cargar más publicaciones',exact:true});await button.click();await page.getByRole('status').filter({hasText:'Consultando tus publicaciones'}).waitFor({state:'hidden'});}
  assert.equal(await page.locator('.market-owned').count(),105);
  garageFails=false;await page.getByRole('button',{name:'Reintentar garaje',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.market-heading button')?.disabled);assert.equal(await page.locator('.market-owned').count(),105);
  mineFails=true;await open();await page.getByRole('alert').filter({hasText:'Fallo QA de publicaciones'}).waitFor();await page.getByRole('button',{name:'Vender mi vehículo',exact:true}).click();await page.locator('.market-listing-form select').first().waitFor();assert.equal(await page.getByRole('button',{name:'Guardar borrador',exact:true}).isEnabled(),true);
  mineFails=false;await page.getByRole('button',{name:'Reintentar publicaciones',exact:true}).click();await page.locator('.market-owned').first().waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await context.close();
 }
 assert.deepEqual(errors,[]);const report={result:'PASS',run,records:105,tiedTimestamps:true,photoQueriesPerPage:counts,paginationNoDuplicates:true,lastPage:true,garageFailureIndependent:true,mineFailureIndependent:true,laterFailurePreservesList:true,duplicateRequestsBlocked:true,widths:[1440,390],themes:['dark','light'],shots,errors};await writeFile(`${out}/result.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await db.end();}

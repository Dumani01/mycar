import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import {installHaciendaRoutes} from '../backend/hacienda.mjs';

const contributor={nombre:'ESTADO-MINISTERIO DE HACIENDA',tipoIdentificacion:'02',regimen:{codigo:0,descripcion:'No tiene'},situacion:{moroso:'NO',omiso:'NO',estado:'Inscrito',administracionTributaria:'San José'},actividades:[]};
const exchange={venta:{fecha:'2026-12-10',valor:446.62},compra:{fecha:'2026-12-10',valor:440.96}};

async function harness(fetchImpl,now=Date.now){
  const app=express();app.use(express.json());
  const authenticate=(req,_res,next)=>{req.user={id:req.get('x-user')||'hacienda-test-admin',roles:[req.get('x-role')||'administrador']};next();};
  installHaciendaRoutes(app,{authenticate,fetchImpl,now});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  return {base:`http://127.0.0.1:${server.address().port}`,close:()=>new Promise(resolve=>server.close(resolve))};
}
const jsonResponse=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
const lookupRequest=(base,identification='2100042005',headers={})=>fetch(`${base}/api/integrations/hacienda/contributors/lookup`,{method:'POST',headers:{'content-type':'application/json','x-mycar-request':'same-origin',...headers},body:JSON.stringify({identification})});

test('Hacienda protege las rutas y valida la identificación antes de consultar',async()=>{
  let calls=0;const app=await harness(async()=>{calls++;return jsonResponse(contributor);});
  try{
    assert.equal((await fetch(`${app.base}/api/integrations/hacienda/exchange-rate`,{headers:{'x-role':'propietario'}})).status,403);
    assert.equal((await lookupRequest(app.base,'2100042005',{'x-role':'mecanico'})).status,403);
    assert.equal((await fetch(`${app.base}/api/integrations/hacienda/contributors/lookup`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({identification:'2100042005'})})).status,403);
    const invalid=await lookupRequest(app.base,'123ABC');assert.equal(invalid.status,400);
    assert.equal(calls,0);
  }finally{await app.close();}
});

test('consulta contribuyente normaliza, filtra campos y reutiliza la caché',async()=>{
  const seen=[];const app=await harness(async url=>{seen.push(new URL(url).toString());return jsonResponse({...contributor,secret:'no debe salir'});});
  try{
    const first=await lookupRequest(app.base,'2100-0420-05');assert.equal(first.status,200);
    const result=await first.json();assert.equal(result.identification,'2100042005');assert.equal(result.name,contributor.nombre);assert.equal('secret' in result,false);assert.equal(result.cached,undefined);
    const second=await lookupRequest(app.base,'2100042005');assert.equal(second.status,200);assert.equal((await second.json()).cached,true);
    assert.equal(seen.length,1);assert.equal(new URL(seen[0]).searchParams.get('identificacion'),'2100042005');
  }finally{await app.close();}
});

test('tipo de cambio conserva compra y venta, cachea y señala último dato si falla Hacienda',async()=>{
  let clock=Date.now(),calls=0;const app=await harness(async()=>{calls++;if(calls>1)throw new Error('offline simulado');return jsonResponse(exchange);},()=>clock);
  try{
    const first=await fetch(`${app.base}/api/integrations/hacienda/exchange-rate`);assert.equal(first.status,200);
    const data=await first.json();assert.equal(data.buy.value,440.96);assert.equal(data.sell.value,446.62);assert.equal(data.source,'Ministerio de Hacienda de Costa Rica');
    const cached=await fetch(`${app.base}/api/integrations/hacienda/exchange-rate`);assert.equal((await cached.json()).cached,true);assert.equal(calls,1);
    clock+=6*60*60*1000+1;
    const stale=await fetch(`${app.base}/api/integrations/hacienda/exchange-rate`);const staleData=await stale.json();assert.equal(stale.status,200);assert.equal(staleData.stale,true);assert.equal(staleData.buy.value,440.96);assert.equal(calls,2);
  }finally{await app.close();}
});

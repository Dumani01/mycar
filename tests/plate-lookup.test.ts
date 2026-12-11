import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lookupPlate,normalizePlate,installPlateRoutes} from '../backend/plate-lookup.mjs';
import express from 'express';

test('plate adapter keeps only owner names, attributes source and uses a private header',async()=>{
  const result=await lookupPlate(normalizePlate(' bfp-617 '),{apiKey:'private-fixture',fetchImpl:async(url,options)=>{
    assert.equal(url,'https://rnp.egobytes.com/api/v1/vehiculos/placa/BFP617');
    assert.equal(options.headers['X-API-Key'],'private-fixture');
    return {ok:true,json:async()=>({completitud:'completa',datos:{vehiculo:{placa:'BFP617',marca:'MITSUBISHI',estilo:'MIRAGE',ano_fabricacion:'2014'},propietarios:[{nombre:'Persona de prueba',numero_identificacion:'PRIVATE-ID',direccion:'PRIVATE-ADDRESS'}]}})};
  }});
  assert.deepEqual(result.owners,['Persona de prueba']);
  assert.equal(result.suggestions.modelYear,2014);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE-ID|PRIVATE-ADDRESS|private-fixture/);
});
test('missing configuration, invalid plates, mismatch and absent owners stay honest',async()=>{
  await assert.rejects(lookupPlate('BFP617'),{status:503});
  let demoCalls=0;
  const demo=await lookupPlate('DEMO001',{apiKey:'key',fetchImpl:async url=>{
    demoCalls++;
    if(url.endsWith('/historial'))return {ok:true,json:async()=>({cobrada:false,datos:{traspasos:[]}})};
    return {ok:true,json:async()=>({sandbox:true,cobrada:false,completitud:'completa',datos:{vehiculo:{placa:'DEMO001'},propietarios:[]}})};
  }});
  assert.equal(demo.sandbox,true);assert.equal(demo.chargedQueries,0);assert.equal(demoCalls,2);
  await assert.rejects(lookupPlate('../bad',{apiKey:'key'}),{status:400});
  await assert.rejects(lookupPlate('BFP617',{apiKey:'key',fetchImpl:async()=>({ok:true,json:async()=>({datos:{vehiculo:{placa:'ABC123'}}})})}),{status:502});
  const result=await lookupPlate('BFP617',{apiKey:'key',fetchImpl:async()=>({ok:true,json:async()=>({completitud:'parcial',datos:{vehiculo:{placa:'BFP617'},propietarios:[{nombre:null}]}})})});
  assert.deepEqual(result.owners,[]);assert.equal(result.partial,true);
});
test('route rejects anonymous, wrong roles and missing request header; limits repeated queries',async()=>{
  const app=express();app.use(express.json());
  installPlateRoutes(app,{authenticate:(req,res,next)=>{if(!req.get('test-role'))return res.sendStatus(401);req.user={id:'fixture',roles:[req.get('test-role')]};next();}});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const url=`http://127.0.0.1:${server.address().port}/api/plates/lookup`;
  const request=headers=>fetch(url,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({plate:'BFP617'})});
  try{
    assert.equal((await request({})).status,401);
    assert.equal((await request({'test-role':'administrador'})).status,403);
    assert.equal((await request({'test-role':'propietario'})).status,403);
    for(let i=0;i<10;i++)assert.equal((await request({'test-role':'propietario','x-mycar-request':'same-origin'})).status,503);
    assert.equal((await request({'test-role':'propietario','x-mycar-request':'same-origin'})).status,429);
  }finally{await new Promise(resolve=>server.close(resolve));}
});

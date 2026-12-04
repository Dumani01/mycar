import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import {installVehicleRoutes} from '../backend/vehicles.mjs';
import {resolveCommonsPhoto} from '../backend/vehicle-photos.mjs';

const sourceUrl='https://commons.wikimedia.org/wiki/File:Toyota_Corolla.jpg';
const metadata={mime:'image/jpeg',thumburl:'https://upload.wikimedia.org/example.jpg',descriptionurl:sourceUrl,extmetadata:{Artist:{value:'<b>Autor</b>'},LicenseShortName:{value:'CC BY-SA 4.0'}}};
const upstream=async()=>new Response(JSON.stringify({query:{pages:{1:{imageinfo:[metadata]}}}}));

test('foto se verifica en Commons sin aceptar URL de descarga arbitraria',async()=>{
  let contacted=false;
  await assert.rejects(resolveCommonsPhoto('http://127.0.0.1/private',{fetchImpl:async()=>{contacted=true;return upstream();}}),/Wikimedia/);
  assert.equal(contacted,false);
  const photo=await resolveCommonsPhoto(sourceUrl,{fetchImpl:upstream});
  assert.equal(photo.photoAuthor,'Autor');assert.equal(photo.photoLicense,'CC BY-SA 4.0');
  await assert.rejects(resolveCommonsPhoto(sourceUrl,{fetchImpl:async()=>new Response(JSON.stringify({query:{pages:{1:{imageinfo:[{...metadata,extmetadata:{Artist:{value:'Autor'},LicenseShortName:{value:'All rights reserved'}}}]}}}}))}),/licencia/);
});

test('solo el propietario guarda créditos comprobados por el servidor',async()=>{
  let saved=null,calls=0;
  const db={execute:async(sql,params)=>{if(sql.startsWith('SELECT id FROM vehicles'))return [params[1]==='ana'?[{id:'car'}]:[],[]];if(sql.startsWith('UPDATE vehicles SET photo_url')){saved=params;return [{affectedRows:1},[]];}throw Error(sql);}};
  const app=express();app.use(express.json());
  installVehicleRoutes(app,{db,authenticate:(req,_res,next)=>{req.user={id:req.get('x-user'),roles:['propietario']};next();},fetchImpl:async()=>{calls++;return upstream();}});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const put=user=>fetch(base+'/api/vehicles/car/photo',{method:'PUT',headers:{'content-type':'application/json','x-user':user},body:JSON.stringify({sourceUrl,photoAuthor:'Crédito inventado'})});
  try{
    assert.equal((await put('bea')).status,404);assert.equal(calls,0);
    const response=await put('ana');assert.equal(response.status,200);
    assert.equal((await response.json()).photo.photoAuthor,'Autor');assert.equal(saved[1],'Autor');assert.equal(saved.at(-1),'ana');
  }finally{server.close();}
});

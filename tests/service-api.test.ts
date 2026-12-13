import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import {installServiceRoutes} from '../backend/services.mjs';

test('el catálogo exige administrador, duración válida y precios independientes por moneda',async()=>{
  const catalog=[
    {id:'qa-upper',code:'QA1796402000967',name:'QA qa1796402000967 inspección',category:'servicio',estimatedMinutes:60,isActive:1},
    {id:'qa-lower',code:'qa1796407716538',name:'qa1796407716538 revisión',category:'servicio',estimatedMinutes:60,isActive:1},
  ];const prices=[];
  const connection={beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},execute:async(sql,params)=>{
    if(sql.startsWith('INSERT INTO service_catalog')){catalog.push({id:params[0],code:params[1],name:params[2],category:params[3],estimatedMinutes:params[5]});return [[],[]];}
    if(sql.startsWith('INSERT INTO service_prices')){prices.push({serviceId:params[0],currency:params[1],price:params[2]});return [[],[]];}
    throw new Error(`Unexpected SQL: ${sql}`);
  }};
  const db={getConnection:async()=>connection,execute:async(sql)=>{
    const safeQuery=sql.includes("UPPER(COALESCE(s.code,'')) NOT LIKE 'QA%'")&&sql.includes("UPPER(COALESCE(s.name,'')) NOT LIKE 'QA %'");
    const visible=safeQuery?catalog.filter(item=>!item.code.toUpperCase().startsWith('QA')&&!item.name.toUpperCase().startsWith('QA ')):catalog;
    return [visible.map(item=>({...item,priceCRC:prices.find(price=>price.serviceId===item.id&&price.currency==='CRC')?.price||null,priceUSD:prices.find(price=>price.serviceId===item.id&&price.currency==='USD')?.price||null})),[]];
  }};
  const app=express();app.use(express.json());
  const authenticate=(req,_res,next)=>{req.user={id:'test',roles:[req.get('x-role')||'propietario']};next();};
  installServiceRoutes(app,{db,authenticate});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(body,role='administrador')=>fetch(base+'/api/services',{method:'POST',headers:{'content-type':'application/json','x-role':role},body:JSON.stringify(body)});
  try{
    const service={code:'ACEITE',name:'Cambio de aceite',estimatedMinutes:60,priceCRC:'25000.00',priceUSD:'48.00'};
    assert.equal((await post(service,'propietario')).status,403);
    assert.equal((await post({...service,estimatedMinutes:0})).status,400);
    assert.equal((await post({...service,priceCRC:'25,000'})).status,400);
    assert.equal((await post({...service,priceUSD:'48.001'})).status,400);
    const response=await post(service);
    assert.equal(response.status,201);
    assert.deepEqual(prices.map(item=>[item.currency,item.price]),[['CRC','25000.00'],['USD','48.00']]);
    const listed=await fetch(base+'/api/services',{headers:{'x-role':'propietario'}});
    const listedServices=(await listed.json()).services;
    assert.equal(listedServices[0].priceCRC,'25000.00');
    assert.equal(listedServices.some(item=>item.name.toUpperCase().startsWith('QA ')),false);
    assert.equal(listedServices.some(item=>item.code.toUpperCase().startsWith('QA')),false);
  }finally{server.close();}
});

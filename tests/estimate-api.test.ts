import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import {calculateEstimate,installEstimateRoutes} from '../backend/estimates.mjs';

test('el cálculo monetario usa céntimos exactos por partida',()=>{
  const result=calculateEstimate([{quantity:3,unitPrice:'0.33'},{quantity:1,unitPrice:'0.01'}]);
  assert.deepEqual({subtotal:result.subtotal,vat:result.vat,total:result.total},{subtotal:'1.00',vat:'0.13',total:'1.13'});
});

test('propuesta versionada, IVA, rechazo con cambios y permisos del propietario',async()=>{
  const requests=[{id:'request-1',status:'confirmed',requesterId:'ana'}];
  const catalog=[{id:'part',name:'Filtro',category:'repuesto',unitPrice:'100.00'},{id:'labor',name:'Mano de obra',category:'mano_obra',unitPrice:'50.00'}];
  const estimates=[];const lines=[];
  const execute=async(sql,params=[])=>{
    if(sql.startsWith('SELECT id,status FROM service_requests'))return [requests.filter(item=>item.id===params[0]),[]];
    if(sql.startsWith('SELECT id,status,version_no'))return [estimates.filter(item=>item.requestId===params[0]).sort((a,b)=>b.versionNo-a.versionNo).slice(0,1).map(item=>({id:item.id,status:item.status,versionNo:item.versionNo,validUntil:item.validUntil})),[]];
    if(sql.startsWith('SELECT s.id,s.name,s.category'))return [params[0]==='CRC'?catalog.filter(item=>item.id===params[1]):[],[]];
    if(sql.startsWith('INSERT INTO estimates')){estimates.push({id:params[0],requestId:params[1],versionNo:params[2],currency:params[3],status:'sent',validUntil:params[5]});return [[],[]];}
    if(sql.startsWith('INSERT INTO estimate_lines')){lines.push({estimateId:params[1],serviceId:params[2],description:params[4],category:params[5],quantity:params[6],unitPrice:params[7]});return [[],[]];}
    if(sql.startsWith("UPDATE estimates SET status='superseded'")){estimates.find(item=>item.id===params[0]).status='superseded';return [[],[]];}
    if(sql.startsWith('SELECT e.id,e.status,e.valid_until')){const item=estimates.find(item=>item.id===params[0]);return [item?[{id:item.id,status:item.status,validUntil:item.validUntil,requesterId:'ana'}]:[],[]];}
    if(sql.startsWith('UPDATE estimates SET status=?')){const item=estimates.find(item=>item.id===params[3]);item.status=params[0];item.ownerNote=params[2];return [[],[]];}
    if(sql.startsWith('SELECT requester_id AS requesterId'))return [requests.filter(item=>item.id===params[0]).map(item=>({requesterId:item.requesterId})),[]];
    if(sql.startsWith('SELECT id,version_no AS versionNo'))return [estimates.filter(item=>item.requestId===params[0]).map(item=>({id:item.id,versionNo:item.versionNo,currency:item.currency,status:item.status,validUntil:item.validUntil,ownerNote:item.ownerNote||null})),[]];
    if(sql.startsWith('SELECT service_id AS serviceId'))return [lines.filter(item=>item.estimateId===params[0]),[]];
    throw new Error(`Unexpected SQL: ${sql}`);
  };
  const connection={execute,beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{}};
  const db={execute,getConnection:async()=>connection};
  const app=express();app.use(express.json());
  const authenticate=(req,_res,next)=>{req.user={id:req.get('x-user')||'ana',roles:[req.get('x-role')||'propietario']};next();};
  installEstimateRoutes(app,{db,authenticate});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const proposal={currency:'CRC',lines:[{serviceId:'part',quantity:2},{serviceId:'labor',quantity:1}]};
  const post=(path,body,user='admin',role='administrador')=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-user':user,'x-role':role},body:JSON.stringify(body)});
  try{
    assert.equal((await post('/api/requests/request-1/estimates',proposal,'ana','propietario')).status,403);
    assert.equal((await post('/api/requests/request-1/estimates',{...proposal,currency:'USD'})).status,422);
    let response=await post('/api/requests/request-1/estimates',proposal);
    assert.equal(response.status,201);
    const first=(await response.json()).estimate;
    assert.deepEqual({subtotal:first.subtotal,vat:first.vat,total:first.total},{subtotal:'250.00',vat:'32.50',total:'282.50'});
    assert.equal(first.versionNo,1);
    assert.equal((await post('/api/requests/request-1/estimates',proposal)).status,409);
    assert.equal((await post(`/api/estimates/${first.id}/decision`,{decision:'approved'},'bea','propietario')).status,404);
    response=await post(`/api/estimates/${first.id}/decision`,{decision:'rejected',note:'Revisar precio del filtro'},'ana','propietario');
    assert.equal(response.status,200);
    response=await post('/api/requests/request-1/estimates',proposal);
    assert.equal(response.status,201);
    const second=(await response.json()).estimate;
    assert.equal(second.versionNo,2);
    response=await fetch(base+'/api/requests/request-1/estimates',{headers:{'x-user':'ana','x-role':'propietario'}});
    const listed=(await response.json()).estimates;
    assert.equal(listed.length,2);
    assert.equal(listed[0].total,'282.50');
    assert.equal((await post(`/api/estimates/${second.id}/decision`,{decision:'approved'},'ana','propietario')).status,200);
    assert.equal((await post(`/api/estimates/${second.id}/decision`,{decision:'approved'},'ana','propietario')).status,409);
    assert.equal((await post('/api/requests/request-1/estimates',proposal)).status,409);
  }finally{server.close();}
});

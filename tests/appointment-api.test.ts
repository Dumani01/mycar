import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import {installAppointmentRoutes} from '../backend/appointments.mjs';

function bookingDatabase(){
  const requests=[];
  const appointments=[];
  const changes=[];
  let beforeExecute=async()=>{},snapshot;
  const service={id:'oil',name:'Cambio de aceite',estimatedMinutes:60};
  const utc=value=>new Date(String(value).replace(' ','T')+'Z');
  const connection={
    beginTransaction:async()=>{snapshot=structuredClone({requests,appointments,changes});},commit:async()=>{snapshot=undefined;},rollback:async()=>{if(snapshot){requests.splice(0,requests.length,...snapshot.requests);appointments.splice(0,appointments.length,...snapshot.appointments);changes.splice(0,changes.length,...snapshot.changes);snapshot=undefined;}},release:()=>{},
    execute:async(sql,params=[])=>{
      await beforeExecute(sql,params);
      if(sql.includes('GET_LOCK'))return [[{acquired:1}],[]];
      if(sql.includes('RELEASE_LOCK'))return [[{released:1}],[]];
      if(sql.startsWith('SELECT id FROM vehicles'))return [params[0]===`car-${params[1]}`?[{id:params[0]}]:[],[]];
      if(sql.startsWith('SELECT id,name,estimated_minutes'))return [params[0]===service.id?[service]:[],[]];
      if(sql.startsWith('SELECT id FROM appointments')){
        const [exclude,,end,start]=params;
        return [appointments.filter(a=>a.id!==exclude&&(a.status==='confirmed'||a.status==='proposed'&&utc(a.expiresAt)>new Date())&&utc(a.scheduledAt)<utc(end)&&utc(a.scheduledAt).getTime()+a.estimatedMinutes*60000>utc(start).getTime()).slice(0,1),[]];
      }
      if(sql.startsWith('INSERT INTO service_requests')){requests.push({id:params[0],requesterId:params[1],vehicleId:params[2],subject:params[4],status:params[7]});return [[],[]];}
      if(sql.startsWith('INSERT INTO appointments')){appointments.push({id:params[0],requestId:params[1],versionNo:params[2],scheduledAt:params[3],estimatedMinutes:params[4],expiresAt:params[5],status:params[6]});return [[],[]];}
      if(sql.includes('FROM service_requests r JOIN appointments a')){
        const request=requests.find(r=>r.id===params[0]);const appointment=appointments.filter(a=>a.requestId===request?.id).sort((a,b)=>b.versionNo-a.versionNo)[0];
        return [request?[{id:request.id,requesterId:request.requesterId,requestStatus:request.status,appointmentId:appointment.id,versionNo:appointment.versionNo,appointmentStatus:appointment.status,scheduledAt:appointment.scheduledAt,estimatedMinutes:appointment.estimatedMinutes,expiresAt:appointment.expiresAt}]:[],[]];
      }
      if(sql.includes('FROM appointment_changes'))return [changes.filter(change=>sql.includes('WHERE request_id=')?change.requestId===params[0]&&change.status==='pending':change.id===params[0]),[]];
      if(sql.startsWith('SELECT id FROM estimates')||sql.startsWith('SELECT w.id FROM work_orders'))return [[],[]];
      if(sql.startsWith("UPDATE appointments SET status='superseded'")){appointments.find(a=>a.id===params[0]).status='superseded';return [[],[]];}
      if(sql.startsWith('UPDATE appointments')){const appointment=appointments.find(a=>a.id===params[1]);appointment.status='confirmed';appointment.expiresAt=null;return [[],[]];}
      if(sql.startsWith('UPDATE service_requests')){requests.find(r=>r.id===params[0]).status='confirmed';return [[],[]];}
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
  return {getConnection:async()=>connection,execute:connection.execute,appointments,requests,changes,setBeforeExecute(handler){beforeExecute=handler;}};
}

test('el selector de citas excluye fixtures QA aunque sigan activos en la base',async()=>{
  const allServices=[
    {id:'normal',name:'Cambio de aceite y filtro',code:'CAMBIO-ACEITE',is_active:1,category:'servicio',estimatedMinutes:60},
    {id:'qa-name',name:'QA qa1796402000967 inspección',code:'qa1796402000967',is_active:1,category:'servicio',estimatedMinutes:60},
    {id:'qa-code',name:'Revisión de prueba',code:'QA1796407716538',is_active:1,category:'servicio',estimatedMinutes:60},
    {id:'inactive',name:'Servicio inactivo',code:'ANTIGUO',is_active:0,category:'servicio',estimatedMinutes:60},
  ];
  let query='';
  const db={execute:async(sql)=>{
    query=sql;
    const hasQaFilters=sql.includes("UPPER(COALESCE(code,'')) NOT LIKE 'QA%'")&&sql.includes("UPPER(COALESCE(name,'')) NOT LIKE 'QA %'");
    const services=allServices.filter(item=>item.is_active===1&&item.category==='servicio'&&item.estimatedMinutes>0&&(!hasQaFilters||(!item.code.toUpperCase().startsWith('QA')&&!item.name.toUpperCase().startsWith('QA '))));
    return [services,[]];
  }};
  const app=express();
  const authenticate=(req,_res,next)=>{req.user={id:'owner',roles:['propietario']};next();};
  installAppointmentRoutes(app,{db,authenticate});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try{
    const response=await fetch(`http://127.0.0.1:${server.address().port}/api/services/bookable`);
    assert.equal(response.status,200);
    const listed=(await response.json()).services;
    assert.deepEqual(listed.map(item=>item.id),['normal']);
    assert.match(query,/UPPER\(COALESCE\(code,''\)\) NOT LIKE 'QA%'/);
    assert.match(query,/UPPER\(COALESCE\(name,''\)\) NOT LIKE 'QA %'/);
  }finally{server.close();}
});

test('la reserva ocupa el único puesto, respeta duración y solo el administrador confirma',async()=>{
  const db=bookingDatabase();
  const app=express();app.use(express.json());
  const authenticate=(req,_res,next)=>{req.user={id:req.get('x-user')||'a',roles:[req.get('x-role')||'propietario']};next();};
  installAppointmentRoutes(app,{db,authenticate});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const start=new Date(Date.now()+72*3600000);start.setUTCHours(15,0,0,0);
  const book=(user,time)=>fetch(base+'/api/requests',{method:'POST',headers:{'content-type':'application/json','x-user':user},body:JSON.stringify({vehicleId:`car-${user}`,serviceId:'oil',scheduledAt:time.toISOString(),description:'Necesito cambiar aceite'})});
  try{
    const impossible=`${new Date().getUTCFullYear()+1}-02-30T09:00:00Z`;
    assert.equal((await fetch(base+'/api/requests',{method:'POST',headers:{'content-type':'application/json','x-user':'a'},body:JSON.stringify({vehicleId:'car-a',serviceId:'oil',scheduledAt:impossible,description:'Fecha imposible de prueba'})})).status,400);
    let response=await book('a',start);assert.equal(response.status,201);
    const first=(await response.json()).request;
    assert.equal(first.estimatedMinutes,60);
    assert.equal(new Date(first.expiresAt).getTime()>Date.now()+23*3600000,true);
    assert.equal((await book('b',new Date(start.getTime()+30*60000))).status,409);
    assert.equal((await book('b',new Date(start.getTime()+60*60000))).status,201);
    assert.equal((await fetch(`${base}/api/requests/${first.id}/confirm`,{method:'POST',headers:{'x-user':'a'}})).status,403);
    assert.equal((await fetch(`${base}/api/requests/${first.id}/confirm`,{method:'POST',headers:{'x-role':'administrador','x-user':'admin'}})).status,200);
    assert.equal((await fetch(`${base}/api/requests/${first.id}/confirm`,{method:'POST',headers:{'x-role':'administrador','x-user':'admin'}})).status,409);
    db.appointments[1].expiresAt='2000-01-01 00:00:00.000';
    const last=await book('a',new Date(start.getTime()+60*60000));assert.equal(last.status,201);
    const lastId=(await last.json()).request.id;
    db.appointments[2].scheduledAt='2000-01-01 00:00:00.000';
    assert.equal((await fetch(`${base}/api/requests/${lastId}/confirm`,{method:'POST',headers:{'x-role':'administrador','x-user':'admin'}})).status,409);
  }finally{server.close();}
});

test('una fecha que vence esperando el bloqueo o las consultas no se reserva',async t=>{
  const baseline=Date.parse('2030-01-01T12:00:00Z');let clock=baseline;
  t.mock.method(Date,'now',()=>clock);
  const db=bookingDatabase();
  const app=express();app.use(express.json());
  installAppointmentRoutes(app,{db,authenticate:(req,_res,next)=>{req.user={id:'a',roles:['propietario']};next();}});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const book=()=>fetch(base+'/api/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({vehicleId:'car-a',serviceId:'oil',scheduledAt:new Date(baseline+1000).toISOString(),description:'Reserva con reloj controlado'})});
  try{
    for(const delayed of ['GET_LOCK','SELECT id FROM appointments','INSERT INTO service_requests']){
      clock=baseline;db.setBeforeExecute(sql=>{if(sql.includes(delayed))clock+=2000;});
      assert.equal((await book()).status,409,`La fecha vencida en ${delayed} debe rechazarse.`);
      assert.equal(db.appointments.length,0);assert.equal(db.requests.length,0);
    }
  }finally{server.close();}
});

test('confirmar revalida inicio y caducidad después de consultar disponibilidad',async t=>{
  const baseline=Date.parse('2030-01-01T12:00:00Z');let clock=baseline;
  t.mock.method(Date,'now',()=>clock);
  const db=bookingDatabase();
  const app=express();app.use(express.json());
  installAppointmentRoutes(app,{db,authenticate:(req,_res,next)=>{req.user={id:'a',roles:[req.get('x-role')||'propietario']};next();}});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  try{
    const response=await fetch(base+'/api/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({vehicleId:'car-a',serviceId:'oil',scheduledAt:new Date(baseline+1000).toISOString(),description:'Confirmación con reloj controlado'})});
    assert.equal(response.status,201);const request=(await response.json()).request;
    db.setBeforeExecute(sql=>{if(sql.startsWith('SELECT id FROM appointments'))clock+=2000;});
    const confirm=()=>fetch(`${base}/api/requests/${request.id}/confirm`,{method:'POST',headers:{'x-role':'administrador'}});
    assert.equal((await confirm()).status,409);assert.equal(db.appointments[0].status,'proposed');
    clock=baseline;db.appointments[0].scheduledAt='2030-01-01 13:00:00.000';db.appointments[0].expiresAt='2030-01-01 12:00:01.000';
    assert.equal((await confirm()).status,409);assert.equal(db.appointments[0].status,'proposed');
  }finally{server.close();}
});

test('reprogramación revalida la fecha propuesta bajo bloqueo y antes de aplicar',async t=>{
  const baseline=Date.parse('2030-01-01T12:00:00Z');let clock=baseline;
  t.mock.method(Date,'now',()=>clock);
  const db=bookingDatabase();
  const app=express();app.use(express.json());
  installAppointmentRoutes(app,{db,authenticate:(req,_res,next)=>{req.user={id:'a',roles:[req.get('x-role')||'propietario']};next();}});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body,role='propietario')=>fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-role':role},body:JSON.stringify(body)});
  try{
    const response=await post('/api/requests',{vehicleId:'car-a',serviceId:'oil',scheduledAt:new Date(baseline+3600000).toISOString(),description:'Cambio con reloj controlado'});
    assert.equal(response.status,201);const request=(await response.json()).request;
    db.setBeforeExecute(sql=>{if(sql.includes('GET_LOCK'))clock+=2000;});
    assert.equal((await post(`/api/requests/${request.id}/changes`,{kind:'reschedule',reason:'Solicitud cuyo horario vence esperando',scheduledAt:new Date(baseline+1000).toISOString()})).status,409);
    assert.equal(db.changes.length,0);
    clock=baseline;db.setBeforeExecute(()=>{});
    const change={id:'10000000-0000-4000-8000-000000000001',requestId:request.id,baseAppointmentId:request.appointmentId,kind:'reschedule',status:'pending',scheduledAt:'2030-01-01 12:00:01.000',reason:'Reprogramación pendiente',createdAt:'2030-01-01 12:00:00.000',decidedAt:null};
    db.changes.push(change);
    for(const delayed of ['SELECT id FROM appointments',"UPDATE appointments SET status='superseded'"]){
      clock=baseline;db.setBeforeExecute(sql=>{if(sql.startsWith(delayed))clock+=2000;});
      assert.equal((await post(`/api/request-changes/${change.id}/decision`,{decision:'approved'},'administrador')).status,409);
      assert.equal(db.appointments.length,1);assert.equal(db.appointments[0].status,'proposed');assert.equal(db.changes[0].status,'pending');
    }
    // La cita de origen tampoco puede vencer durante las comprobaciones.
    clock=baseline;db.appointments[0].scheduledAt='2030-01-01 12:00:01.000';db.changes[0].scheduledAt='2030-01-01 13:00:00.000';
    db.setBeforeExecute(sql=>{if(sql.startsWith('SELECT w.id FROM work_orders'))clock+=2000;});
    assert.equal((await post(`/api/request-changes/${change.id}/decision`,{decision:'approved'},'administrador')).status,409);
    assert.equal(db.appointments[0].status,'proposed');assert.equal(db.changes[0].status,'pending');
  }finally{server.close();}
});

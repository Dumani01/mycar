import assert from 'node:assert/strict';
import {test} from 'node:test';
import express from 'express';
import {installAppointmentRoutes} from '../backend/appointments.mjs';

function bookingDatabase(){
  const requests=[];
  const appointments=[];
  const service={id:'oil',name:'Cambio de aceite',estimatedMinutes:60};
  const utc=value=>new Date(String(value).replace(' ','T')+'Z');
  const connection={
    beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
    execute:async(sql,params=[])=>{
      if(sql.includes('GET_LOCK'))return [[{acquired:1}],[]];
      if(sql.includes('RELEASE_LOCK'))return [[{released:1}],[]];
      if(sql.startsWith('SELECT id FROM vehicles'))return [params[0]===`car-${params[1]}`?[{id:params[0]}]:[],[]];
      if(sql.startsWith('SELECT id,name,estimated_minutes'))return [params[0]===service.id?[service]:[],[]];
      if(sql.startsWith('SELECT id FROM appointments')){
        const [exclude,,end,start]=params;
        return [appointments.filter(a=>a.id!==exclude&&(a.status==='confirmed'||a.status==='proposed'&&utc(a.expiresAt)>new Date())&&utc(a.scheduledAt)<utc(end)&&utc(a.scheduledAt).getTime()+a.estimatedMinutes*60000>utc(start).getTime()).slice(0,1),[]];
      }
      if(sql.startsWith('INSERT INTO service_requests')){requests.push({id:params[0],requesterId:params[1],vehicleId:params[2],subject:params[4],status:params[7]});return [[],[]];}
      if(sql.startsWith('INSERT INTO appointments')){appointments.push({id:params[0],requestId:params[1],scheduledAt:params[3],estimatedMinutes:params[4],expiresAt:params[5],status:params[6]});return [[],[]];}
      if(sql.includes('FROM service_requests r JOIN appointments a')){
        const request=requests.find(r=>r.id===params[0]);const appointment=appointments.find(a=>a.requestId===request?.id);
        return [request?[{id:request.id,requestStatus:request.status,appointmentId:appointment.id,appointmentStatus:appointment.status,scheduledAt:appointment.scheduledAt,estimatedMinutes:appointment.estimatedMinutes,expiresAt:appointment.expiresAt}]:[],[]];
      }
      if(sql.startsWith('UPDATE appointments')){const appointment=appointments.find(a=>a.id===params[1]);appointment.status='confirmed';appointment.expiresAt=null;return [[],[]];}
      if(sql.startsWith('UPDATE service_requests')){requests.find(r=>r.id===params[0]).status='confirmed';return [[],[]];}
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };
  return {getConnection:async()=>connection,execute:connection.execute,appointments};
}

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
    assert.equal((await book('a',new Date(start.getTime()+60*60000))).status,201);
  }finally{server.close();}
});

import {randomUUID} from 'node:crypto';

const HOLD_MS=24*60*60*1000;
const BOOKING_LOCK='mycar:single-workshop-bookings';
const toSqlUtc=date=>date.toISOString().slice(0,23).replace('T',' ');
const fromSqlUtc=value=>value instanceof Date?value:new Date(`${String(value).replace(' ','T').replace(/Z$/,'')}Z`);
const fail=(status,error)=>Object.assign(new Error(error),{status});
const ownerOnly=(req,res,next)=>req.user.roles.includes('propietario')?next():res.status(403).json({error:'Solo un propietario puede solicitar citas.'});
const adminOnly=(req,res,next)=>req.user.roles.includes('administrador')?next():res.status(403).json({error:'Solo el administrador puede confirmar citas.'});

async function withBookingLock(db,work){
  const connection=await db.getConnection();
  let locked=false,started=false;
  try{
    const [rows]=await connection.execute('SELECT GET_LOCK(?,5) AS acquired',[BOOKING_LOCK]);
    if(rows[0]?.acquired!==1)throw fail(503,'La agenda está ocupada. Intenta de nuevo.');
    locked=true;
    await connection.beginTransaction();started=true;
    const result=await work(connection);
    await connection.commit();started=false;
    return result;
  }catch(error){if(started)await connection.rollback();throw error;}
  finally{
    try{if(locked)await connection.execute('SELECT RELEASE_LOCK(?) AS released',[BOOKING_LOCK]);}
    finally{connection.release();}
  }
}

async function conflictingAppointment(connection,start,end,excludeId=null){
  const [rows]=await connection.execute(`SELECT id FROM appointments
    WHERE (? IS NULL OR id<>?)
      AND (status='confirmed' OR (status='proposed' AND expires_at>UTC_TIMESTAMP(3)))
      AND scheduled_at<? AND TIMESTAMPADD(MINUTE,estimated_minutes,scheduled_at)>?
    LIMIT 1`,[excludeId,excludeId,toSqlUtc(end),toSqlUtc(start)]);
  return rows.length>0;
}

export function installAppointmentRoutes(app,{db,authenticate}){
  app.get('/api/services/bookable',authenticate,async(_req,res)=>{
    const [rows]=await db.execute("SELECT id,name,estimated_minutes AS estimatedMinutes FROM service_catalog WHERE is_active=1 AND category='servicio' AND estimated_minutes>0 ORDER BY name,id");
    res.json({services:rows});
  });

  app.get('/api/requests',authenticate,async(req,res)=>{
    if(!req.user.roles.some(role=>role==='propietario'||role==='administrador'))return res.status(403).json({error:'No tienes permiso para ver solicitudes.'});
    const owner=req.user.roles.includes('administrador')?null:req.user.id;
    const [rows]=await db.execute(`SELECT r.id,r.requester_id AS requesterId,r.vehicle_id AS vehicleId,r.subject,r.description,r.status,
      a.id AS appointmentId,a.scheduled_at AS scheduledAt,a.estimated_minutes AS estimatedMinutes,a.status AS appointmentStatus,a.expires_at AS expiresAt
      FROM service_requests r LEFT JOIN appointments a ON a.request_id=r.id AND a.version_no=1
      WHERE (? IS NULL OR r.requester_id=?) ORDER BY r.created_at DESC,r.id DESC`,[owner,owner]);
    res.json({requests:rows});
  });

  app.post('/api/requests',authenticate,ownerOnly,async(req,res,next)=>{
    const {vehicleId,serviceId,scheduledAt,description}=req.body||{};
    const start=new Date(scheduledAt);
    if(typeof vehicleId!=='string'||typeof serviceId!=='string'||typeof scheduledAt!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?Z$/.test(scheduledAt)||Number.isNaN(start.getTime())||start.getTime()<=Date.now()||typeof description!=='string'||description.trim().length<5||description.trim().length>1500)return res.status(400).json({error:'Indica vehículo, servicio, fecha futura UTC y motivo de 5 a 1500 caracteres.'});
    try{
      const result=await withBookingLock(db,async connection=>{
        const [vehicles]=await connection.execute('SELECT id FROM vehicles WHERE id=? AND owner_id=?',[vehicleId,req.user.id]);
        if(!vehicles.length)throw fail(404,'No se encontró ese vehículo en tu cuenta.');
        const [services]=await connection.execute("SELECT id,name,estimated_minutes AS estimatedMinutes FROM service_catalog WHERE id=? AND is_active=1 AND category='servicio' FOR UPDATE",[serviceId]);
        const service=services[0];
        if(!service||!Number.isInteger(service.estimatedMinutes)||service.estimatedMinutes<=0)throw fail(422,'Este servicio no tiene una duración reservable.');
        const end=new Date(start.getTime()+service.estimatedMinutes*60000);
        if(await conflictingAppointment(connection,start,end))throw fail(409,'El horario ya está reservado. Selecciona otro.');
        const requestId=randomUUID(),appointmentId=randomUUID(),expiresAt=new Date(Date.now()+HOLD_MS);
        await connection.execute('INSERT INTO service_requests (id,requester_id,vehicle_id,requested_service_id,subject,description,preferred_at,status) VALUES (?,?,?,?,?,?,?,?)',[requestId,req.user.id,vehicleId,serviceId,service.name,description.trim(),toSqlUtc(start),'requested']);
        await connection.execute('INSERT INTO appointments (id,request_id,version_no,scheduled_at,estimated_minutes,expires_at,status) VALUES (?,?,?,?,?,?,?)',[appointmentId,requestId,1,toSqlUtc(start),service.estimatedMinutes,toSqlUtc(expiresAt),'proposed']);
        return {id:requestId,appointmentId,vehicleId,serviceId,subject:service.name,scheduledAt:start.toISOString(),estimatedMinutes:service.estimatedMinutes,expiresAt:expiresAt.toISOString(),status:'requested'};
      });
      res.status(201).json({request:result});
    }catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}
  });

  app.post('/api/requests/:id/confirm',authenticate,adminOnly,async(req,res,next)=>{
    try{
      const result=await withBookingLock(db,async connection=>{
        const [rows]=await connection.execute(`SELECT r.id,r.status AS requestStatus,a.id AS appointmentId,a.status AS appointmentStatus,a.scheduled_at AS scheduledAt,a.estimated_minutes AS estimatedMinutes,a.expires_at AS expiresAt
          FROM service_requests r JOIN appointments a ON a.request_id=r.id AND a.version_no=1 WHERE r.id=? FOR UPDATE`,[req.params.id]);
        const row=rows[0];
        if(!row)throw fail(404,'No se encontró la solicitud.');
        if(row.requestStatus!=='requested'||row.appointmentStatus!=='proposed')throw fail(409,'La solicitud ya fue decidida.');
        if(fromSqlUtc(row.expiresAt).getTime()<=Date.now())throw fail(409,'La reserva venció. Solicita otro horario.');
        const start=fromSqlUtc(row.scheduledAt);
        const end=new Date(start.getTime()+row.estimatedMinutes*60000);
        if(await conflictingAppointment(connection,start,end,row.appointmentId))throw fail(409,'El horario ya no está disponible.');
        await connection.execute("UPDATE appointments SET status='confirmed',decided_by=?,decided_at=UTC_TIMESTAMP(3),expires_at=NULL WHERE id=?",[req.user.id,row.appointmentId]);
        await connection.execute("UPDATE service_requests SET status='confirmed' WHERE id=?",[row.id]);
        return {id:row.id,appointmentId:row.appointmentId,status:'confirmed'};
      });
      res.json({request:result});
    }catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}
  });
}

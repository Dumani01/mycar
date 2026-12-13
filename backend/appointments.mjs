import {randomUUID} from 'node:crypto';
import {withDatabaseScope} from './postgres.mjs';

const HOLD_MS=24*60*60*1000;
const BOOKING_LOCK='mycar:single-workshop-bookings';
const toSqlUtc=date=>date.toISOString().slice(0,23).replace('T',' ');
const fromSqlUtc=value=>value instanceof Date?value:new Date(`${String(value).replace(' ','T').replace(/Z$/,'')}Z`);
const fail=(status,error)=>Object.assign(new Error(error),{status});
const ownerOnly=(req,res,next)=>req.user.roles.includes('propietario')?next():res.status(403).json({error:'Solo un propietario puede solicitar citas.'});
const adminOnly=(req,res,next)=>req.user.roles.includes('administrador')?next():res.status(403).json({error:'Solo el administrador puede confirmar citas.'});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const utcPattern=/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?Z$/;
const futureUtc=value=>{
  if(typeof value!=='string'||!utcPattern.test(value))return null;
  const date=new Date(value);
  if(!Number.isFinite(date.getTime())||date.getTime()<=Date.now()||date.getUTCFullYear()>2100||date.toISOString().slice(0,16)!==value.slice(0,16))return null;
  return date;
};
const requireFuture=(date,message)=>{
  if(!Number.isFinite(date.getTime())||date.getTime()<=Date.now())throw fail(409,message);
};
const requireCurrentTime=row=>{
  requireFuture(fromSqlUtc(row.scheduledAt),'La cita ya comenzó o quedó en el pasado. Consulta al administrador.');
  if(row.appointmentStatus==='proposed'){
    if(!row.expiresAt)throw fail(409,'La reserva venció. Solicita un nuevo horario.');
    requireFuture(fromSqlUtc(row.expiresAt),'La reserva venció. Solicita un nuevo horario.');
  }
};
const changeFields='id,request_id AS requestId,base_appointment_id AS baseAppointmentId,kind,status,scheduled_at AS scheduledAt,reason,decision_note AS note,created_at AS createdAt,decided_at AS decidedAt';
const publicChange=row=>({...row,scheduledAt:row.scheduledAt?fromSqlUtc(row.scheduledAt).toISOString():null,createdAt:row.createdAt?fromSqlUtc(row.createdAt).toISOString():null,decidedAt:row.decidedAt?fromSqlUtc(row.decidedAt).toISOString():null});
const auditChange=(connection,actor,action,id)=>connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),actor,action,'appointment_change',id]);

async function currentRequest(connection,id){
  const [rows]=await connection.execute(`SELECT r.id,r.requester_id AS requesterId,r.status AS requestStatus,
    a.id AS appointmentId,a.version_no AS versionNo,a.status AS appointmentStatus,a.scheduled_at AS scheduledAt,a.estimated_minutes AS estimatedMinutes,a.expires_at AS expiresAt
    FROM service_requests r JOIN appointments a ON a.request_id=r.id AND a.version_no=(SELECT MAX(a2.version_no) FROM appointments a2 WHERE a2.request_id=r.id)
    WHERE r.id=? FOR UPDATE`,[id]);
  if(!rows.length)throw fail(404,'No se encontró la solicitud.');return rows[0];
}

async function requireChangeable(connection,row){
  if(!['requested','confirmed'].includes(row.requestStatus)||!['proposed','confirmed'].includes(row.appointmentStatus))throw fail(409,'Esta cita ya no admite cambios de agenda.');
  if(!Number.isInteger(row.estimatedMinutes)||row.estimatedMinutes<=0)throw fail(409,'La cita no tiene una duración válida. Revisa el servicio con el administrador.');
  requireCurrentTime(row);
  const [estimates]=await connection.execute("SELECT id FROM estimates WHERE request_id=? AND status IN ('sent','approved') LIMIT 1 FOR UPDATE",[row.id]);
  if(estimates.length)throw fail(409,'La solicitud ya tiene un presupuesto enviado o aprobado. Revisa el trabajo con el administrador antes de cambiar la agenda.');
  const [orders]=await connection.execute('SELECT w.id FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id WHERE e.request_id=? LIMIT 1 FOR UPDATE',[row.id]);
  if(orders.length)throw fail(409,'La solicitud ya tiene una orden de trabajo y no se puede cambiar desde la agenda.');
  requireCurrentTime(row);
}

async function withBookingLock(db,work){
  const connection=await db.getConnection();
  let locked=false,started=false;
  try{
    const [rows]=await connection.execute('SELECT GET_LOCK(?,5) AS acquired',[BOOKING_LOCK]);
    if(rows[0]?.acquired!==1)throw fail(503,'La agenda está ocupada. Intenta de nuevo.');
    locked=true;
    await withDatabaseScope('booking',()=>connection.beginTransaction());started=true;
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
    // QA fixtures are retained for audit history but must never appear as customer services.
    const [rows]=await db.execute("SELECT id,name,estimated_minutes AS estimatedMinutes FROM service_catalog WHERE is_active=1 AND category='servicio' AND estimated_minutes>0 AND UPPER(COALESCE(code,'')) NOT LIKE 'QA%' AND UPPER(COALESCE(name,'')) NOT LIKE 'QA %' ORDER BY name,id");
    res.json({services:rows});
  });

  // Reveals only whether one requested start time is free; appointment details remain private.
  app.get('/api/availability',authenticate,ownerOnly,async(req,res,next)=>{
    const {serviceId,scheduledAt}=req.query||{};
    const start=futureUtc(scheduledAt);
    if(typeof serviceId!=='string'||!uuid.test(serviceId)||!start)return res.status(400).json({error:'Indica un servicio válido y una fecha futura en UTC.'});
    try{
      const [services]=await db.execute("SELECT estimated_minutes AS estimatedMinutes FROM service_catalog WHERE id=? AND is_active=1 AND category='servicio'",[serviceId]);
      const duration=services[0]?.estimatedMinutes;
      if(!Number.isInteger(duration)||duration<=0)return res.status(422).json({error:'Este servicio no tiene una duración reservable.'});
      const end=new Date(start.getTime()+duration*60000);
      const [conflicts]=await db.execute(`SELECT id FROM appointments
        WHERE (status='confirmed' OR (status='proposed' AND expires_at>UTC_TIMESTAMP(3)))
          AND scheduled_at<? AND TIMESTAMPADD(MINUTE,estimated_minutes,scheduled_at)>?
        LIMIT 1`,[toSqlUtc(end),toSqlUtc(start)]);
      res.json({available:conflicts.length===0});
    }catch(error){next(error);}
  });

  app.get('/api/requests',authenticate,async(req,res)=>{
    if(!req.user.roles.some(role=>role==='propietario'||role==='administrador'))return res.status(403).json({error:'No tienes permiso para ver solicitudes.'});
    const owner=req.user.roles.includes('administrador')?null:req.user.id;
    const [rows]=await db.execute(`SELECT r.id,r.requester_id AS requesterId,r.vehicle_id AS vehicleId,r.subject,r.description,r.status,
      a.id AS appointmentId,a.scheduled_at AS scheduledAt,a.estimated_minutes AS estimatedMinutes,a.status AS appointmentStatus,a.expires_at AS expiresAt
      FROM service_requests r LEFT JOIN appointments a ON a.request_id=r.id AND a.version_no=(SELECT MAX(a2.version_no) FROM appointments a2 WHERE a2.request_id=r.id)
      WHERE (? IS NULL OR r.requester_id=?) ORDER BY r.created_at DESC,r.id DESC`,[owner,owner]);
    res.json({requests:rows});
  });

  app.post('/api/requests',authenticate,ownerOnly,async(req,res,next)=>{
    const {vehicleId,serviceId,scheduledAt,description}=req.body||{};
    const start=futureUtc(scheduledAt);
    if(typeof vehicleId!=='string'||typeof serviceId!=='string'||!start||typeof description!=='string'||description.trim().length<5||description.trim().length>1500)return res.status(400).json({error:'Indica vehículo, servicio, fecha futura UTC válida y motivo de 5 a 1500 caracteres.'});
    try{
      const result=await withBookingLock(db,async connection=>{
        const [vehicles]=await connection.execute('SELECT id FROM vehicles WHERE id=? AND owner_id=?',[vehicleId,req.user.id]);
        if(!vehicles.length)throw fail(404,'No se encontró ese vehículo en tu cuenta.');
        const [services]=await connection.execute("SELECT id,name,estimated_minutes AS estimatedMinutes FROM service_catalog WHERE id=? AND is_active=1 AND category='servicio'",[serviceId]);
        const service=services[0];
        if(!service||!Number.isInteger(service.estimatedMinutes)||service.estimatedMinutes<=0)throw fail(422,'Este servicio no tiene una duración reservable.');
        const end=new Date(start.getTime()+service.estimatedMinutes*60000);
        if(await conflictingAppointment(connection,start,end))throw fail(409,'El horario ya está reservado. Selecciona otro.');
        requireFuture(start,'La fecha indicada ya pasó. Selecciona otro horario.');
        const requestId=randomUUID(),appointmentId=randomUUID(),expiresAt=new Date(Date.now()+HOLD_MS);
        await connection.execute('INSERT INTO service_requests (id,requester_id,vehicle_id,requested_service_id,subject,description,preferred_at,status) VALUES (?,?,?,?,?,?,?,?)',[requestId,req.user.id,vehicleId,serviceId,service.name,description.trim(),toSqlUtc(start),'requested']);
        requireFuture(start,'La fecha indicada ya pasó. Selecciona otro horario.');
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
          FROM service_requests r JOIN appointments a ON a.request_id=r.id AND a.version_no=(SELECT MAX(a2.version_no) FROM appointments a2 WHERE a2.request_id=r.id) WHERE r.id=? FOR UPDATE`,[req.params.id]);
        const row=rows[0];
        if(!row)throw fail(404,'No se encontró la solicitud.');
        if(row.requestStatus!=='requested'||row.appointmentStatus!=='proposed')throw fail(409,'La solicitud ya fue decidida.');
        if(!Number.isInteger(row.estimatedMinutes)||row.estimatedMinutes<=0)throw fail(409,'La cita no tiene una duración válida. Revisa el servicio con el administrador.');
        requireCurrentTime(row);
        const start=fromSqlUtc(row.scheduledAt);
        const end=new Date(start.getTime()+row.estimatedMinutes*60000);
        if(await conflictingAppointment(connection,start,end,row.appointmentId))throw fail(409,'El horario ya no está disponible.');
        requireCurrentTime(row);
        await connection.execute("UPDATE appointments SET status='confirmed',decided_by=?,decided_at=UTC_TIMESTAMP(3),expires_at=NULL WHERE id=?",[req.user.id,row.appointmentId]);
        await connection.execute("UPDATE service_requests SET status='confirmed' WHERE id=?",[row.id]);
        return {id:row.id,appointmentId:row.appointmentId,status:'confirmed'};
      });
      res.json({request:result});
    }catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}
  });

  const changeRoute=handler=>async(req,res,next)=>{
    try{await handler(req,res);}catch(error){
      if(error.status)return res.status(error.status).json({error:error.message});
      if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'Ya hay un cambio pendiente para esta solicitud.'});
      if(error.code==='ER_NO_SUCH_TABLE')return res.status(503).json({error:'Los cambios de cita requieren aplicar la migración 007 del servidor.'});
      next(error);
    }
  };
  app.get('/api/requests/:id/changes',authenticate,changeRoute(async(req,res)=>{
    if(!req.user.roles.some(role=>['propietario','administrador'].includes(role)))throw fail(403,'No tienes permiso para ver cambios de cita.');
    if(!uuid.test(req.params.id))throw fail(404,'No se encontró la solicitud.');
    const [requests]=await db.execute('SELECT requester_id AS requesterId FROM service_requests WHERE id=?',[req.params.id]);
    if(!requests.length||!req.user.roles.includes('administrador')&&requests[0].requesterId!==req.user.id)throw fail(404,'No se encontró la solicitud en tu cuenta.');
    const [changes]=await db.execute(`SELECT ${changeFields} FROM appointment_changes WHERE request_id=? ORDER BY created_at DESC,id DESC LIMIT 100`,[req.params.id]);
    res.json({changes:changes.map(publicChange),limit:100});
  }));
  app.post('/api/requests/:id/changes',authenticate,ownerOnly,changeRoute(async(req,res)=>{
    const {kind,reason,scheduledAt}=req.body||{};
    const proposed=kind==='reschedule'?futureUtc(scheduledAt):null;
    if(!uuid.test(req.params.id))throw fail(404,'No se encontró la solicitud.');
    if(!['cancel','reschedule'].includes(kind)||typeof reason!=='string'||reason.trim().length<5||reason.trim().length>1500||kind==='reschedule'&&!proposed||kind==='cancel'&&scheduledAt!=null)throw fail(400,'Selecciona cancelación o reprogramación, un motivo de 5 a 1500 caracteres y, para reprogramar, una fecha futura UTC válida.');
    const result=await withBookingLock(db,async connection=>{
      const row=await currentRequest(connection,req.params.id);
      if(row.requesterId!==req.user.id)throw fail(404,'No se encontró la solicitud en tu cuenta.');
      const [pending]=await connection.execute(`SELECT ${changeFields} FROM appointment_changes WHERE request_id=? AND status='pending' FOR UPDATE`,[row.id]);
      if(pending.length){
        const previous=pending[0];
        const sameDate=kind==='cancel'||previous.scheduledAt&&fromSqlUtc(previous.scheduledAt).getTime()===proposed.getTime();
        if(previous.kind===kind&&previous.reason===reason.trim()&&sameDate)return {change:publicChange(previous),alreadyRequested:true};
        throw fail(409,'Ya tienes un cambio pendiente de decisión.');
      }
      await requireChangeable(connection,row);
      if(proposed&&proposed.getTime()===fromSqlUtc(row.scheduledAt).getTime())throw fail(400,'El nuevo horario debe ser distinto del actual.');
      if(proposed)requireFuture(proposed,'La fecha propuesta ya pasó. Selecciona otro horario.');
      const id=randomUUID();
      await connection.execute("INSERT INTO appointment_changes (id,request_id,base_appointment_id,requested_by,kind,scheduled_at,reason,status,created_at) VALUES (?,?,?,?,?,?,?,'pending',UTC_TIMESTAMP(3))",[id,row.id,row.appointmentId,req.user.id,kind,proposed?toSqlUtc(proposed):null,reason.trim()]);
      await auditChange(connection,req.user.id,'appointment_change.requested',id);
      const [[change]]=await connection.execute(`SELECT ${changeFields} FROM appointment_changes WHERE id=?`,[id]);
      return {change:publicChange(change),alreadyRequested:false};
    });res.status(result.alreadyRequested?200:201).json(result);
  }));
  app.post('/api/request-changes/:id/decision',authenticate,adminOnly,changeRoute(async(req,res)=>{
    const {decision,note=''}=req.body||{};
    if(!uuid.test(req.params.id))throw fail(404,'No se encontró el cambio de cita.');
    if(!['approved','rejected'].includes(decision)||typeof note!=='string'||note.length>2000)throw fail(400,'Selecciona aprobación o rechazo y una nota de hasta 2000 caracteres.');
    const result=await withBookingLock(db,async connection=>{
      const [changes]=await connection.execute(`SELECT ${changeFields} FROM appointment_changes WHERE id=? FOR UPDATE`,[req.params.id]);
      if(!changes.length)throw fail(404,'No se encontró el cambio de cita.');
      const change=changes[0];
      if(change.status!=='pending'){
        if(change.status===decision)return {change:publicChange(change),alreadyDecided:true};
        throw fail(409,'El cambio ya fue decidido con otro resultado.');
      }
      if(decision==='approved'){
        const row=await currentRequest(connection,change.requestId);
        if(row.appointmentId!==change.baseAppointmentId)throw fail(409,'La cita cambió desde la solicitud. Rechaza este cambio y solicita uno actualizado.');
        await requireChangeable(connection,row);
        if(change.kind==='cancel'){
          await connection.execute("UPDATE appointments SET status='cancelled',decided_by=?,decided_at=UTC_TIMESTAMP(3),expires_at=NULL WHERE id=?",[req.user.id,row.appointmentId]);
          await connection.execute("UPDATE service_requests SET status='cancelled',updated_at=UTC_TIMESTAMP(3) WHERE id=?",[row.id]);
        }else{
          const start=fromSqlUtc(change.scheduledAt);
          requireFuture(start,'La fecha propuesta ya pasó. Rechaza el cambio para solicitar otra.');
          const end=new Date(start.getTime()+row.estimatedMinutes*60000);
          if(await conflictingAppointment(connection,start,end,row.appointmentId))throw fail(409,'El nuevo horario ya está ocupado. Rechaza el cambio o vuelve a revisar la disponibilidad.');
          requireCurrentTime(row);
          requireFuture(start,'La fecha propuesta ya pasó. Rechaza el cambio para solicitar otra.');
          const id=randomUUID(),confirmed=row.appointmentStatus==='confirmed';
          await connection.execute("UPDATE appointments SET status='superseded' WHERE id=?",[row.appointmentId]);
          requireCurrentTime(row);
          requireFuture(start,'La fecha propuesta ya pasó. Rechaza el cambio para solicitar otra.');
          await connection.execute('INSERT INTO appointments (id,request_id,version_no,scheduled_at,estimated_minutes,expires_at,status,decided_by,decided_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[id,row.id,row.versionNo+1,toSqlUtc(start),row.estimatedMinutes,confirmed?null:toSqlUtc(new Date(Date.now()+HOLD_MS)),confirmed?'confirmed':'proposed',req.user.id,toSqlUtc(new Date())]);
          await connection.execute('UPDATE service_requests SET preferred_at=?,status=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[toSqlUtc(start),confirmed?'confirmed':'requested',row.id]);
        }
      }
      await connection.execute('UPDATE appointment_changes SET status=?,decision_note=?,decided_by=?,decided_at=UTC_TIMESTAMP(3) WHERE id=?',[decision,note.trim()||null,req.user.id,change.id]);
      await auditChange(connection,req.user.id,`appointment_change.${decision}`,change.id);
      const [[decided]]=await connection.execute(`SELECT ${changeFields} FROM appointment_changes WHERE id=?`,[change.id]);
      return {change:publicChange(decided),alreadyDecided:false};
    });res.json(result);
  }));
}

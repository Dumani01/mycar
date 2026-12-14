import {randomUUID,timingSafeEqual} from 'node:crypto';
import {withDatabaseContext} from './postgres.mjs';

const JOBS={
  'WF-01':{
    query:`SELECT p.id AS eventId,v.owner_id AS recipientId,p.service_label AS subject
      FROM preventive_plans p JOIN vehicles v ON v.id=p.vehicle_id
      JOIN users u ON u.id=v.owner_id AND u.is_active=1
      WHERE p.is_active=1 AND p.approved_at IS NOT NULL
        AND p.model_year=v.model_year AND p.market=v.market AND p.trim_name=v.trim_name
        AND (p.due_on<=UTC_TIMESTAMP(3) OR (p.due_km IS NOT NULL AND
          (SELECT MAX(m.value_km) FROM mileage_readings m WHERE m.vehicle_id=v.id)>=p.due_km))
        AND NOT EXISTS (SELECT 1 FROM workflow_executions x WHERE x.workflow_code='WF-01' AND x.event_key=CONCAT('wf-01:',p.id,':',v.owner_id) AND x.status='completed')
      ORDER BY p.approved_at,p.id LIMIT 100`,
    message:row=>`Recordatorio preventivo: ${String(row.subject||'mantenimiento').slice(0,200)}. Revisa el plan validado por el taller y solicita una cita.`,
  },
  'WF-02':{
    query:`SELECT r.id AS eventId,u.id AS recipientId,r.subject AS subject
      FROM service_requests r JOIN user_roles ur ON ur.role_code='administrador'
      JOIN users u ON u.id=ur.user_id AND u.is_active=1
      WHERE r.status='requested' AND r.created_at>=?
        AND NOT EXISTS (SELECT 1 FROM workflow_executions x WHERE x.workflow_code='WF-02' AND x.event_key=CONCAT('wf-02:',r.id,':',u.id) AND x.status='completed')
      ORDER BY r.created_at,r.id LIMIT 100`,
    message:row=>`Nueva solicitud de taller: ${String(row.subject||'Servicio').slice(0,200)}. Revísala en la agenda.`,
  },
  'WF-03':{
    query:`SELECT w.id AS eventId,r.requester_id AS recipientId,r.subject AS subject
      FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id
      JOIN service_requests r ON r.id=e.request_id
      WHERE w.status='closed' AND w.closed_at>=?
        AND NOT EXISTS (SELECT 1 FROM workflow_executions x WHERE x.workflow_code='WF-03' AND x.event_key=CONCAT('wf-03:',w.id,':',r.requester_id) AND x.status='completed')
      ORDER BY w.closed_at,w.id LIMIT 100`,
    message:row=>`Tu servicio ${String(row.subject||'del taller').slice(0,200)} fue cerrado. Consulta el historial de tu vehículo.`,
  },
};

function authorized(value,secret){
  if(typeof secret!=='string'||secret.length<32||typeof value!=='string')return false;
  const provided=Buffer.from(value,'utf8'),expected=Buffer.from(secret,'utf8');
  return provided.length===expected.length&&timingSafeEqual(provided,expected);
}

export async function runAutomationJob(db,job,{startedAt}={}){
  const config=JOBS[job];
  if(!config)throw Object.assign(new Error('Unknown automation job'),{status:400});
  if(job!=='WF-01'&&!startedAt)throw Object.assign(new Error('Automation activation time required'),{status:503});
  return withDatabaseContext({roles:['administrador'],scope:'automation'},async()=>{
    const [rows]=await db.execute(config.query,job==='WF-01'?[]:[startedAt]);
    let created=0,duplicates=0;
    for(const row of rows){
      const eventKey=`${job.toLowerCase()}:${row.eventId}:${row.recipientId}`;
      if(eventKey.length>120)throw new Error('Automation event key exceeds schema limit');
      try{
        await db.execute('INSERT INTO notifications (id,recipient_id,event_key,message) VALUES (?,?,?,?)',[randomUUID(),row.recipientId,eventKey,config.message(row)]);
        created++;
      }catch(error){
        if(error.code!=='ER_DUP_ENTRY')throw error;
        duplicates++;
      }
      try{
        await db.execute("INSERT INTO workflow_executions (id,workflow_code,event_key,status,finished_at) VALUES (?,?,?,'completed',UTC_TIMESTAMP(3))",[randomUUID(),job,eventKey]);
      }catch(error){if(error.code!=='ER_DUP_ENTRY')throw error;}
    }
    return {job,scanned:rows.length,created,duplicates};
  });
}

export function installAutomationRoutes(app,{db,secret=process.env.MYCAR_AUTOMATION_SECRET,startedAt=process.env.MYCAR_AUTOMATION_STARTED_AT}={}){
  app.post('/api/automation/run',async(req,res)=>{
    res.set('Cache-Control','no-store');
    if(!db||typeof secret!=='string'||secret.length<32)return res.status(503).json({error:'Automatización no configurada.'});
    if(!authorized(req.get('x-mycar-automation-key'),secret))return res.status(401).json({error:'No autorizado.'});
    const job=req.body?.job;
    if(!Object.hasOwn(JOBS,job))return res.status(400).json({error:'Flujo no reconocido.'});
    const start=typeof startedAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(startedAt)?new Date(startedAt):null;
    if(job!=='WF-01'&&(!start||!Number.isFinite(start.getTime())))return res.status(503).json({error:'Fecha de activación de automatizaciones no configurada.'});
    try{return res.json(await runAutomationJob(db,job,{startedAt:start?.toISOString().slice(0,23).replace('T',' ')}));}
    catch(error){console.error('MyCar automation:',error?.code||'EXECUTION_FAILED');return res.status(503).json({error:'El flujo no pudo ejecutarse.'});}
  });
}

export function installPreventivePlanRoutes(app,{db,authenticate}){
  const admin=(req,res,next)=>req.user.roles.includes('administrador')?next():res.status(403).json({error:'Solo el administrador valida planes preventivos.'});
  app.get('/api/preventive-plans',authenticate,admin,async(_req,res,next)=>{
    try{const [plans]=await db.execute('SELECT id,vehicle_id AS vehicleId,service_label AS serviceLabel,model_year AS modelYear,market,trim_name AS trimName,due_km AS dueKm,due_on AS dueOn,source_url AS sourceUrl,approved_by AS approvedBy,approved_at AS approvedAt,is_active AS isActive FROM preventive_plans ORDER BY approved_at DESC,id LIMIT 200');res.json({plans});}
    catch(error){next(error);}
  });
  app.post('/api/preventive-plans',authenticate,admin,async(req,res,next)=>{
    const {vehicleId,serviceLabel,dueKm,dueOn,sourceUrl}=req.body||{};
    const label=typeof serviceLabel==='string'?serviceLabel.trim():'';
    const km=dueKm===null||dueKm===undefined?null:dueKm;
    const date=typeof dueOn==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(dueOn)?new Date(dueOn):null;
    let source;
    try{source=new URL(sourceUrl);}
    catch{source=null;}
    if(typeof vehicleId!=='string'||!/^[0-9a-f-]{36}$/i.test(vehicleId)||label.length<3||label.length>160||km!==null&&(!Number.isSafeInteger(km)||km<0||km>4294967295)||dueOn!==null&&dueOn!==undefined&&(!date||!Number.isFinite(date.getTime()))||km===null&&!date||!source||source.protocol!=='https:'||source.username||source.password||source.href.length>1024)return res.status(400).json({error:'Indica vehículo, servicio, fecha o kilometraje objetivo y fuente HTTPS verificable.'});
    try{
      const [vehicles]=await db.execute('SELECT id,model_year AS modelYear,market,trim_name AS trimName FROM vehicles WHERE id=?',[vehicleId]);
      const vehicle=vehicles[0];
      if(!vehicle)return res.status(404).json({error:'Vehículo no encontrado.'});
      if(!vehicle.market?.trim()||!vehicle.trimName?.trim())return res.status(409).json({error:'Confirma el mercado y la versión del vehículo antes de validar el plan.'});
      const id=randomUUID();
      await db.execute('INSERT INTO preventive_plans (id,vehicle_id,service_label,model_year,market,trim_name,due_km,due_on,source_url,approved_by,approved_at) VALUES (?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[id,vehicleId,label,vehicle.modelYear,vehicle.market,vehicle.trimName,km,date?date.toISOString().slice(0,23).replace('T',' '):null,source.href,req.user.id]);
      return res.status(201).json({id,vehicleId,serviceLabel:label,dueKm:km,dueOn:date?.toISOString()||null,sourceUrl:source.href});
    }catch(error){next(error);}
  });
}

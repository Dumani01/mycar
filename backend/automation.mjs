import {randomUUID,timingSafeEqual} from 'node:crypto';
import {withDatabaseContext} from './postgres.mjs';

const JOBS={
  'WF-02':{
    query:`SELECT r.id AS eventId,u.id AS recipientId,r.subject AS subject
      FROM service_requests r JOIN user_roles ur ON ur.role_code='administrador'
      JOIN users u ON u.id=ur.user_id AND u.is_active=1
      WHERE NOT EXISTS (SELECT 1 FROM workflow_executions x WHERE x.workflow_code='WF-02' AND x.event_key=CONCAT('wf-02:',r.id,':',u.id) AND x.status='completed')
      ORDER BY r.created_at,r.id LIMIT 100`,
    message:row=>`Nueva solicitud de taller: ${String(row.subject||'Servicio').slice(0,200)}. Revísala en la agenda.`,
  },
  'WF-03':{
    query:`SELECT w.id AS eventId,r.requester_id AS recipientId,r.subject AS subject
      FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id
      JOIN service_requests r ON r.id=e.request_id
      WHERE w.status='closed'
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

export async function runAutomationJob(db,job){
  const config=JOBS[job];
  if(!config)throw Object.assign(new Error('Unknown automation job'),{status:400});
  return withDatabaseContext({roles:['administrador'],scope:'automation'},async()=>{
    const [rows]=await db.execute(config.query);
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

export function installAutomationRoutes(app,{db,secret=process.env.MYCAR_AUTOMATION_SECRET}={}){
  app.post('/api/automation/run',async(req,res)=>{
    res.set('Cache-Control','no-store');
    if(!db||typeof secret!=='string'||secret.length<32)return res.status(503).json({error:'Automatización no configurada.'});
    if(!authorized(req.get('x-mycar-automation-key'),secret))return res.status(401).json({error:'No autorizado.'});
    const job=req.body?.job;
    if(!Object.hasOwn(JOBS,job))return res.status(400).json({error:'Flujo no reconocido.'});
    try{return res.json(await runAutomationJob(db,job));}
    catch(error){console.error('MyCar automation:',error?.code||'EXECUTION_FAILED');return res.status(503).json({error:'El flujo no pudo ejecutarse.'});}
  });
}

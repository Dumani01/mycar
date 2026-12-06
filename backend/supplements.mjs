import {randomUUID} from 'node:crypto';
import {calculateEstimate} from './estimates.mjs';
import {proposeSupplement,decideSupplement,completeSupplement} from './supplement-policy.mjs';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const sqlDate=value=>new Date(value).toISOString().slice(0,23).replace('T',' ');
const iso=value=>value instanceof Date?value.toISOString():`${String(value).replace(' ','T')}Z`;
const fields='id,work_order_id AS orderId,version_no AS versionNo,currency_code AS currency,reason,status,owner_note AS ownerNote,sent_at AS sentAt,valid_until AS validUntil,decided_at AS decidedAt,execution_notes AS executionNotes,completed_at AS completedAt';
async function locked(db,id,work){
  const c=await db.getConnection();let begun=false;
  try{await c.beginTransaction();begun=true;
    const [rows]=await c.execute(`SELECT w.id,w.status,w.mechanic_id AS mechanicId,r.requester_id AS ownerId,e.currency_code AS currency FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id JOIN service_requests r ON r.id=e.request_id WHERE w.id=? FOR UPDATE`,[id]);
    if(!rows.length)fail(404,'No se encontró la orden.');
    const result=await work(c,rows[0]);await c.commit();begun=false;return result;
  }catch(error){if(begun)await c.rollback();throw error;}finally{c.release();}
}
function canRead(actor,order){return actor.roles.includes('administrador')||actor.roles.includes('propietario')&&actor.id===order.ownerId||actor.roles.includes('mecanico')&&actor.id===order.mechanicId;}
async function full(c,row){
  const [lines]=await c.execute('SELECT service_id AS serviceId,description,category,quantity,unit_price AS unitPrice FROM supplement_lines WHERE supplement_id=? ORDER BY position_no',[row.id]);
  return {...row,sentAt:iso(row.sentAt),validUntil:iso(row.validUntil),decidedAt:row.decidedAt?iso(row.decidedAt):null,completedAt:row.completedAt?iso(row.completedAt):null,...calculateEstimate(lines)};
}
async function audit(c,actor,action,id){await c.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),actor.id,action,'supplement',id]);}
export function installSupplementRoutes(app,{db,authenticate}){
  const route=handler=>async(req,res,next)=>{try{await handler(req,res);}catch(error){if(error.status)return res.status(error.status).json({error:error.message});if(error.code==='ER_NO_SUCH_TABLE')return res.status(503).json({error:'Aplica la migración 009 para habilitar adicionales.'});next(error);}};
  app.get('/api/work-orders/:id/supplements',authenticate,route(async(req,res)=>{
    const supplements=await locked(db,req.params.id,async(c,order)=>{
      if(!canRead(req.user,order))fail(404,'No se encontró la orden en tu cuenta.');
      const [rows]=await c.execute(`SELECT ${fields} FROM work_order_supplements WHERE work_order_id=? ORDER BY version_no DESC LIMIT 100`,[order.id]);
      return Promise.all(rows.map(row=>full(c,row)));
    });res.json({supplements});
  }));
  app.post('/api/work-orders/:id/supplements',authenticate,route(async(req,res)=>{
    if(!req.user.roles.includes('administrador'))fail(403,'Solo el administrador puede emitir adicionales.');
    const {clientKey,reason,lines}=req.body||{};
    if(!uuid.test(clientKey||'')||!Array.isArray(lines)||lines.length<1||lines.length>30||lines.some(l=>!l||!uuid.test(l.serviceId||'')||!Number.isInteger(l.quantity)||l.quantity<1||l.quantity>99))fail(400,'Indica clave de reintento y partidas válidas.');
    const result=await locked(db,req.params.id,async(c,order)=>{
      const [existing]=await c.execute(`SELECT ${fields} FROM work_order_supplements WHERE work_order_id=? AND client_key=?`,[order.id,clientKey]);
      if(existing.length)return {supplement:await full(c,existing[0]),alreadyCreated:true};
      const [previous]=await c.execute('SELECT id,status,version_no AS versionNo,valid_until AS validUntil FROM work_order_supplements WHERE work_order_id=? ORDER BY version_no DESC LIMIT 1',[order.id]);
      if(previous[0]?.status==='sent'&&Date.parse(iso(previous[0].validUntil))>Date.now())fail(409,'Ya hay una propuesta adicional pendiente de decisión.');
      const snapshot=[];
      for(const line of lines){const [rows]=await c.execute('SELECT s.id AS serviceId,s.name AS description,s.category,p.unit_price AS unitPrice FROM service_catalog s JOIN service_prices p ON p.service_id=s.id AND p.currency_code=? WHERE s.id=? AND s.is_active=1',[order.currency,line.serviceId]);if(!rows.length)fail(422,'Falta un precio verificado para una partida.');snapshot.push({...rows[0],quantity:line.quantity});}
      const proposal=proposeSupplement({actor:req.user,order,currency:order.currency,reason,catalogLines:snapshot});
      if(previous[0]?.status==='sent')await c.execute("UPDATE work_order_supplements SET status='superseded' WHERE id=?",[previous[0].id]);
      const id=randomUUID(),version=(previous[0]?.versionNo||0)+1;
      await c.execute("INSERT INTO work_order_supplements (id,work_order_id,version_no,currency_code,reason,status,client_key,created_by,sent_at,valid_until) VALUES (?,?,?,?,?,'sent',?,?,?,?)",[id,order.id,version,proposal.currency,proposal.reason,clientKey,req.user.id,sqlDate(proposal.sentAt),sqlDate(proposal.validUntil)]);
      for(let i=0;i<proposal.lines.length;i++){const l=proposal.lines[i];await c.execute('INSERT INTO supplement_lines (id,supplement_id,service_id,position_no,description,category,quantity,unit_price,vat_rate) VALUES (?,?,?,?,?,?,?,?,?)',[randomUUID(),id,l.serviceId,i+1,l.description,l.category,l.quantity,l.unitPrice,'0.1300']);}
      await audit(c,req.user,'supplement.sent',id);return {supplement:{id,versionNo:version,...proposal},alreadyCreated:false};
    });res.status(result.alreadyCreated?200:201).json(result);
  }));
  for(const action of ['decision','complete'])app.post(`/api/work-orders/:id/supplements/:supplementId/${action}`,authenticate,route(async(req,res)=>{
    const result=await locked(db,req.params.id,async(c,order)=>{
      if(!canRead(req.user,order))fail(404,'No se encontró la orden en tu cuenta.');
      const [rows]=await c.execute(`SELECT ${fields} FROM work_order_supplements WHERE id=? AND work_order_id=? FOR UPDATE`,[req.params.supplementId,order.id]);
      if(!rows.length)fail(404,'No se encontró el adicional.');
      const current=await full(c,rows[0]);
      const next=action==='decision'?decideSupplement({actor:req.user,order,supplement:current,...{decision:req.body?.decision,note:req.body?.note}}):completeSupplement({actor:req.user,order,supplement:current,notes:req.body?.notes});
      if(!next.alreadyDecided&&!next.alreadyCompleted){
        if(action==='decision')await c.execute('UPDATE work_order_supplements SET status=?,owner_note=?,decided_by=?,decided_at=UTC_TIMESTAMP(3) WHERE id=?',[next.status,next.ownerNote,req.user.id,current.id]);
        else await c.execute("UPDATE work_order_supplements SET status='completed',execution_notes=?,completed_by=?,completed_at=UTC_TIMESTAMP(3) WHERE id=?",[next.executionNotes,req.user.id,current.id]);
        await audit(c,req.user,`supplement.${next.status}`,current.id);
      }return next;
    });res.json({supplement:result});
  }));
}

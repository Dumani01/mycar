import {randomUUID} from 'node:crypto';
import {assertSupplementsResolved} from './supplement-policy.mjs';

const fail=(status,error)=>Object.assign(new Error(error),{status});
const checks=['Inspección inicial documentada','Trabajo presupuestado realizado','Revisión final completada'];
const allowed=(req,...roles)=>roles.some(role=>req.user.roles.includes(role));

async function transaction(db,work){
  const connection=await db.getConnection();let begun=false;
  try{await connection.beginTransaction();begun=true;const value=await work(connection);await connection.commit();begun=false;return value;}
  catch(error){if(begun)await connection.rollback();throw error;}
  finally{connection.release();}
}

function sendError(error,res,next){if(error.status)return res.status(error.status).json({error:error.message});next(error);}

export function installWorkOrderRoutes(app,{db,authenticate,supplementsEnabled=false}){
  const resolved=async(connection,id)=>{if(supplementsEnabled){const [items]=await connection.execute('SELECT status FROM work_order_supplements WHERE work_order_id=?',[id]);assertSupplementsResolved(items);}};
  app.get('/api/mechanics',authenticate,async(req,res,next)=>{
    if(!allowed(req,'administrador'))return res.status(403).json({error:'Solo el administrador puede consultar el equipo.'});
    try{const [rows]=await db.execute("SELECT u.id,u.full_name AS fullName FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role_code='mecanico' WHERE u.is_active=1 ORDER BY u.full_name,u.id");res.json({mechanics:rows});}
    catch(error){next(error);}
  });

  app.post('/api/estimates/:id/work-order',authenticate,async(req,res,next)=>{
    if(!allowed(req,'administrador'))return res.status(403).json({error:'Solo el administrador puede asignar trabajos.'});
    const {mechanicId}=req.body||{};
    if(typeof mechanicId!=='string'||!/^[a-f0-9-]{36}$/i.test(mechanicId))return res.status(400).json({error:'Selecciona un mecánico válido.'});
    try{
      const order=await transaction(db,async connection=>{
        const [estimates]=await connection.execute('SELECT id,request_id AS requestId,status FROM estimates WHERE id=? FOR UPDATE',[req.params.id]);
        const estimate=estimates[0];if(!estimate)throw fail(404,'No se encontró el presupuesto.');
        if(estimate.status!=='approved')throw fail(409,'El propietario debe aprobar el presupuesto antes de asignar el trabajo.');
        const [existing]=await connection.execute('SELECT id FROM work_orders WHERE approved_estimate_id=?',[estimate.id]);
        if(existing.length)throw fail(409,'Este presupuesto ya tiene una orden asignada.');
        const [mechanics]=await connection.execute("SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role_code='mecanico' WHERE u.id=? AND u.is_active=1",[mechanicId]);
        if(!mechanics.length)throw fail(422,'El mecánico no existe o no está activo.');
        const id=randomUUID();
        await connection.execute('INSERT INTO work_orders (id,approved_estimate_id,mechanic_id,assigned_by,status) VALUES (?,?,?,?,?)',[id,estimate.id,mechanicId,req.user.id,'assigned']);
        for(let index=0;index<checks.length;index++)await connection.execute('INSERT INTO work_order_checks (id,work_order_id,position_no,label) VALUES (?,?,?,?)',[randomUUID(),id,index+1,checks[index]]);
        return {id,estimateId:estimate.id,requestId:estimate.requestId,mechanicId,status:'assigned'};
      });
      res.status(201).json({order});
    }catch(error){sendError(error,res,next);}
  });

  app.get('/api/work-orders',authenticate,async(req,res,next)=>{
    if(!allowed(req,'administrador','mecanico','propietario'))return res.status(403).json({error:'No tienes permiso para consultar órdenes.'});
    const admin=allowed(req,'administrador'),mechanic=allowed(req,'mecanico');
    try{
      const [orders]=await db.execute(`SELECT w.id,w.approved_estimate_id AS estimateId,w.mechanic_id AS mechanicId,w.status,w.notes,
        e.request_id AS requestId,r.requester_id AS ownerId,r.subject,v.make,v.model,v.model_year AS modelYear,v.plate
        FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id JOIN service_requests r ON r.id=e.request_id
        JOIN vehicles v ON v.id=r.vehicle_id WHERE (?=1 OR (?=1 AND w.mechanic_id=?) OR r.requester_id=?)
        ORDER BY w.assigned_at DESC,w.id DESC`,[admin?1:0,mechanic?1:0,req.user.id,req.user.id]);
      for(const order of orders){const [items]=await db.execute('SELECT position_no AS positionNo,label,completed_by AS completedBy,completed_at AS completedAt FROM work_order_checks WHERE work_order_id=? ORDER BY position_no',[order.id]);order.checks=items;}
      res.json({orders});
    }catch(error){next(error);}
  });

  app.post('/api/work-orders/:id/start',authenticate,async(req,res,next)=>{
    if(!allowed(req,'mecanico'))return res.status(403).json({error:'Solo el mecánico asignado puede iniciar el trabajo.'});
    try{const order=await transaction(db,async connection=>{
      const [rows]=await connection.execute('SELECT id,mechanic_id AS mechanicId,status FROM work_orders WHERE id=? FOR UPDATE',[req.params.id]);
      const current=rows[0];if(!current||current.mechanicId!==req.user.id)throw fail(404,'No se encontró una orden asignada a tu cuenta.');
      if(current.status!=='assigned')throw fail(409,'La orden no está pendiente de inicio.');
      await connection.execute("UPDATE work_orders SET status='in_progress',started_at=UTC_TIMESTAMP(3) WHERE id=?",[current.id]);
      return {id:current.id,status:'in_progress'};
    });res.json({order});}catch(error){sendError(error,res,next);}
  });

  app.put('/api/work-orders/:id/progress',authenticate,async(req,res,next)=>{
    if(!allowed(req,'mecanico'))return res.status(403).json({error:'Solo el mecánico asignado puede documentar el trabajo.'});
    const {notes,completedPositions}=req.body||{};
    if(typeof notes!=='string'||notes.length>2500||!Array.isArray(completedPositions)||completedPositions.some(value=>!Number.isInteger(value)||value<1)||new Set(completedPositions).size!==completedPositions.length)return res.status(400).json({error:'Indica observaciones y posiciones de checklist válidas.'});
    try{const order=await transaction(db,async connection=>{
      const [rows]=await connection.execute('SELECT id,mechanic_id AS mechanicId,status FROM work_orders WHERE id=? FOR UPDATE',[req.params.id]);
      const current=rows[0];if(!current||current.mechanicId!==req.user.id)throw fail(404,'No se encontró una orden asignada a tu cuenta.');
      if(current.status!=='in_progress')throw fail(409,'La orden no está en ejecución.');
      const [items]=await connection.execute('SELECT position_no AS positionNo FROM work_order_checks WHERE work_order_id=?',[current.id]);
      if(completedPositions.some(position=>!items.some(item=>item.positionNo===position)))throw fail(422,'El checklist contiene una posición desconocida.');
      await connection.execute('UPDATE work_orders SET notes=? WHERE id=?',[notes.trim()||null,current.id]);
      for(const item of items){const complete=completedPositions.includes(item.positionNo);await connection.execute(`UPDATE work_order_checks SET completed_by=${complete?'?':'NULL'},completed_at=${complete?'UTC_TIMESTAMP(3)':'NULL'} WHERE work_order_id=? AND position_no=?`,complete?[req.user.id,current.id,item.positionNo]:[current.id,item.positionNo]);}
      return {id:current.id,status:'in_progress'};
    });res.json({order});}catch(error){sendError(error,res,next);}
  });

  app.post('/api/work-orders/:id/ready',authenticate,async(req,res,next)=>{
    if(!allowed(req,'mecanico'))return res.status(403).json({error:'Solo el mecánico asignado puede solicitar el cierre.'});
    try{const order=await transaction(db,async connection=>{
      const [rows]=await connection.execute('SELECT id,mechanic_id AS mechanicId,status,notes FROM work_orders WHERE id=? FOR UPDATE',[req.params.id]);
      const current=rows[0];if(!current||current.mechanicId!==req.user.id)throw fail(404,'No se encontró una orden asignada a tu cuenta.');
      if(current.status!=='in_progress')throw fail(409,'La orden no está en ejecución.');
      const [items]=await connection.execute('SELECT completed_by AS completedBy FROM work_order_checks WHERE work_order_id=?',[current.id]);
      if(items.length===0||items.some(item=>!item.completedBy)||!current.notes?.trim())throw fail(409,'Completa el checklist y las observaciones antes de solicitar el cierre.');
      await resolved(connection,current.id);
      await connection.execute("UPDATE work_orders SET status='ready',ready_at=UTC_TIMESTAMP(3) WHERE id=?",[current.id]);
      return {id:current.id,status:'ready'};
    });res.json({order});}catch(error){sendError(error,res,next);}
  });

  app.post('/api/work-orders/:id/close',authenticate,async(req,res,next)=>{
    if(!allowed(req,'administrador'))return res.status(403).json({error:'Solo el administrador puede cerrar una orden.'});
    try{const order=await transaction(db,async connection=>{
      const [rows]=await connection.execute('SELECT id,status,notes FROM work_orders WHERE id=? FOR UPDATE',[req.params.id]);
      const current=rows[0];if(!current)throw fail(404,'No se encontró la orden.');
      if(current.status==='closed')return {id:current.id,status:'closed',alreadyClosed:true};
      if(current.status!=='ready')throw fail(409,'El mecánico debe completar y presentar la orden antes del cierre.');
      await resolved(connection,current.id);
      await connection.execute("UPDATE work_orders SET status='closed',closed_at=UTC_TIMESTAMP(3),closed_by=? WHERE id=?",[req.user.id,current.id]);
      await connection.execute('INSERT INTO maintenance_records (id,work_order_id,summary) VALUES (?,?,?)',[randomUUID(),current.id,current.notes]);
      return {id:current.id,status:'closed',alreadyClosed:false};
    });res.json({order});}catch(error){sendError(error,res,next);}
  });
}

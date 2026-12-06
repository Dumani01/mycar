import {randomUUID} from 'node:crypto';

const stages=['nuevo','seguimiento','habitual','inactivo'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(status,message)=>Object.assign(new Error(message),{status});
// Las cuentas se consultan directamente: no se copia ni altera su identidad.
const directory=`(SELECT COALESCE(c.id,u.id) AS id,u.id AS userId,u.full_name AS fullName,u.email,u.phone,COALESCE(c.stage,'nuevo') AS stage,u.created_at AS createdAt
 FROM users u LEFT JOIN crm_contacts c ON c.user_id=u.id WHERE EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='propietario')
 UNION ALL SELECT id,NULL AS userId,full_name AS fullName,email,phone,stage,created_at AS createdAt FROM crm_contacts WHERE user_id IS NULL)`;
const audit=(connection,user,action,id)=>connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),user.id,action,'crm_contact',id]);

export function installCrmRoutes(app,{db,authenticate}){
  const adminOnly=(req,res,next)=>req.user.roles.includes('administrador')?next():res.status(403).json({error:'El CRM es exclusivo del administrador del taller.'});
  const route=(handler)=>async(req,res,next)=>{try{await handler(req,res);}catch(error){if(error.status)return res.status(error.status).json({error:error.message});if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'Ya existe un contacto con ese correo. Revisa el directorio.'});if(error.code==='ER_NO_SUCH_TABLE')return res.status(503).json({error:'El CRM requiere aplicar la migración 005 en la base de datos.'});next(error);}};
  const getContact=async(connection,id)=>{
    if(!uuid.test(id))throw fail(404,'No se encontró el contacto.');
    const [rows]=await connection.execute(`SELECT * FROM ${directory} d WHERE id=?`,[id]);
    if(!rows.length)throw fail(404,'No se encontró el contacto.');return rows[0];
  };
  const transaction=async(work)=>{
    const connection=await db.getConnection();let begun=false;
    try{await connection.beginTransaction();begun=true;const result=await work(connection);await connection.commit();begun=false;return result;}
    catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  };
  const materialize=async(connection,contact)=>{
    if(contact.userId)await connection.execute('INSERT INTO crm_contacts (id,user_id,created_at,updated_at) VALUES (?,?,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id)',[contact.id,contact.userId]);
  };
  app.get('/api/crm/contacts',authenticate,adminOnly,route(async(req,res)=>{
    const q=typeof req.query.q==='string'?req.query.q.trim():'';
    const stage=req.query.stage||'';const offset=Number(req.query.offset||0);
    if(q.length>100||!['',...stages].includes(stage)||!Number.isInteger(offset)||offset<0||offset>100000)return res.status(400).json({error:'Revisa la búsqueda o el filtro del CRM.'});
    const pattern=`%${q.replace(/[=%_]/g,value=>'='+value)}%`;
    const where=`WHERE (?='' OR d.stage=?) AND (?='' OR d.fullName LIKE ? ESCAPE '=' OR d.email LIKE ? ESCAPE '=' OR EXISTS(SELECT 1 FROM vehicles v WHERE v.owner_id=d.userId AND v.plate LIKE ? ESCAPE '='))`;
    const args=[stage,stage,q,pattern,pattern,pattern];
    const [contacts]=await db.execute(`SELECT d.*,(SELECT COUNT(*) FROM vehicles v WHERE v.owner_id=d.userId) AS vehicleCount,
      (SELECT COUNT(*) FROM crm_activities a WHERE a.contact_id=d.id AND a.kind='tarea' AND a.completed_at IS NULL) AS pendingTasks
      FROM ${directory} d ${where} ORDER BY d.fullName,d.id LIMIT 50 OFFSET ${offset}`,args);
    const [[{total}]]=await db.execute(`SELECT COUNT(*) AS total FROM ${directory} d ${where}`,args);
    res.json({contacts,total,offset,limit:50});
  }));
  app.post('/api/crm/contacts',authenticate,adminOnly,route(async(req,res)=>{
    const {fullName,email='',phone=''}=req.body||{};
    if(typeof fullName!=='string'||!fullName.trim()||fullName.trim().length>160||typeof email!=='string'||email.length>254||email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())||typeof phone!=='string'||phone.trim().length>32)return res.status(400).json({error:'Indica nombre y, si los añades, correo y teléfono válidos.'});
    const id=randomUUID();
    await transaction(async connection=>{
      // Evita duplicar una cuenta o prospecto con el mismo correo.
      if(email.trim()){
        const [existing]=await connection.execute('SELECT id FROM users WHERE email=? UNION ALL SELECT id FROM crm_contacts WHERE email=? LIMIT 1',[email.trim().toLowerCase(),email.trim().toLowerCase()]);
        if(existing.length)throw fail(409,'Ese correo ya corresponde a una cuenta o contacto. Búscalo antes de crear otro.');
      }
      await connection.execute('INSERT INTO crm_contacts (id,full_name,email,phone,created_by,created_at,updated_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))',[id,fullName.trim(),email.trim().toLowerCase()||null,phone.trim()||null,req.user.id]);
      await audit(connection,req.user,'crm.contact.created',id);
    });
    res.status(201).json({contact:await getContact(db,id)});
  }));
  app.get('/api/crm/tasks',authenticate,adminOnly,route(async(_req,res)=>{
    const [tasks]=await db.execute(`SELECT a.id,a.contact_id AS contactId,a.title,a.due_at AS dueAt,d.fullName FROM crm_activities a JOIN ${directory} d ON d.id=a.contact_id WHERE a.kind='tarea' AND a.completed_at IS NULL ORDER BY a.due_at,a.id LIMIT 100`);
    res.json({tasks,limit:100});
  }));
  app.post('/api/crm/contacts/:id/link',authenticate,adminOnly,route(async(req,res)=>{
    await transaction(async connection=>{
      const contact=await getContact(connection,req.params.id);
      if(contact.userId)throw fail(409,'El contacto ya está vinculado a una cuenta.');
      if(!contact.email)throw fail(409,'El contacto necesita un correo para identificar su cuenta.');
      const [users]=await connection.execute("SELECT u.id FROM users u WHERE u.email=? AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='propietario')",[contact.email]);
      if(!users.length)throw fail(409,'Todavía no hay una cuenta de propietario con ese correo.');
      const [existing]=await connection.execute('SELECT id FROM crm_contacts WHERE user_id=? FOR UPDATE',[users[0].id]);
      if(existing.length)throw fail(409,'La cuenta ya tiene una ficha CRM. Conserva ambas fichas hasta revisar su historial.');
      await connection.execute('UPDATE crm_contacts SET user_id=?,full_name=NULL,email=NULL,phone=NULL,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[users[0].id,contact.id]);
      await audit(connection,req.user,'crm.contact.linked',contact.id);
    });res.json({contact:await getContact(db,req.params.id)});
  }));
  app.put('/api/crm/contacts/:id',authenticate,adminOnly,route(async(req,res)=>{
    const {fullName,email='',phone=''}=req.body||{};
    if(typeof fullName!=='string'||!fullName.trim()||fullName.trim().length>160||typeof email!=='string'||email.length>254||email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())||typeof phone!=='string'||phone.trim().length>32)throw fail(400,'Revisa nombre, correo y teléfono.');
    await transaction(async connection=>{
      const contact=await getContact(connection,req.params.id);
      if(contact.userId)throw fail(409,'La identidad de una cuenta se gestiona desde su perfil, no desde el CRM.');
      await connection.execute('UPDATE crm_contacts SET full_name=?,email=?,phone=?,updated_at=UTC_TIMESTAMP(3) WHERE id=? AND user_id IS NULL',[fullName.trim(),email.trim().toLowerCase()||null,phone.trim()||null,contact.id]);
      await audit(connection,req.user,'crm.contact.updated',contact.id);
    });res.json({contact:await getContact(db,req.params.id)});
  }));
  app.get('/api/crm/contacts/:id',authenticate,adminOnly,route(async(req,res)=>{
    const contact=await getContact(db,req.params.id);
    const [vehicles]=await db.execute('SELECT id,make,model,model_year AS modelYear,plate,(SELECT MAX(value_km) FROM mileage_readings m WHERE m.vehicle_id=v.id) AS mileage FROM vehicles v WHERE owner_id=? ORDER BY created_at DESC',[contact.userId]);
    const [requests]=await db.execute(`SELECT r.id,r.subject,r.status,r.created_at AS createdAt,v.plate,
      (SELECT a.scheduled_at FROM appointments a WHERE a.request_id=r.id ORDER BY a.version_no DESC LIMIT 1) AS scheduledAt
      FROM service_requests r JOIN vehicles v ON v.id=r.vehicle_id WHERE r.requester_id=? ORDER BY r.created_at DESC,r.id DESC LIMIT 30`,[contact.userId]);
    const [orders]=await db.execute(`SELECT w.id,w.status,w.closed_at AS closedAt,v.plate,m.summary FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id JOIN service_requests r ON r.id=e.request_id JOIN vehicles v ON v.id=r.vehicle_id LEFT JOIN maintenance_records m ON m.work_order_id=w.id WHERE r.requester_id=? ORDER BY w.assigned_at DESC,w.id DESC LIMIT 30`,[contact.userId]);
    const [activities]=await db.execute(`SELECT a.id,a.kind,a.title,a.body,a.due_at AS dueAt,a.completed_at AS completedAt,a.created_at AS createdAt,u.full_name AS createdBy FROM crm_activities a JOIN users u ON u.id=a.created_by WHERE contact_id=? ORDER BY a.created_at DESC,a.id DESC LIMIT 100`,[contact.id]);
    res.json({contact,vehicles,requests,orders,activities});
  }));
  app.patch('/api/crm/contacts/:id',authenticate,adminOnly,route(async(req,res)=>{
    if(!stages.includes(req.body?.stage))return res.status(400).json({error:'Selecciona una etapa válida.'});
    await transaction(async connection=>{const contact=await getContact(connection,req.params.id);await materialize(connection,contact);await connection.execute('UPDATE crm_contacts SET stage=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[req.body.stage,contact.id]);await audit(connection,req.user,'crm.stage.updated',contact.id);});
    res.json({contact:await getContact(db,req.params.id)});
  }));
  app.post('/api/crm/contacts/:id/activities',authenticate,adminOnly,route(async(req,res)=>{
    const {kind,title,body='',dueAt}=req.body||{};
    const due=typeof dueAt==='string'&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(dueAt)?new Date(dueAt):null;
    if(!['nota','tarea'].includes(kind)||typeof title!=='string'||!title.trim()||title.trim().length>160||typeof body!=='string'||body.length>2000||kind==='tarea'&&(!due||!Number.isFinite(due.getTime())||due.getUTCFullYear()<2000||due.getUTCFullYear()>2100)||kind==='nota'&&dueAt)return res.status(400).json({error:'Revisa título, detalle y fecha de la tarea.'});
    const id=randomUUID();
    await transaction(async connection=>{const contact=await getContact(connection,req.params.id);await materialize(connection,contact);await connection.execute('INSERT INTO crm_activities (id,contact_id,kind,title,body,due_at,created_by,created_at) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[id,contact.id,kind,title.trim(),body.trim()||null,kind==='tarea'?due.toISOString().slice(0,23).replace('T',' '):null,req.user.id]);await audit(connection,req.user,`crm.${kind}.created`,contact.id);});
    res.status(201).json({activity:{id}});
  }));
  app.post('/api/crm/contacts/:id/activities/:activityId/complete',authenticate,adminOnly,route(async(req,res)=>{
    if(!uuid.test(req.params.activityId))throw fail(404,'No se encontró la tarea.');
    await transaction(async connection=>{
      await getContact(connection,req.params.id);
      const [rows]=await connection.execute('SELECT kind,completed_at FROM crm_activities WHERE id=? AND contact_id=? FOR UPDATE',[req.params.activityId,req.params.id]);
      if(!rows.length)throw fail(404,'No se encontró la tarea en este contacto.');if(rows[0].kind!=='tarea')throw fail(409,'Las notas no son tareas.');
      if(!rows[0].completed_at){await connection.execute('UPDATE crm_activities SET completed_at=UTC_TIMESTAMP(3),completed_by=? WHERE id=?',[req.user.id,req.params.activityId]);await audit(connection,req.user,'crm.task.completed',req.params.id);}
    });res.status(204).end();
  }));
}

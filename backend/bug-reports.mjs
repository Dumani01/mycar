import {randomUUID} from 'node:crypto';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const categories=['visual','funcional','seguridad','otro'];
const statuses=['recibido','en_revision','resuelto'];
const fail=(status,message)=>Object.assign(new Error(message),{status});
const fields='id,title,description,category,status,created_at AS createdAt,updated_at AS updatedAt';
// Se admite código citado como texto para describir un fallo; nunca se interpreta.
export function validateBugReport(body){
  if(!body||typeof body!=='object'||Array.isArray(body))return null;
  const {title,description,category,clientKey}=body;
  if(typeof title!=='string'||typeof description!=='string'||typeof clientKey!=='string'||!uuid.test(clientKey)||!categories.includes(category))return null;
  const cleanTitle=title.trim(),cleanDescription=description.trim();
  if(cleanTitle.length<5||cleanTitle.length>120||cleanDescription.length<20||cleanDescription.length>4000||Buffer.byteLength(cleanDescription,'utf8')>16000||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(cleanTitle+cleanDescription))return null;
  return {title:cleanTitle,description:cleanDescription,category,clientKey};
}
export function installBugReportRoutes(app,{db,authenticate}){
  app.use('/api/bug-reports',(_req,res,next)=>{res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});next();});
  const route=handler=>async(req,res,next)=>{try{await handler(req,res);}catch(error){if(error.status)return res.status(error.status).json({error:error.message});if(error.code==='ER_NO_SUCH_TABLE')return res.status(503).json({error:'Los reportes requieren la migración 006 del servidor.'});next(error);}};
  app.post('/api/bug-reports',authenticate,route(async(req,res)=>{
    const input=validateBugReport(req.body);if(!input)return res.status(400).json({error:'Revisa título (5–120 caracteres), descripción (20–4000) y categoría. No se admiten archivos ni caracteres de control.'});
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      // Serializa por usuario: límite persistente incluso con varios procesos API.
      await connection.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      const [existing]=await connection.execute(`SELECT ${fields} FROM bug_reports WHERE reporter_id=? AND client_key=?`,[req.user.id,input.clientKey]);
      if(existing.length){await connection.commit();begun=false;return res.json({report:existing[0],alreadyReceived:true});}
      const [[{count}]]=await connection.execute('SELECT COUNT(*) AS count FROM bug_reports WHERE reporter_id=? AND created_at>=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 HOUR)',[req.user.id]);
      if(count>=5)throw fail(429,'Ya enviaste cinco reportes en la última hora. Espera antes de enviar otro.');
      const id=randomUUID();
      await connection.execute('INSERT INTO bug_reports (id,reporter_id,client_key,title,description,category,created_at,updated_at) VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))',[id,req.user.id,input.clientKey,input.title,input.description,input.category]);
      await connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),req.user.id,'bug_report.created','bug_report',id]);
      const [[report]]=await connection.execute(`SELECT ${fields} FROM bug_reports WHERE id=?`,[id]);
      await connection.commit();begun=false;res.status(201).json({report});
    }catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  }));
  app.get('/api/bug-reports',authenticate,route(async(req,res)=>{
    const admin=req.user.roles.includes('administrador'),status=req.query.status||'',offset=Number(req.query.offset||0);
    if(!['',...statuses].includes(status)||!Number.isInteger(offset)||offset<0||offset>100000)throw fail(400,'Filtro de reportes inválido.');
    const args=admin?[status,status]:[req.user.id,status,status];
    const where=`WHERE ${admin?'':'reporter_id=? AND '}(?='' OR status=?)`;
    const [reports]=await db.execute(`SELECT ${fields} FROM bug_reports ${where} ORDER BY created_at DESC,id DESC LIMIT 25 OFFSET ${offset}`,args);
    const [[{total}]]=await db.execute(`SELECT COUNT(*) AS total FROM bug_reports ${where}`,args);
    res.json({reports,total,offset,limit:25});
  }));
  app.patch('/api/bug-reports/:id',authenticate,route(async(req,res)=>{
    if(!req.user.roles.includes('administrador'))throw fail(403,'Solo el administrador puede gestionar los reportes.');
    if(!uuid.test(req.params.id)||!statuses.includes(req.body?.status))throw fail(400,'Selecciona un estado válido.');
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      const [rows]=await connection.execute('SELECT status FROM bug_reports WHERE id=? FOR UPDATE',[req.params.id]);if(!rows.length)throw fail(404,'No se encontró el reporte.');
      if(rows[0].status!==req.body.status){
        await connection.execute('UPDATE bug_reports SET status=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[req.body.status,req.params.id]);
        await connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),req.user.id,`bug_report.${req.body.status}`,'bug_report',req.params.id]);
      }
      await connection.commit();begun=false;res.status(204).end();
    }catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  }));
}

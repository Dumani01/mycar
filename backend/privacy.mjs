import {randomUUID} from 'node:crypto';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const kinds=['access','rectification','deletion'],states=['received','verifying','resolved','rejected'];
const fail=(status,message)=>Object.assign(new Error(message),{status});
const textValid=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
const fields='p.id,p.user_id AS userId,p.kind,p.status,p.request_note AS requestNote,p.resolution_note AS resolutionNote,p.requested_at AS requestedAt,p.updated_at AS updatedAt,p.processed_at AS processedAt,u.full_name AS requester';
export function validatePrivacyRequest(body){
  if(!body||typeof body!=='object'||Array.isArray(body)||!kinds.includes(body.kind)||!UUID.test(body.clientKey||'')||!textValid(body.note,10,2000))return null;
  return {kind:body.kind,clientKey:body.clientKey,note:body.note.trim()};
}
export function installPrivacyRoutes(app,{db,authenticate,enabled=false}){
  app.use('/api/privacy-requests',(_req,res,next)=>{res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});next();});
  const route=handler=>async(req,res,next)=>{
    if(!enabled)return res.status(503).json({error:'Las solicitudes de privacidad requieren activar la migración 010 del servidor.'});
    try{await handler(req,res);}catch(error){if(error.status)return res.status(error.status).json({error:error.message});if(['ER_BAD_FIELD_ERROR','ER_NO_SUCH_TABLE'].includes(error.code))return res.status(503).json({error:'Las solicitudes de privacidad requieren la migración 010 del servidor.'});next(error);}
  };
  app.post('/api/privacy-requests',authenticate,route(async(req,res)=>{
    const input=validatePrivacyRequest(req.body);if(!input)throw fail(400,'Selecciona el tipo y describe tu solicitud en 10 a 2000 caracteres.');
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      await connection.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      const [previous]=await connection.execute('SELECT id,kind,request_note FROM privacy_requests WHERE user_id=? AND client_key=?',[req.user.id,input.clientKey]);
      if(previous.length){
        if(previous[0].kind!==input.kind||previous[0].request_note!==input.note)throw fail(409,'Ese envío ya se registró con otros datos. Actualiza la página y comprueba tu solicitud antes de enviar otra.');
        await connection.commit();begun=false;return res.json({id:previous[0].id,alreadyReceived:true});
      }
      const [open]=await connection.execute("SELECT id FROM privacy_requests WHERE user_id=? AND kind=? AND status IN ('received','verifying') LIMIT 1",[req.user.id,input.kind]);
      if(open.length)throw fail(409,'Ya tienes una solicitud de este tipo en revisión. Consulta su estado antes de enviar otra.');
      const [[{count}]]=await connection.execute('SELECT COUNT(*) AS count FROM privacy_requests WHERE user_id=? AND requested_at>=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 DAY)',[req.user.id]);
      if(count>=3)throw fail(429,'Ya enviaste tres solicitudes en las últimas 24 horas. Espera antes de enviar otra.');
      const id=randomUUID();
      await connection.execute('INSERT INTO privacy_requests (id,user_id,kind,client_key,request_note,requested_at,updated_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))',[id,req.user.id,input.kind,input.clientKey,input.note]);
      await connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),req.user.id,'privacy.received','privacy_request',id]);
      await connection.commit();begun=false;res.status(201).json({id});
    }catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  }));
  app.get('/api/privacy-requests',authenticate,route(async(req,res)=>{
    const admin=req.user.roles.includes('administrador'),status=req.query.status||'',offset=Number(req.query.offset||0);
    if(!['',...states].includes(status)||!Number.isInteger(offset)||offset<0||offset>100000)throw fail(400,'Filtro de solicitudes inválido.');
    const where=`WHERE ${admin?'':'p.user_id=? AND '}(?='' OR p.status=?)`,args=admin?[status,status]:[req.user.id,status,status];
    const [requests]=await db.execute(`SELECT ${fields} FROM privacy_requests p JOIN users u ON u.id=p.user_id ${where} ORDER BY p.requested_at DESC,p.id DESC LIMIT 25 OFFSET ${offset}`,args);
    const [[{total}]]=await db.execute(`SELECT COUNT(*) AS total FROM privacy_requests p ${where}`,args);
    res.json({requests,total,offset,limit:25});
  }));
  app.get('/api/privacy-requests/metrics',authenticate,route(async(req,res)=>{
    if(!req.user.roles.includes('administrador'))throw fail(403,'Solo el administrador puede consultar estos indicadores.');
    const [rows]=await db.execute('SELECT status,COUNT(*) AS count FROM privacy_requests GROUP BY status');
    res.json({counts:Object.fromEntries(states.map(status=>[status,Number(rows.find(row=>row.status===status)?.count||0)])),scope:'Solicitudes de privacidad persistidas; todas las fechas'});
  }));
  app.patch('/api/privacy-requests/:id',authenticate,route(async(req,res)=>{
    if(!req.user.roles.includes('administrador'))throw fail(403,'Solo el administrador puede gestionar solicitudes de privacidad.');
    const {status,note}=req.body||{};
    if(!UUID.test(req.params.id)||!['verifying','resolved','rejected'].includes(status)||!textValid(note,10,2000))throw fail(400,'Selecciona el estado y explica la revisión en 10 a 2000 caracteres.');
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      const [rows]=await connection.execute('SELECT user_id,status,resolution_note FROM privacy_requests WHERE id=? FOR UPDATE',[req.params.id]);
      if(!rows.length)throw fail(404,'No se encontró la solicitud.');
      const current=rows[0];
      if(current.status===status&&current.resolution_note===note.trim()){await connection.commit();begun=false;return res.status(204).end();}
      if(current.user_id===req.user.id)throw fail(403,'Otro administrador debe revisar tu propia solicitud.');
      if((current.status==='received'&&status!=='verifying')||['resolved','rejected'].includes(current.status))throw fail(409,'Revisa primero la solicitud. Una resolución final no se puede cambiar. Actualiza la lista.');
      const terminal=status==='resolved'||status==='rejected';
      await connection.execute(`UPDATE privacy_requests SET status=?,resolution_note=?,updated_at=UTC_TIMESTAMP(3),processed_at=${terminal?'UTC_TIMESTAMP(3)':'NULL'},processed_by=? WHERE id=?`,[status,note.trim(),req.user.id,req.params.id]);
      await connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),req.user.id,`privacy.${status}`,'privacy_request',req.params.id]);
      await connection.commit();begun=false;res.status(204).end();
    }catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  }));
}

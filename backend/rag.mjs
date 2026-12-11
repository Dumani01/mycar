import {createHash,randomUUID} from 'node:crypto';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const hash=value=>createHash('sha256').update(value).digest('hex');
const validText=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
const clean=value=>value.trim().normalize('NFC');
export const coverageKey=value=>clean(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ');
const unknown=value=>!value||/^(?:por confirmar|desconocid[oa]|sin (?:registrar|confirmar)|pendiente|unknown|n\/a|todas?|all|\*)$/i.test(value.trim());
const VERSION='mysql-fulltext-es-v1';

// Recuperación privada para el chat: solo fragmentos aprobados que coinciden
// exactamente con vehículo, año, mercado y versión. No admite cobertura parcial.
export async function retrieveApprovedVehicleEvidence({db,userId,vehicle,query,enabled=false}){
  if(!enabled||!db||!userId||!vehicle)return {outcome:'disabled',citations:[]};
  const missing=['make','model','modelYear','market','trimName'].filter(key=>unknown(String(vehicle[key]??'')));
  let outcome=missing.length?'missing_vehicle_details':'no_applicable_source',citations=[];
  if(!missing.length){
    const [docs]=await db.execute(`SELECT id,title,source_url AS sourceUrl,origin_label AS originLabel,edition,market,trim_name AS trimName,language_code AS languageCode,make,model FROM rag_documents WHERE status='approved' AND model_year=? AND make=? AND model=? AND market=? AND trim_name=? ORDER BY id`,[vehicle.modelYear,vehicle.make,vehicle.model,vehicle.market,vehicle.trimName]);
    const applicable=docs.filter(doc=>['make','model','market','trimName'].every(key=>coverageKey(doc[key])===coverageKey(vehicle[key])));
    if(applicable.length){
      outcome='no_matching_excerpt';const ids=applicable.map(doc=>doc.id);
      const [rows]=await db.execute(`SELECT id,document_id AS documentId,section_title AS section,page_start AS pageStart,page_end AS pageEnd,content,content_sha256 AS checksum,MATCH(content) AGAINST (? IN NATURAL LANGUAGE MODE) AS score FROM rag_chunks WHERE document_id IN (${ids.map(()=>'?').join(',')}) AND MATCH(content) AGAINST (? IN NATURAL LANGUAGE MODE)>0 ORDER BY score DESC,id LIMIT 4`,[query,...ids,query]);
      citations=rows.map((row,index)=>{const doc=applicable.find(item=>item.id===row.documentId);return {...row,number:index+1,title:doc.title,sourceUrl:doc.sourceUrl,originLabel:doc.originLabel,edition:doc.edition,market:doc.market,trimName:doc.trimName,languageCode:doc.languageCode};});
      if(citations.length)outcome='evidence';
    }
  }
  const version=db.dialect==='postgres'?'postgres-tsvector-simple-v1':VERSION;
  await db.execute('INSERT INTO rag_retrievals (id,user_id,vehicle_id,query_sha256,retriever_version,outcome,chunk_ids,occurred_at) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),userId,vehicle.id,hash(clean(query)),version,outcome,JSON.stringify(citations.map(item=>item.id))]);
  return {outcome,missing,citations};
}

// Fragmentos sin solapamiento: cada uno conserva la página y sección declaradas.
// La entrada es texto transcrito, no un extractor de PDF ni una verificación del fabricante.
export function prepareRagDocument(body){
  if(!body||typeof body!=='object'||Array.isArray(body))throw fail(400,'Faltan los datos de la fuente.');
  const sizes={title:200,manufacturer:120,originLabel:200,edition:120,market:80,make:80,model:120,trimName:120,languageCode:20};
  const doc={};
  for(const [key,max] of Object.entries(sizes)){
    if(!validText(body[key],1,max)||unknown(body[key]))throw fail(400,`Completa ${key} con un dato verificable.`);
    doc[key]=clean(body[key]);
  }
  if(!/^[a-z]{2}(?:-[A-Z]{2})?$/.test(doc.languageCode))throw fail(400,'Usa un idioma como es, es-CR o en.');
  if(!Number.isInteger(body.modelYear)||body.modelYear<1900||body.modelYear>2100)throw fail(400,'Indica un año válido.');
  doc.modelYear=body.modelYear;
  if(typeof body.sourceDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(body.sourceDate)||Number.isNaN(Date.parse(body.sourceDate))||new Date(body.sourceDate).toISOString().slice(0,10)!==body.sourceDate)throw fail(400,'Indica la fecha de la fuente.');
  doc.sourceDate=body.sourceDate;
  doc.sourceUrl=null;
  if(body.sourceUrl){
    try{const url=new URL(body.sourceUrl);if(url.protocol!=='https:'||url.username||url.password||url.href.length>1000)throw new Error();doc.sourceUrl=url.href;}
    catch{throw fail(400,'La fuente debe usar un enlace HTTPS sin credenciales.');}
  }
  if(!Array.isArray(body.pages)||!body.pages.length||body.pages.length>20)throw fail(400,'Añade de 1 a 20 páginas de texto por envío.');
  let total=0,last=0;const pages=[];const chunks=[];
  for(const page of body.pages){
    if(!page||!Number.isInteger(page.number)||page.number<=last||page.number>65535||!validText(page.section,1,160)||!validText(page.text,20,10000))throw fail(400,'Cada página necesita número creciente, sección y entre 20 y 10000 caracteres.');
    const text=clean(page.text).replace(/\r\n?/g,'\n');total+=text.length;last=page.number;
    if(total>24000)throw fail(400,'La fuente supera 24000 caracteres. Divide la carga por secciones.');
    const section=clean(page.section);pages.push({number:page.number,section,text});
    let rest=text;
    while(rest){
      let end=Math.min(1500,rest.length);
      if(end<rest.length){const space=rest.lastIndexOf(' ',end);if(space>1000)end=space;}
      const content=rest.slice(0,end).trim();rest=rest.slice(end).trim();
      if(content)chunks.push({section,pageStart:page.number,pageEnd:page.number,content,checksum:hash(content)});
    }
  }
  doc.contentSha256=hash(JSON.stringify(pages));
  // Mismo contenido+metadatos da la misma identidad aunque se reintente la carga.
  doc.fingerprint=hash(JSON.stringify(doc));
  return {doc,chunks};
}

const docFields=`id,title,manufacturer,source_url AS sourceUrl,origin_label AS originLabel,edition,market,make,model,model_year AS modelYear,trim_name AS trimName,language_code AS languageCode,source_date AS sourceDate,content_sha256 AS contentSha256,status,created_at AS createdAt,reviewed_at AS reviewedAt,review_note AS reviewNote`;
export function installRagRoutes(app,{db,authenticate,enabled=false}){
  const VERSION=db?.dialect==='postgres'?'postgres-tsvector-simple-v1':'mysql-fulltext-es-v1';
  const limits=new Map();
  const route=handler=>async(req,res,next)=>{
    res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    if(!enabled)return res.status(503).json({error:'La biblioteca documental requiere activar la migración 011 del servidor.'});
    try{await handler(req,res);}catch(error){if(error.status)return res.status(error.status).json({error:error.message});if(['ER_BAD_FIELD_ERROR','ER_NO_SUCH_TABLE'].includes(error.code))return res.status(503).json({error:'La biblioteca documental requiere la migración 011 del servidor.'});next(error);}
  };
  const admin=req=>{if(!req.user.roles.includes('administrador'))throw fail(403,'Solo el administrador puede gestionar fuentes.');};
  const admit=(user,kind,max,window)=>{
    const now=Date.now();for(const [key,value] of limits)if(value.until<=now)limits.delete(key);
    const key=`${kind}:${user}`,bucket=limits.get(key)||{count:0,until:now+window};
    if(bucket.count>=max||(!limits.has(key)&&limits.size>=10000))throw fail(429,'Alcanzaste el límite de consultas. Espera antes de volver a intentar.');
    bucket.count++;limits.set(key,bucket);
  };
  app.get('/api/rag/vehicles',authenticate,route(async(req,res)=>{
    const [vehicles]=await db.execute(`SELECT v.id,v.make,v.model,v.model_year AS modelYear,v.market,v.trim_name AS trimName,v.plate FROM vehicles v WHERE (?=1 OR v.owner_id=? OR (?=1 AND EXISTS (SELECT 1 FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id JOIN service_requests r ON r.id=e.request_id WHERE r.vehicle_id=v.id AND w.mechanic_id=?))) ORDER BY v.created_at DESC,v.id LIMIT 200`,[req.user.roles.includes('administrador')?1:0,req.user.id,req.user.roles.includes('mecanico')?1:0,req.user.id]);
    res.json({vehicles,limit:200});
  }));
  app.get('/api/rag/documents',authenticate,route(async(req,res)=>{
    admin(req);const offset=Number(req.query.offset||0);
    if(!Number.isInteger(offset)||offset<0||offset>100000)throw fail(400,'Página inválida.');
    const [documents]=await db.execute(`SELECT ${docFields} FROM rag_documents ORDER BY created_at DESC,id DESC LIMIT 25 OFFSET ${offset}`);
    const [[{total}]]=await db.execute('SELECT COUNT(*) AS total FROM rag_documents');res.json({documents,total,offset,limit:25});
  }));
  app.get('/api/rag/documents/:id',authenticate,route(async(req,res)=>{
    admin(req);if(!UUID.test(req.params.id))throw fail(400,'Fuente inválida.');
    const [[document]]=await db.execute(`SELECT ${docFields} FROM rag_documents WHERE id=?`,[req.params.id]);if(!document)throw fail(404,'No se encontró la fuente.');
    const [chunks]=await db.execute('SELECT id,ordinal,section_title AS section,page_start AS pageStart,page_end AS pageEnd,content,content_sha256 AS checksum FROM rag_chunks WHERE document_id=? ORDER BY ordinal',[document.id]);
    res.json({document,chunks});
  }));
  app.post('/api/rag/documents',authenticate,route(async(req,res)=>{
    admin(req);const {doc:d,chunks}=prepareRagDocument(req.body);admit(req.user.id,'ingest',20,86400000);
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      await connection.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      const [[previous]]=await connection.execute('SELECT id,status FROM rag_documents WHERE fingerprint=?',[d.fingerprint]);
      if(previous){await connection.commit();begun=false;return res.json({...previous,alreadyReceived:true});}
      const id=randomUUID();
      await connection.execute('INSERT INTO rag_documents (id,title,manufacturer,source_url,origin_label,edition,market,make,model,model_year,trim_name,language_code,source_date,content_sha256,fingerprint,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[id,d.title,d.manufacturer,d.sourceUrl,d.originLabel,d.edition,d.market,d.make,d.model,d.modelYear,d.trimName,d.languageCode,d.sourceDate,d.contentSha256,d.fingerprint,req.user.id]);
      for(const [ordinal,c] of chunks.entries())await connection.execute('INSERT INTO rag_chunks (id,document_id,ordinal,section_title,page_start,page_end,content,content_sha256) VALUES (?,?,?,?,?,?,?,?)',[randomUUID(),id,ordinal,c.section,c.pageStart,c.pageEnd,c.content,c.checksum]);
      await connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),req.user.id,'rag.ingested','rag_document',id]);
      await connection.commit();begun=false;res.status(201).json({id,status:'draft',chunks:chunks.length});
    }catch(error){if(begun)await connection.rollback();if(error.code==='ER_DUP_ENTRY'){const [[existing]]=await db.execute('SELECT id,status FROM rag_documents WHERE fingerprint=?',[d.fingerprint]);if(existing)return res.json({...existing,alreadyReceived:true});}throw error;}finally{connection.release();}
  }));
  app.patch('/api/rag/documents/:id',authenticate,route(async(req,res)=>{
    admin(req);const {status,note}=req.body||{};
    if(!UUID.test(req.params.id)||!['approved','withdrawn'].includes(status)||!validText(note,10,1000))throw fail(400,'Indica la decisión y una revisión de 10 a 1000 caracteres.');
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      const [[row]]=await connection.execute('SELECT status,review_note FROM rag_documents WHERE id=? FOR UPDATE',[req.params.id]);
      if(!row)throw fail(404,'No se encontró la fuente.');
      if(row.status===status&&row.review_note===clean(note)){await connection.commit();begun=false;return res.status(204).end();}
      if(row.status==='withdrawn'||(row.status==='approved'&&status!=='withdrawn'))throw fail(409,'Una fuente retirada no se reactiva. Registra una nueva edición revisada.');
      await connection.execute('UPDATE rag_documents SET status=?,review_note=?,reviewed_by=?,reviewed_at=UTC_TIMESTAMP(3) WHERE id=?',[status,clean(note),req.user.id,req.params.id]);
      await connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),req.user.id,`rag.${status}`,'rag_document',req.params.id]);
      await connection.commit();begun=false;res.status(204).end();
    }catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  }));
  app.post('/api/rag/retrieve',authenticate,route(async(req,res)=>{
    const {vehicleId,query}=req.body||{};
    if(!UUID.test(vehicleId||'')||!validText(query,3,500))throw fail(400,'Selecciona un vehículo y escribe una consulta de 3 a 500 caracteres.');
    admit(req.user.id,'retrieve',20,60000);
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      const [[v]]=await connection.execute(`SELECT v.id,v.make,v.model,v.model_year AS modelYear,v.market,v.trim_name AS trimName FROM vehicles v WHERE v.id=? AND (?=1 OR v.owner_id=? OR (?=1 AND EXISTS (SELECT 1 FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id JOIN service_requests r ON r.id=e.request_id WHERE r.vehicle_id=v.id AND w.mechanic_id=?))) FOR SHARE`,[vehicleId,req.user.roles.includes('administrador')?1:0,req.user.id,req.user.roles.includes('mecanico')?1:0,req.user.id]);
      if(!v)throw fail(404,'No se encontró un vehículo autorizado.');
      const missing=['make','model','modelYear','market','trimName'].filter(key=>unknown(String(v[key]||'')));
      let outcome=missing.length?'missing_vehicle_details':'no_applicable_source',citations=[];
      if(!missing.length){
        // Limitar primero las fuentes por cobertura. El bloqueo compartido se conserva
        // hasta registrar la recuperación; retirar una fuente espera este cierre.
        const [docs]=await connection.execute(`SELECT id,title,source_url AS sourceUrl,origin_label AS originLabel,edition,market,trim_name AS trimName,language_code AS languageCode,make,model FROM rag_documents WHERE status='approved' AND model_year=? AND make=? AND model=? AND market=? AND trim_name=? ORDER BY id FOR SHARE`,[v.modelYear,v.make,v.model,v.market,v.trimName]);
        const ids=docs.filter(d=>['make','model','market','trimName'].every(key=>coverageKey(d[key])===coverageKey(v[key]))).map(d=>d.id);
        if(ids.length){
          outcome='no_matching_excerpt';
          const [rows]=await connection.execute(`SELECT id,document_id AS documentId,section_title AS section,page_start AS pageStart,page_end AS pageEnd,content,content_sha256 AS checksum,MATCH(content) AGAINST (? IN NATURAL LANGUAGE MODE) AS score FROM rag_chunks WHERE document_id IN (${ids.map(()=>'?').join(',')}) AND MATCH(content) AGAINST (? IN NATURAL LANGUAGE MODE)>0 ORDER BY score DESC,id LIMIT 5`,[query,...ids,query]);
          citations=rows.map((row,index)=>{const d=docs.find(d=>d.id===row.documentId);return {...row,number:index+1,title:d.title,sourceUrl:d.sourceUrl,originLabel:d.originLabel,edition:d.edition,market:d.market,trimName:d.trimName,languageCode:d.languageCode};});
          if(citations.length)outcome='evidence';
        }
      }
      const id=randomUUID();await connection.execute('INSERT INTO rag_retrievals (id,user_id,vehicle_id,query_sha256,retriever_version,outcome,chunk_ids,occurred_at) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[id,req.user.id,v.id,hash(clean(query)),VERSION,outcome,JSON.stringify(citations.map(c=>c.id))]);
      await connection.commit();begun=false;
      res.json({id,retrieverVersion:VERSION,outcome,missing,citations,generation:false,message:{missing_vehicle_details:'Completa mercado y versión del vehículo antes de buscar un manual aplicable.',no_applicable_source:'Todavía no hay una fuente aprobada para este vehículo, año, mercado y versión.',no_matching_excerpt:'No se encontraron fragmentos con esas palabras. Prueba el nombre de la pieza o consulta al taller.',evidence:'Fragmentos de fuentes revisadas. Revisa la cita completa; todavía no se genera una respuesta con IA.'}[outcome]});
    }catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  }));
}

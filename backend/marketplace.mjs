import {randomUUID,createHash} from 'node:crypto';
import express from 'express';
import sharp from 'sharp';
import {withDatabaseContext} from './postgres.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const text=(value,min,max)=>typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
export function validateListing(body){
  if(!body||!UUID.test(body.vehicleId||'')||!UUID.test(body.clientKey||'')||!text(body.title,5,120)||!text(body.description,20,4000)||!text(body.location,2,120)||!['CRC','USD'].includes(body.currency)||typeof body.price!=='string'||!/^\d{1,12}(?:\.\d{1,2})?$/.test(body.price)||Number(body.price)<=0||Number(body.price)>999999999999.99||typeof body.includeMileage!=='boolean')throw fail(400,'Revisa vehículo, título, descripción, ubicación, moneda y precio positivo con hasta dos decimales.');
  if(!['email','phone'].includes(body.contactKind)||!text(body.contactValue,5,254)||(body.contactKind==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.contactValue.trim()))||(body.contactKind==='phone'&&!/^\+?[\d ()-]{7,24}$/.test(body.contactValue.trim())))throw fail(400,'Indica un teléfono o correo válido que quieras mostrar en el anuncio.');
  return {vehicleId:body.vehicleId,clientKey:body.clientKey,title:body.title.trim(),description:body.description.trim(),location:body.location.trim(),currency:body.currency,price:body.price,includeMileage:body.includeMileage,contactKind:body.contactKind,contactValue:body.contactValue.trim()};
}
export async function normalizeListingPhoto(buffer){
  if(!Buffer.isBuffer(buffer)||buffer.length<12||buffer.length>5*1024*1024)throw fail(400,'Selecciona una foto JPEG, PNG o WebP de hasta 5 MB.');
  const jpeg=buffer[0]===255&&buffer[1]===216&&buffer[2]===255,png=buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),webp=buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP';
  if(!jpeg&&!png&&!webp)throw fail(400,'Ese archivo no es una foto JPEG, PNG o WebP.');
  try{
    const image=sharp(buffer,{limitInputPixels:20000000,failOn:'warning',animated:false});const metadata=await image.metadata();
    if(!['jpeg','png','webp'].includes(metadata.format)||(metadata.pages||1)>1)throw new Error();
    // Reencode sin EXIF/XMP/GPS ni contenido activo; no conservar metadatos originales.
    const {data,info}=await image.rotate().resize({width:1600,height:1200,fit:'inside',withoutEnlargement:true}).webp({quality:82}).timeout({seconds:5}).toBuffer({resolveWithObject:true});
    if(data.length>3000000)throw new Error();return {data,width:info.width,height:info.height,checksum:digest(data)};
  }catch{throw fail(400,'No se pudo procesar esa foto. Usa una imagen estática de hasta 20 megapíxeles.');}
}
const fields=`l.id,l.revision_no AS revision,l.status,l.title,l.description,l.price,l.currency_code AS currency,l.location_label AS location,l.make,l.model,l.model_year AS modelYear,l.mileage_km AS mileageKm,l.published_at AS publishedAt,l.updated_at AS updatedAt`;
export function installMarketplaceRoutes(app,{db,authenticate,enabled=false}){
  const buckets=new Map();let processing=0;
  const admit=(key,max=60)=>{const now=Date.now();for(const [k,v] of buckets)if(v.until<=now)buckets.delete(k);const value=buckets.get(key)||{count:0,until:now+60000};if(value.count>=max||(!buckets.has(key)&&buckets.size>=10000))throw fail(429,'Demasiadas consultas. Espera un minuto y vuelve a intentar.');value.count++;buckets.set(key,value);};
  const route=handler=>async(req,res,next)=>{
    res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    if(!enabled)return res.status(503).json({error:'El marketplace requiere activar la migración 012 del servidor.'});
    try{admit(`${req.user?.id||req.ip}:${req.method}`,req.method==='GET'?240:60);const run=()=>handler(req,res);if(req.user)await run();else await withDatabaseContext({scope:'marketplace_public'},run);}catch(error){if(error.status)return res.status(error.status).json({error:error.message});if(['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR'].includes(error.code))return res.status(503).json({error:'El marketplace requiere la migración 012 del servidor.'});next(error);}
  };
  const owner=req=>{if(!req.user.roles.includes('propietario'))throw fail(403,'Solo una cuenta de propietario puede preparar anuncios de sus vehículos.');};
  const audit=(connection,user,action,id)=>connection.execute('INSERT INTO audit_events (id,actor_id,action,entity_type,entity_id,occurred_at) VALUES (?,?,?,?,?,UTC_TIMESTAMP(3))',[randomUUID(),user,`marketplace.${action}`,'marketplace_listing',id]);
  const transaction=handler=>async(req,res)=>{
    const connection=await db.getConnection();let begun=false;try{await connection.beginTransaction();begun=true;const result=await handler(req,connection);await connection.commit();begun=false;res.json(result);}catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  };
  const mine=async(connection,id,user,lock=true)=>{
    if(!UUID.test(id||''))throw fail(400,'Anuncio inválido.');
    const [[row]]=await connection.execute(`SELECT l.*,v.owner_id AS currentOwner FROM marketplace_listings l JOIN vehicles v ON v.id=l.vehicle_id WHERE l.id=? AND l.seller_id=? ${lock?'FOR UPDATE':''}`,[id,user]);
    if(!row||row.currentOwner!==user)throw fail(404,'No se encontró un anuncio de tu cuenta.');return row;
  };
  const photos=async(connection,id)=>{const [rows]=await connection.execute('SELECT id,position_no AS position,width_px AS width,height_px AS height FROM marketplace_photos WHERE listing_id=? ORDER BY position_no',[id]);return rows;};
  app.get('/api/marketplace',route(async(req,res)=>{
    const {q='',make='',currency='',min='',max='',year='',offset='0',sort='recent'}=req.query;
    if([q,make,currency,min,max,year,offset,sort].some(v=>typeof v!=='string')||q.length>100||make.length>80||!['','CRC','USD'].includes(currency)||!['recent','price_asc','price_desc'].includes(sort)||(!currency&&(min||max||sort!=='recent'))||[min,max].some(v=>v&&!/^\d{1,12}(?:\.\d{1,2})?$/.test(v))||(year&&(!/^\d{4}$/.test(year)||Number(year)<1886||Number(year)>2100))||!/^\d{1,6}$/.test(offset)||Number(offset)>100000||(min&&max&&Number(min)>Number(max)))throw fail(400,'Revisa los filtros. Para comparar precios selecciona una moneda.');
    const escaped=`%${q.replace(/[!%_]/g,'!$&')}%`;
    const where=`FROM marketplace_listings l JOIN users u ON u.id=l.seller_id WHERE l.status='published' AND u.is_active=1 AND (?='' OR l.title LIKE ? ESCAPE '!' OR l.make LIKE ? ESCAPE '!' OR l.model LIKE ? ESCAPE '!') AND (?='' OR l.make=?) AND (?='' OR l.currency_code=?) AND (?='' OR l.price>=?) AND (?='' OR l.price<=?) AND (?='' OR l.model_year=?)`;
    const args=[q,escaped,escaped,escaped,make,make,currency,currency,min,min||'0',max,max||'0',year,Number(year)||0];
    const order=sort==='price_asc'?'l.price ASC':sort==='price_desc'?'l.price DESC':'l.published_at DESC';
    const [listings]=await db.execute(`SELECT ${fields},(SELECT p.id FROM marketplace_photos p WHERE p.listing_id=l.id ORDER BY p.position_no LIMIT 1) AS coverPhotoId ${where} ORDER BY ${order},l.id DESC LIMIT 24 OFFSET ${Number(offset)}`,args);
    const [[{total}]]=await db.execute(`SELECT COUNT(*) AS total ${where}`,args);const [makes]=await db.execute("SELECT DISTINCT l.make FROM marketplace_listings l JOIN users u ON u.id=l.seller_id WHERE l.status='published' AND u.is_active=1 ORDER BY l.make LIMIT 100");
    res.json({listings,total,offset:Number(offset),limit:24,makes:makes.map(v=>v.make)});
  }));
  app.get('/api/marketplace/mine',authenticate,route(async(req,res)=>{
    owner(req);
    const {offset='0',limit='24'}=req.query;
    if(typeof offset!=='string'||typeof limit!=='string'||!/^\d{1,10}$/.test(offset)||Number(offset)>2147483647||!/^\d{1,3}$/.test(limit)||Number(limit)<1||Number(limit)>100)throw fail(400,'Indica un desplazamiento válido y un tamaño de página entre 1 y 100.');
    const start=Number(offset),size=Number(limit);
    const [listings]=await db.execute(`SELECT ${fields},l.vehicle_id AS vehicleId,l.contact_kind AS contactKind,l.contact_value AS contactValue FROM marketplace_listings l WHERE seller_id=? ORDER BY updated_at DESC,l.id DESC LIMIT ${size} OFFSET ${start}`,[req.user.id]);
    const [[{total}]]=await db.execute('SELECT COUNT(*) AS total FROM marketplace_listings WHERE seller_id=?',[req.user.id]);
    const grouped=new Map(listings.map(l=>[l.id,[]]));
    if(listings.length){
      const [rows]=await db.execute(`SELECT listing_id AS listingId,id,position_no AS position,width_px AS width,height_px AS height FROM marketplace_photos WHERE listing_id IN (${listings.map(()=>'?').join(',')}) ORDER BY listing_id,position_no,id`,listings.map(l=>l.id));
      for(const {listingId,...photo}of rows)grouped.get(listingId)?.push(photo);
    }
    for(const listing of listings)listing.photos=grouped.get(listing.id);
    const hasMore=start+listings.length<Number(total);
    res.json({listings,total:Number(total),offset:start,limit:size,hasMore,nextOffset:hasMore?start+listings.length:null});
  }));
  app.post('/api/marketplace/mine',authenticate,route(async(req,res)=>{
    owner(req);const input=validateListing(req.body);const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;await connection.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[req.user.id]);
      const inputHash=digest(JSON.stringify(input));
      const [[previous]]=await connection.execute('SELECT id,input_sha256 AS inputHash FROM marketplace_listings WHERE seller_id=? AND client_key=?',[req.user.id,input.clientKey]);
      if(previous){if(previous.inputHash!==inputHash)throw fail(409,'Ese envío ya corresponde a otro contenido. Consulta Mis publicaciones y edita el borrador existente.');await connection.commit();begun=false;return res.json({id:previous.id,alreadyReceived:true});}
      const [[v]]=await connection.execute('SELECT id,make,model,model_year FROM vehicles WHERE id=? AND owner_id=? FOR SHARE',[input.vehicleId,req.user.id]);if(!v)throw fail(404,'No se encontró ese vehículo en tu garaje.');
      const [[existing]]=await connection.execute('SELECT id FROM marketplace_listings WHERE vehicle_id=?',[v.id]);if(existing)throw fail(409,'Este vehículo ya tiene un anuncio. Ábrelo en Mis publicaciones.');
      const [[{count}]]=await connection.execute('SELECT COUNT(*) AS count FROM marketplace_listings WHERE seller_id=? AND created_at>=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 DAY)',[req.user.id]);if(count>=5)throw fail(429,'Puedes preparar hasta cinco anuncios nuevos en 24 horas.');
      let mileage=null;if(input.includeMileage){const [[row]]=await connection.execute('SELECT MAX(value_km) AS km FROM mileage_readings WHERE vehicle_id=?',[v.id]);mileage=row.km;}
      const id=randomUUID();await connection.execute('INSERT INTO marketplace_listings (id,seller_id,vehicle_id,client_key,input_sha256,title,description,price,currency_code,location_label,contact_kind,contact_value,make,model,model_year,mileage_km,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3))',[id,req.user.id,v.id,input.clientKey,inputHash,input.title,input.description,input.price,input.currency,input.location,input.contactKind,input.contactValue,v.make,v.model,v.model_year,mileage]);
      await audit(connection,req.user.id,'draft',id);await connection.commit();begun=false;res.status(201).json({id});
    }catch(error){if(begun)await connection.rollback();if(error.code==='ER_DUP_ENTRY')throw fail(409,'El vehículo ya tiene un anuncio. Actualiza Mis publicaciones.');throw error;}finally{connection.release();}
  }));
  app.put('/api/marketplace/mine/:id',authenticate,route(transaction(async(req,connection)=>{
    owner(req);const row=await mine(connection,req.params.id,req.user.id);
    if(!['draft','paused'].includes(row.status))throw fail(409,'Pausa el anuncio antes de editar la ficha.');
    if(req.body?.revision!==row.revision_no)throw fail(409,'El anuncio cambió. Actualiza Mis publicaciones antes de editar.');
    const v=validateListing({...req.body,vehicleId:row.vehicle_id,clientKey:row.client_key});
    let mileage=null;if(v.includeMileage){const [[latest]]=await connection.execute('SELECT MAX(value_km) AS km FROM mileage_readings WHERE vehicle_id=?',[row.vehicle_id]);mileage=latest.km;}
    await connection.execute('UPDATE marketplace_listings SET title=?,description=?,price=?,currency_code=?,location_label=?,contact_kind=?,contact_value=?,mileage_km=?,revision_no=revision_no+1,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[v.title,v.description,v.price,v.currency,v.location,v.contactKind,v.contactValue,mileage,row.id]);await audit(connection,req.user.id,'edited',row.id);return {revision:row.revision_no+1};
  })));
  app.patch('/api/marketplace/mine/:id',authenticate,route(transaction(async(req,connection)=>{
    owner(req);const {status,revision,acknowledge}=req.body||{};if(!['published','paused','sold','withdrawn'].includes(status)||!Number.isInteger(revision)||revision<1)throw fail(400,'Selecciona un estado válido del anuncio.');
    const row=await mine(connection,req.params.id,req.user.id);if(row.status===status)return {revision:row.revision_no,status};
    if(row.revision_no!==revision)throw fail(409,'El anuncio cambió. Actualiza Mis publicaciones antes de continuar.');
    if(['sold','withdrawn'].includes(row.status)||status==='paused'&&row.status!=='published'||status==='sold'&&!['published','paused'].includes(row.status))throw fail(409,'Ese cambio de estado no está permitido.');
    if(status==='published'){
      if(acknowledge!==true)throw fail(400,'Revisa la ficha y confirma qué datos quieres publicar.');
      const list=await photos(connection,row.id);if(!list.length)throw fail(409,'Añade al menos una foto propia antes de publicar.');
    }
    await connection.execute(`UPDATE marketplace_listings SET status=?,revision_no=revision_no+1,updated_at=UTC_TIMESTAMP(3)${status==='published'?',published_at=UTC_TIMESTAMP(3),privacy_ack_at=UTC_TIMESTAMP(3)':''} WHERE id=?`,[status,row.id]);await audit(connection,req.user.id,status,row.id);return {status,revision:row.revision_no+1};
  })));
  app.post('/api/marketplace/mine/:id/photos',authenticate,express.raw({type:['image/jpeg','image/png','image/webp'],limit:'5mb'}),route(async(req,res)=>{
    owner(req);admit(`photo:${req.user.id}`,12);if(processing>=2)throw fail(429,'Hay fotos procesándose. Vuelve a intentar en unos segundos.');
    // Comprobar titularidad antes de decodificar contenido costoso.
    const initial=await mine(db,req.params.id,req.user.id,false);if(!['draft','paused'].includes(initial.status))throw fail(409,'Pausa el anuncio antes de añadir fotos.');
    processing++;let photo;try{photo=await normalizeListingPhoto(req.body);}finally{processing--;}
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;const row=await mine(connection,req.params.id,req.user.id);if(!['draft','paused'].includes(row.status))throw fail(409,'El anuncio cambió. Paúsalo para añadir fotos.');
      const [[previous]]=await connection.execute('SELECT id FROM marketplace_photos WHERE listing_id=? AND content_sha256=?',[row.id,photo.checksum]);if(previous){await connection.commit();begun=false;return res.json({id:previous.id,alreadyReceived:true});}
      const existing=await photos(connection,row.id),position=[1,2,3,4,5,6].find(n=>!existing.some(p=>p.position===n));if(!position)throw fail(409,'El anuncio ya tiene seis fotos.');
      const id=randomUUID();await connection.execute('INSERT INTO marketplace_photos (id,listing_id,position_no,image_data,content_sha256,width_px,height_px,created_at) VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))',[id,row.id,position,photo.data,photo.checksum,photo.width,photo.height]);
      await connection.execute('UPDATE marketplace_listings SET revision_no=revision_no+1,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[row.id]);await audit(connection,req.user.id,'photo',row.id);await connection.commit();begun=false;res.status(201).json({id});
    }catch(error){if(begun)await connection.rollback();throw error;}finally{connection.release();}
  }));
  app.delete('/api/marketplace/mine/:id/photos/:photoId',authenticate,route(transaction(async(req,connection)=>{
    owner(req);const row=await mine(connection,req.params.id,req.user.id);if(!['draft','paused'].includes(row.status))throw fail(409,'Pausa el anuncio antes de quitar fotos.');
    if(!UUID.test(req.params.photoId))throw fail(400,'Foto inválida.');
    const [removed]=await connection.execute('DELETE FROM marketplace_photos WHERE id=? AND listing_id=?',[req.params.photoId,row.id]);
    if(removed.affectedRows){await connection.execute('UPDATE marketplace_listings SET revision_no=revision_no+1,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[row.id]);await audit(connection,req.user.id,'photo_removed',row.id);}return {removed:true};
  })));
  const image=privatePhoto=>route(async(req,res)=>{
    if(!UUID.test(req.params.id)||!UUID.test(req.params.photoId))throw fail(404,'Foto no disponible.');
    const [rows]=await db.execute(`SELECT p.image_data AS data FROM marketplace_photos p JOIN marketplace_listings l ON l.id=p.listing_id JOIN users u ON u.id=l.seller_id WHERE l.id=? AND p.id=? AND u.is_active=1 AND ${privatePhoto?'l.seller_id=?':"l.status='published'"}`,[req.params.id,req.params.photoId,...(privatePhoto?[req.user.id]:[])]);
    if(!rows.length)throw fail(404,'Foto no disponible.');res.set({'Content-Type':'image/webp','Content-Security-Policy':"default-src 'none'; sandbox"});res.send(rows[0].data);
  });
  app.get('/api/marketplace/mine/:id/photos/:photoId',authenticate,image(true));
  app.get('/api/marketplace/:id/photos/:photoId',image(false));
  app.get('/api/marketplace/:id',route(async(req,res)=>{
    if(!UUID.test(req.params.id))throw fail(404,'Anuncio no disponible.');
    const [[listing]]=await db.execute(`SELECT ${fields},l.contact_kind AS contactKind,l.contact_value AS contactValue FROM marketplace_listings l JOIN users u ON u.id=l.seller_id WHERE l.id=? AND l.status='published' AND u.is_active=1`,[req.params.id]);if(!listing)throw fail(404,'Este anuncio ya no está disponible.');
    listing.photos=await photos(db,listing.id);res.json({listing});
  }));
}

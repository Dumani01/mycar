import {randomUUID} from 'node:crypto';

const FIFTEEN_DAYS_MS=15*24*60*60*1000;
const toSqlUtc=date=>date.toISOString().slice(0,23).replace('T',' ');
const fromSqlUtc=value=>value instanceof Date?value:new Date(`${String(value).replace(' ','T').replace(/Z$/,'')}Z`);
const fail=(status,error)=>Object.assign(new Error(error),{status});
const cents=value=>{const [major,minor='']=String(value).split('.');return BigInt(major)*100n+BigInt(minor.padEnd(2,'0'));};
const money=value=>`${value/100n}.${String(value%100n).padStart(2,'0')}`;
const adminOnly=(req,res,next)=>req.user.roles.includes('administrador')?next():res.status(403).json({error:'Solo el administrador puede emitir presupuestos.'});
const ownerOnly=(req,res,next)=>req.user.roles.includes('propietario')?next():res.status(403).json({error:'Solo el propietario puede decidir su presupuesto.'});

export function calculateEstimate(lines){
  let subtotal=0n,vat=0n;
  const details=lines.map(line=>{
    const base=cents(line.unitPrice)*BigInt(line.quantity);
    const tax=(base*13n+50n)/100n;
    subtotal+=base;vat+=tax;
    return {...line,lineSubtotal:money(base),lineVat:money(tax),lineTotal:money(base+tax)};
  });
  return {lines:details,subtotal:money(subtotal),vat:money(vat),total:money(subtotal+vat),vatRate:'0.1300'};
}

export function installEstimateRoutes(app,{db,authenticate}){
  app.post('/api/requests/:id/estimates',authenticate,adminOnly,async(req,res,next)=>{
    const {currency,lines}=req.body||{};
    if(!['CRC','USD'].includes(currency)||!Array.isArray(lines)||lines.length<1||lines.length>30||lines.some(line=>!line||typeof line.serviceId!=='string'||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>99))return res.status(400).json({error:'Selecciona CRC o USD y de 1 a 30 partidas con cantidades enteras entre 1 y 99.'});
    const connection=await db.getConnection();let started=false;
    try{
      await connection.beginTransaction();started=true;
      const [requests]=await connection.execute('SELECT id,status FROM service_requests WHERE id=? FOR UPDATE',[req.params.id]);
      if(!requests.length)throw fail(404,'No se encontró la solicitud.');
      if(requests[0].status!=='confirmed')throw fail(409,'Confirma la cita antes de emitir un presupuesto.');
      const [previousRows]=await connection.execute('SELECT id,status,version_no AS versionNo,valid_until AS validUntil FROM estimates WHERE request_id=? ORDER BY version_no DESC LIMIT 1',[req.params.id]);
      const previous=previousRows[0];
      if(previous?.status==='approved')throw fail(409,'El presupuesto aprobado no se puede reemplazar. Registra el trabajo adicional por separado.');
      if(previous?.status==='sent'&&fromSqlUtc(previous.validUntil).getTime()>Date.now())throw fail(409,'Hay un presupuesto vigente pendiente de decisión.');
      const snapshot=[];
      for(const item of lines){
        const [rows]=await connection.execute('SELECT s.id,s.name,s.category,p.unit_price AS unitPrice FROM service_catalog s JOIN service_prices p ON p.service_id=s.id AND p.currency_code=? WHERE s.id=? AND s.is_active=1',[currency,item.serviceId]);
        const service=rows[0];
        if(!service)throw fail(422,`No hay precio ${currency} confirmado para una partida.`);
        snapshot.push({serviceId:service.id,description:service.name,category:service.category,quantity:item.quantity,unitPrice:String(service.unitPrice)});
      }
      const calculated=calculateEstimate(snapshot);
      if(previous?.status==='sent')await connection.execute("UPDATE estimates SET status='superseded' WHERE id=?",[previous.id]);
      const id=randomUUID(),validUntil=new Date(Date.now()+FIFTEEN_DAYS_MS),versionNo=(previous?.versionNo||0)+1;
      await connection.execute("INSERT INTO estimates (id,request_id,version_no,currency_code,status,created_by,sent_at,valid_until) VALUES (?,?,?,?, 'sent',?,UTC_TIMESTAMP(3),?)",[id,req.params.id,versionNo,currency,req.user.id,toSqlUtc(validUntil)]);
      for(let index=0;index<calculated.lines.length;index++){
        const line=calculated.lines[index];
        await connection.execute('INSERT INTO estimate_lines (id,estimate_id,service_id,position_no,description,category,quantity,unit_price,vat_rate) VALUES (?,?,?,?,?,?,?,?,?)',[randomUUID(),id,line.serviceId,index+1,line.description,line.category,line.quantity,line.unitPrice,'0.1300']);
      }
      await connection.commit();started=false;
      res.status(201).json({estimate:{id,requestId:req.params.id,versionNo,currency,status:'sent',validUntil:validUntil.toISOString(),...calculated}});
    }catch(error){if(started)await connection.rollback();if(error.status)return res.status(error.status).json({error:error.message});next(error);}
    finally{connection.release();}
  });

  app.get('/api/requests/:id/estimates',authenticate,async(req,res,next)=>{
    try{
      const [requests]=await db.execute('SELECT requester_id AS requesterId FROM service_requests WHERE id=?',[req.params.id]);
      if(!requests.length||!req.user.roles.includes('administrador')&&requests[0].requesterId!==req.user.id)return res.status(404).json({error:'No se encontró la solicitud.'});
      const [estimates]=await db.execute('SELECT id,version_no AS versionNo,currency_code AS currency,status,valid_until AS validUntil,owner_note AS ownerNote FROM estimates WHERE request_id=? ORDER BY version_no DESC',[req.params.id]);
      const full=[];
      for(const estimate of estimates){
        const [lines]=await db.execute('SELECT service_id AS serviceId,description,category,quantity,unit_price AS unitPrice FROM estimate_lines WHERE estimate_id=? ORDER BY position_no',[estimate.id]);
        const prepared=lines.map(line=>({...line,quantity:Number(line.quantity),unitPrice:String(line.unitPrice)}));
        full.push({...estimate,validUntil:estimate.validUntil?fromSqlUtc(estimate.validUntil).toISOString():null,...calculateEstimate(prepared)});
      }
      res.json({estimates:full});
    }catch(error){next(error);}
  });

  app.post('/api/estimates/:id/decision',authenticate,ownerOnly,async(req,res,next)=>{
    const {decision,note=''}=req.body||{};
    if(!['approved','rejected'].includes(decision)||typeof note!=='string'||note.length>2000)return res.status(400).json({error:'Indica aprobación o rechazo y una nota de hasta 2000 caracteres.'});
    const connection=await db.getConnection();let started=false;
    try{
      await connection.beginTransaction();started=true;
      const [rows]=await connection.execute('SELECT e.id,e.status,e.valid_until AS validUntil,r.requester_id AS requesterId FROM estimates e JOIN service_requests r ON r.id=e.request_id WHERE e.id=? FOR UPDATE',[req.params.id]);
      const estimate=rows[0];
      if(!estimate||estimate.requesterId!==req.user.id)throw fail(404,'No se encontró el presupuesto en tu cuenta.');
      if(estimate.status!=='sent')throw fail(409,'Este presupuesto ya fue decidido.');
      if(decision==='approved'&&fromSqlUtc(estimate.validUntil).getTime()<=Date.now())throw fail(409,'El presupuesto venció. Solicita una nueva propuesta.');
      await connection.execute('UPDATE estimates SET status=?,decided_by=?,decided_at=UTC_TIMESTAMP(3),owner_note=? WHERE id=?',[decision,req.user.id,note.trim()||null,estimate.id]);
      await connection.commit();started=false;
      res.json({estimate:{id:estimate.id,status:decision,ownerNote:note.trim()||null}});
    }catch(error){if(started)await connection.rollback();if(error.status)return res.status(error.status).json({error:error.message});next(error);}
    finally{connection.release();}
  });
}

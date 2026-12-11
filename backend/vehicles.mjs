import {randomUUID} from 'node:crypto';
import {resolveCommonsPhoto} from './vehicle-photos.mjs';

const platePattern=/^[A-Z0-9 -]{2,24}$/;
const vinPattern=/^[A-HJ-NPR-Z0-9]{17}$/;
const ownerOnly=(req,res,next)=>req.user.roles.includes('propietario')?next():res.status(403).json({error:'Solo un propietario puede gestionar sus vehículos.'});

export function installVehicleRoutes(app,{db,authenticate,fetchImpl=fetch}){
  app.put('/api/vehicles/:id/photo',authenticate,ownerOnly,async(req,res,next)=>{
    const {sourceUrl}=req.body||{};
    if(typeof sourceUrl!=='string'||sourceUrl.length>1024)return res.status(400).json({error:'Selecciona una fuente válida para la fotografía.'});
    try{
      const [vehicles]=await db.execute('SELECT id FROM vehicles WHERE id=? AND owner_id=?',[req.params.id,req.user.id]);
      if(!vehicles.length)return res.status(404).json({error:'No se encontró el vehículo en tu cuenta.'});
      const photo=await resolveCommonsPhoto(sourceUrl,{fetchImpl});
      await db.execute('UPDATE vehicles SET photo_url=?,photo_author=?,photo_source_url=?,photo_license=? WHERE id=? AND owner_id=?',[photo.photoUrl,photo.photoAuthor,photo.photoSourceUrl,photo.photoLicense,req.params.id,req.user.id]);
      res.json({photo});
    }catch(error){if(error.status)return res.status(error.status).json({error:error.message});if(['TimeoutError','AbortError'].includes(error.name)||error instanceof TypeError)return res.status(502).json({error:'No se pudo consultar la fuente de la foto. Intenta de nuevo.'});next(error);}
  });
  app.get('/api/vehicles/:id/mileage',authenticate,ownerOnly,async(req,res)=>{
    const [vehicles]=await db.execute('SELECT id FROM vehicles WHERE id=? AND owner_id=?',[req.params.id,req.user.id]);
    if(!vehicles.length)return res.status(404).json({error:'No se encontró el vehículo en tu cuenta.'});
    const [readings]=await db.execute('SELECT id,value_km AS valueKm,source,recorded_at AS recordedAt FROM mileage_readings WHERE vehicle_id=? ORDER BY recorded_at DESC,value_km DESC,id DESC LIMIT 50',[req.params.id]);
    res.json({readings});
  });
  app.post('/api/vehicles/:id/mileage',authenticate,ownerOnly,async(req,res,next)=>{
    const {valueKm}=req.body||{};
    if(!Number.isInteger(valueKm)||valueKm<0||valueKm>4294967295)return res.status(400).json({error:'Indica un kilometraje entero, igual o mayor que cero.'});
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      const [vehicles]=await connection.execute('SELECT id FROM vehicles WHERE id=? AND owner_id=? FOR UPDATE',[req.params.id,req.user.id]);
      if(!vehicles.length){await connection.rollback();begun=false;return res.status(404).json({error:'No se encontró el vehículo en tu cuenta.'});}
      const [latest]=await connection.execute('SELECT MAX(value_km) AS valueKm FROM mileage_readings WHERE vehicle_id=?',[req.params.id]);
      if(latest[0]?.valueKm!==null&&latest[0]?.valueKm!==undefined&&valueKm<Number(latest[0].valueKm)){await connection.rollback();begun=false;return res.status(409).json({error:'El kilometraje no puede ser menor que la última lectura registrada.'});}
      const id=randomUUID();
      await connection.execute("INSERT INTO mileage_readings (id,vehicle_id,value_km,source,recorded_by) VALUES (?,?,?,'declared',?)",[id,req.params.id,valueKm,req.user.id]);
      await connection.commit();begun=false;
      res.status(201).json({reading:{id,valueKm,source:'declared'}});
    }catch(error){if(begun)await connection.rollback();next(error);}
    finally{connection.release();}
  });
  app.get('/api/vehicles',authenticate,ownerOnly,async(req,res)=>{
    const [rows]=await db.execute('SELECT id,make,model,model_year AS modelYear,plate,vin,market,trim_name AS trimName,photo_url AS photoUrl,photo_author AS photoAuthor,photo_source_url AS photoSourceUrl,photo_license AS photoLicense FROM vehicles WHERE owner_id=? ORDER BY created_at DESC,id DESC',[req.user.id]);
    res.json({vehicles:rows});
  });
  app.post('/api/vehicles',authenticate,ownerOnly,async(req,res)=>{
    const {make,model,modelYear,plate,vin,market,trimName}=req.body||{};
    const cleanMake=typeof make==='string'?make.trim():'';
    const cleanModel=typeof model==='string'?model.trim():'';
    const cleanPlate=typeof plate==='string'?plate.trim().toUpperCase():'';
    const cleanVin=typeof vin==='string'?vin.trim().toUpperCase():'';
    const cleanMarket=typeof market==='string'?market.trim():'';
    const cleanTrim=typeof trimName==='string'?trimName.trim():'';
    if(!cleanMake||cleanMake.length>80||!cleanModel||cleanModel.length>80||!Number.isInteger(modelYear)||modelYear<1886||modelYear>2100||!platePattern.test(cleanPlate)||(cleanVin&&!vinPattern.test(cleanVin))||cleanMarket.length>80||cleanTrim.length>120)return res.status(400).json({error:'Revisa marca, modelo, año, placa, VIN, mercado y versión del vehículo.'});
    const id=randomUUID();
    try{
      await db.execute('INSERT INTO vehicles (id,owner_id,make,model,model_year,plate,vin,market,trim_name) VALUES (?,?,?,?,?,?,?,?,?)',[id,req.user.id,cleanMake,cleanModel,modelYear,cleanPlate,cleanVin||null,cleanMarket||null,cleanTrim||null]);
    }catch(error){
      if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'Ya existe un vehículo con esa placa en tu cuenta.'});
      throw error;
    }
    res.status(201).json({vehicle:{id,make:cleanMake,model:cleanModel,modelYear,plate:cleanPlate,vin:cleanVin||null,market:cleanMarket||null,trimName:cleanTrim||null,photoUrl:null,photoAuthor:null,photoSourceUrl:null,photoLicense:null}});
  });
  app.delete('/api/vehicles/:id',authenticate,ownerOnly,async(req,res,next)=>{
    const connection=await db.getConnection();let begun=false;
    try{
      await connection.beginTransaction();begun=true;
      const [vehicles]=await connection.execute('SELECT id FROM vehicles WHERE id=? AND owner_id=? FOR UPDATE',[req.params.id,req.user.id]);
      if(!vehicles.length){await connection.rollback();begun=false;return res.status(404).json({error:'No se encontró el vehículo en tu cuenta.'});}

      const dependencies=[
        {sql:'SELECT id FROM service_requests WHERE vehicle_id=? LIMIT 1',label:'solicitudes o historial del taller'},
        {sql:'SELECT id FROM rag_retrievals WHERE vehicle_id=? LIMIT 1',label:'registros de consultas de asistencia'},
        {sql:'SELECT id FROM marketplace_listings WHERE vehicle_id=? LIMIT 1',label:'un anuncio del marketplace'},
      ];
      const blockedBy=[];
      for(const dependency of dependencies){
        const [rows]=await connection.execute(dependency.sql,[req.params.id]);
        if(rows.length)blockedBy.push(dependency.label);
      }
      if(blockedBy.length){
        await connection.rollback();begun=false;
        return res.status(409).json({error:`No se puede eliminar este vehículo porque conserva ${blockedBy.join(', ')}. Estos datos se mantienen para proteger tu historial.`});
      }

      await connection.execute('DELETE FROM mileage_readings WHERE vehicle_id=?',[req.params.id]);
      await connection.execute('DELETE FROM vehicles WHERE id=? AND owner_id=?',[req.params.id,req.user.id]);
      await connection.commit();begun=false;
      res.json({deleted:true});
    }catch(error){if(begun)await connection.rollback();next(error);}
    finally{connection.release();}
  });
}

import {randomUUID} from 'node:crypto';

const platePattern=/^[A-Z0-9 -]{2,24}$/;
const vinPattern=/^[A-HJ-NPR-Z0-9]{17}$/;
const ownerOnly=(req,res,next)=>req.user.roles.includes('propietario')?next():res.status(403).json({error:'Solo un propietario puede gestionar sus vehículos.'});

export function installVehicleRoutes(app,{db,authenticate}){
  app.get('/api/vehicles',authenticate,ownerOnly,async(req,res)=>{
    const [rows]=await db.execute('SELECT id,make,model,model_year AS modelYear,plate,vin,photo_url AS photoUrl,photo_author AS photoAuthor,photo_source_url AS photoSourceUrl,photo_license AS photoLicense FROM vehicles WHERE owner_id=? ORDER BY created_at DESC,id DESC',[req.user.id]);
    res.json({vehicles:rows});
  });
  app.post('/api/vehicles',authenticate,ownerOnly,async(req,res)=>{
    const {make,model,modelYear,plate,vin}=req.body||{};
    const cleanMake=typeof make==='string'?make.trim():'';
    const cleanModel=typeof model==='string'?model.trim():'';
    const cleanPlate=typeof plate==='string'?plate.trim().toUpperCase():'';
    const cleanVin=typeof vin==='string'?vin.trim().toUpperCase():'';
    if(!cleanMake||cleanMake.length>80||!cleanModel||cleanModel.length>80||!Number.isInteger(modelYear)||modelYear<1886||modelYear>2100||!platePattern.test(cleanPlate)||(cleanVin&&!vinPattern.test(cleanVin)))return res.status(400).json({error:'Revisa marca, modelo, año, placa y VIN del vehículo.'});
    const id=randomUUID();
    try{
      await db.execute('INSERT INTO vehicles (id,owner_id,make,model,model_year,plate,vin) VALUES (?,?,?,?,?,?,?)',[id,req.user.id,cleanMake,cleanModel,modelYear,cleanPlate,cleanVin||null]);
    }catch(error){
      if(error.code==='ER_DUP_ENTRY')return res.status(409).json({error:'Ya existe un vehículo con esa placa en tu cuenta.'});
      throw error;
    }
    res.status(201).json({vehicle:{id,make:cleanMake,model:cleanModel,modelYear,plate:cleanPlate,vin:cleanVin||null,photoUrl:null,photoAuthor:null,photoSourceUrl:null,photoLicense:null}});
  });
}

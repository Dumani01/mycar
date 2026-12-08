const clean=value=>typeof value==='string'?value.trim().slice(0,160):null;
export const normalizePlate=value=>typeof value==='string'?value.toUpperCase().replace(/[ -]/g,''):'';
export async function lookupPlate(plate,{apiKey,fetchImpl=fetch,timeoutMs=7000}={}){
  if(!/^[A-Z0-9]{2,12}$/.test(plate)||plate.startsWith('DEMO'))throw Object.assign(new Error('Indica una placa real válida.'),{status:400});
  if(!apiKey)throw Object.assign(new Error('La consulta registral aún no está configurada. Puedes completar la ficha manualmente.'),{status:503});
  let response,payload;
  try{
    response=await fetchImpl(`https://rnp.egobytes.com/api/v1/vehiculos/placa/${encodeURIComponent(plate)}`,{headers:{'X-API-Key':apiKey,accept:'application/json'},signal:AbortSignal.timeout(timeoutMs),redirect:'error'});
    if(!response.ok)throw new Error('upstream');
    payload=await response.json();
  }catch{throw Object.assign(new Error('No se pudo consultar la placa. Reintenta más tarde o completa la ficha manualmente.'),{status:502});}
  const data=payload?.datos;
  if(!data||typeof data!=='object'||Array.isArray(data))throw Object.assign(new Error('El proveedor no entregó una ficha válida. Completa los datos manualmente.'),{status:502});
  const vehicle=data.vehiculo;
  if(vehicle?.placa&&normalizePlate(vehicle.placa)!==plate)throw Object.assign(new Error('La respuesta no corresponde a la placa consultada.'),{status:502});
  const year=Number(vehicle?.ano_fabricacion);
  return {plate,owners:Array.isArray(data.propietarios)?data.propietarios.slice(0,20).map(owner=>clean(owner?.nombre)).filter(Boolean):[],
    suggestions:{make:clean(vehicle?.marca),model:clean(vehicle?.estilo),modelYear:Number.isInteger(year)&&year>=1886&&year<=2100?year:null},
    partial:payload.completitud!=='completa',source:{name:'Egobytes · proveedor independiente',url:'https://rnp.egobytes.com',retrievedAt:new Date().toISOString()},manualEntry:true};
}
export function installPlateRoutes(app,{authenticate,apiKey,fetchImpl=fetch}){
  const limits=new Map();
  app.post('/api/plates/lookup',authenticate,async(req,res)=>{
    res.set('Cache-Control','no-store');
    if(!req.user.roles.includes('propietario'))return res.status(403).json({error:'Esta consulta requiere una cuenta de propietario.'});
    if(req.get('x-mycar-request')!=='same-origin')return res.status(403).json({error:'Solicitud no permitida.'});
    const now=Date.now();
    for(const[key,bucket]of limits)if(now-bucket.start>=3600000)limits.delete(key);
    const key=req.user.id,bucket=limits.get(key)||{start:now,count:0};
    if(bucket.count>=10||(!limits.has(key)&&limits.size>=1000))return res.status(429).json({error:'Límite de consultas alcanzado. Vuelve a intentar en una hora.'});
    bucket.count++;limits.set(key,bucket);
    try{return res.json(await lookupPlate(normalizePlate(req.body?.plate),{apiKey,fetchImpl}));}
    catch(error){return res.status(error.status||502).json({error:error.message,manualEntry:true});}
  });
}

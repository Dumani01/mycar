const vinPattern=/^[A-HJ-NPR-Z0-9]{17}$/;
const yearPattern=/^(18(?:8[6-9]|9\d)|19\d{2}|20\d{2}|2100)$/;

export function normalizeVin(value){
  return typeof value==='string'?value.trim().toUpperCase():'';
}

export function validVin(value){return vinPattern.test(value);}

export async function decodeVin(vin,{modelYear,fetchImpl=fetch,timeoutMs=5000}={}){
  const cleanVin=normalizeVin(vin);
  if(!validVin(cleanVin))throw Object.assign(new Error('VIN inválido.'),{code:'INVALID_VIN'});
  if(modelYear!==undefined&&!yearPattern.test(String(modelYear)))throw Object.assign(new Error('Año inválido.'),{code:'INVALID_YEAR'});
  const url=new URL(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(cleanVin)}`);
  url.searchParams.set('format','json');
  if(modelYear!==undefined)url.searchParams.set('modelyear',String(modelYear));
  let response;
  try{response=await fetchImpl(url.toString(),{signal:AbortSignal.timeout(timeoutMs),headers:{accept:'application/json'}});}
  catch(error){throw Object.assign(new Error('No fue posible consultar vPIC.'),{code:error?.name==='TimeoutError'||error?.name==='AbortError'?'UPSTREAM_TIMEOUT':'UPSTREAM_UNAVAILABLE'});}
  if(!response.ok)throw Object.assign(new Error('vPIC no respondió correctamente.'),{code:'UPSTREAM_FAILURE'});
  let payload;
  try{payload=await response.json();}
  catch{throw Object.assign(new Error('vPIC devolvió datos inválidos.'),{code:'UPSTREAM_FAILURE'});}
  const result=Array.isArray(payload?.Results)?payload.Results[0]:null;
  const make=typeof result?.Make==='string'?result.Make.trim():'';
  const model=typeof result?.Model==='string'?result.Model.trim():'';
  const year=Number(result?.ModelYear);
  const modelYearValue=Number.isInteger(year)&&year>=1886&&year<=2100?year:null;
  return {
    vin:cleanVin,
    found:Boolean(make&&model&&modelYearValue),
    suggestions:{make:make||null,model:model||null,modelYear:modelYearValue},
    source:{name:'NHTSA vPIC',url:url.toString(),retrievedAt:new Date().toISOString()},
    manualEntry:true,
  };
}

export function installVinRoutes(app,{authenticate,fetchImpl=fetch,timeoutMs=5000}={}){
  app.get('/api/vin/:vin',authenticate,async(req,res)=>{
    const vin=normalizeVin(req.params.vin);
    const modelYear=req.query.modelYear;
    if(!validVin(vin)||Array.isArray(modelYear)||modelYear!==undefined&&!yearPattern.test(String(modelYear)))
      return res.status(400).json({error:'Indica un VIN de 17 caracteres válido y, si lo conoces, un año válido.',manualEntry:true});
    try{
      const decoded=await decodeVin(vin,{modelYear,fetchImpl,timeoutMs});
      return res.json(decoded);
    }catch(error){
      return res.status(error.code==='UPSTREAM_TIMEOUT'?504:502).json({error:'No pudimos consultar los datos del VIN. Puedes completar el vehículo manualmente.',manualEntry:true});
    }
  });
}

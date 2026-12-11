import {createHash} from 'node:crypto';

const BASE='https://api.hacienda.go.cr';
const CACHE_LIMIT=1000;
const CONTRIBUTOR_TTL=24*60*60*1000;
const NOT_FOUND_TTL=60*60*1000;
const EXCHANGE_TTL=6*60*60*1000;
const MIN_UPSTREAM_INTERVAL=250;
const TIMEOUT_MS=7000;
const MAX_RESPONSE_BYTES=128*1024;
const cache=new Map();
const inFlight=new Map();
let upstreamQueue=Promise.resolve();
let lastUpstreamAt=0;
let lastGoodExchangeRate=null;

const fail=(status,message)=>Object.assign(new Error(message),{status});
const cleanText=(value,max=180)=>typeof value==='string'?value.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,max):null;
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}T00:00:00Z`));

function getCache(key,now){
  const entry=cache.get(key);
  if(!entry)return null;
  if(entry.expiresAt<=now){cache.delete(key);return null;}
  cache.delete(key);cache.set(key,entry);
  return entry;
}
function putCache(key,value,ttl,now){
  if(cache.size>=CACHE_LIMIT&&!cache.has(key)){
    for(const [cachedKey,entry] of cache)if(entry.expiresAt<=now)cache.delete(cachedKey);
    while(cache.size>=CACHE_LIMIT)cache.delete(cache.keys().next().value);
  }
  cache.set(key,{value,expiresAt:now+ttl});
}
function readPayload(response){
  const length=Number(response.headers.get('content-length'));
  if(Number.isFinite(length)&&length>MAX_RESPONSE_BYTES)throw fail(502,'Hacienda devolvió una respuesta demasiado grande.');
  return response.text().then(text=>{
    if(Buffer.byteLength(text,'utf8')>MAX_RESPONSE_BYTES)throw fail(502,'Hacienda devolvió una respuesta demasiado grande.');
    try{return JSON.parse(text);}catch{throw fail(502,'Hacienda devolvió una respuesta que no se pudo interpretar.');}
  });
}
async function pacedFetch(url,fetchImpl,now){
  const task=upstreamQueue.catch(()=>{}).then(async()=>{
    const wait=Math.max(0,MIN_UPSTREAM_INTERVAL-(now()-lastUpstreamAt));
    if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
    lastUpstreamAt=now();
    return fetchImpl(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(TIMEOUT_MS),redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'});
  });
  upstreamQueue=task.catch(()=>{});
  return task;
}
function cachedRequest(key,ttl,fetcher,now){
  const hit=getCache(key,now());
  if(hit)return Promise.resolve(hit.value);
  if(inFlight.has(key))return inFlight.get(key);
  const request=fetcher().then(value=>{putCache(key,value,ttl,now());return value;}).finally(()=>inFlight.delete(key));
  inFlight.set(key,request);
  return request;
}

function normalizeContributor(payload,identification){
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||typeof payload.nombre!=='string')throw fail(502,'Hacienda devolvió una ficha de contribuyente incompleta.');
  const regime=payload.regimen&&typeof payload.regimen==='object'?payload.regimen:{};
  const situation=payload.situacion&&typeof payload.situacion==='object'?payload.situacion:{};
  const activities=Array.isArray(payload.actividades)?payload.actividades.slice(0,40).map(item=>({
    codigo:cleanText(item?.codigo,30),
    descripcion:cleanText(item?.descripcion,220),
  })).filter(item=>item.codigo||item.descripcion):[];
  return {
    identification,
    name:cleanText(payload.nombre,180),
    identificationType:cleanText(payload.tipoIdentificacion,20),
    regime:{code:regime.codigo===null||['string','number'].includes(typeof regime.codigo)?regime.codigo:null,description:cleanText(regime.descripcion,160)},
    situation:{
      delinquent:cleanText(situation.moroso,20),
      missingFiling:cleanText(situation.omiso,20),
      status:cleanText(situation.estado,120),
      taxAdministration:cleanText(situation.administracionTributaria,120),
    },
    activities,
    retrievedAt:new Date().toISOString(),
    source:'Ministerio de Hacienda de Costa Rica',
  };
}

async function fetchContributor(identification,{fetchImpl,now}){
  const url=new URL('/fe/ae',BASE);url.searchParams.set('identificacion',identification);
  let response;
  try{response=await pacedFetch(url.toString(),fetchImpl,now);}
  catch(error){if(error.status)throw error;throw fail(502,'No se pudo consultar Hacienda en este momento. Inténtalo más tarde.');}
  if(response.status===404)throw fail(404,'Hacienda no encontró un contribuyente con esa identificación.');
  if(response.status===400)throw fail(400,'Hacienda rechazó la identificación consultada.');
  if(response.status===429)throw fail(429,'Hacienda limitó temporalmente las consultas. Espera antes de volver a intentar.');
  if(!response.ok)throw fail(502,'El servicio de Hacienda no está disponible en este momento.');
  return normalizeContributor(await readPayload(response),identification);
}

export function normalizeIdentification(value){
  return typeof value==='string'?value.trim().replace(/[\s-]/g,''):'';
}

export async function lookupContributor(value,{fetchImpl=fetch,now=Date.now}={}){
  const identification=normalizeIdentification(value);
  if(!/^\d{9,12}$/.test(identification))throw fail(400,'La identificación debe tener entre 9 y 12 dígitos.');
  // Use a digest for in-memory cache keys, so raw identity numbers are not keys in diagnostics.
  const key=`contributor:${createHash('sha256').update(identification).digest('hex')}`;
  const cached=getCache(key,now());
  if(cached){if(cached.value?.error)throw fail(cached.value.error.status,cached.value.error.message);return {...cached.value,cached:true};}
  try{return await cachedRequest(key,CONTRIBUTOR_TTL,()=>fetchContributor(identification,{fetchImpl,now}),now);}
  catch(error){
    // Cache missing IDs too, to avoid hammering Hacienda with repeated failures.
    if(error.status===404)putCache(key,{error:{status:404,message:error.message}},NOT_FOUND_TTL,now());
    throw error;
  }
}

export async function getDollarExchangeRate({fetchImpl=fetch,now=Date.now}={}){
  const key='exchange-rate:usd-crc';
  const cached=getCache(key,now());
  if(cached)return {...cached.value,cached:true};
  try{
    return await cachedRequest(key,EXCHANGE_TTL,async()=>{
      let response;
      try{response=await pacedFetch(`${BASE}/indicadores/tc/dolar`,fetchImpl,now);}
      catch(error){if(error.status)throw error;throw fail(502,'No se pudo consultar el tipo de cambio de Hacienda.');}
      if(response.status===429)throw fail(429,'Hacienda limitó temporalmente las consultas. Espera antes de volver a intentar.');
      if(!response.ok)throw fail(502,'El tipo de cambio de Hacienda no está disponible.');
      const payload=await readPayload(response);
      const parseSide=side=>{
        const value=payload?.[side];
        if(!value||!validDate(value.fecha)||typeof value.valor!=='number'||!Number.isFinite(value.valor)||value.valor<=0)throw fail(502,'Hacienda devolvió un tipo de cambio incompleto.');
        return {date:value.fecha,value:value.valor};
      };
      lastGoodExchangeRate={buy:parseSide('compra'),sell:parseSide('venta'),source:'Ministerio de Hacienda de Costa Rica',retrievedAt:new Date().toISOString()};
      return lastGoodExchangeRate;
    },now);
  }catch(error){
    // If Hacienda is temporarily unreachable, retain the last known quote with a visible stale flag.
    if(lastGoodExchangeRate)return {...lastGoodExchangeRate,cached:true,stale:true};
    throw error;
  }
}

export function installHaciendaRoutes(app,{authenticate,fetchImpl=fetch,now=Date.now}={}){
  const requestLimits=new Map();
  const adminOnly=(req,res,next)=>req.user?.roles?.includes('administrador')?next():res.status(403).json({error:'La integración de Hacienda está disponible solo para el administrador del taller.'});
  const sameOrigin=(req,res,next)=>req.get('x-mycar-request')==='same-origin'?next():res.status(403).json({error:'Solicitud no permitida.'});
  const limit=(req,res,next)=>{
    const timestamp=now();
    for(const[key,bucket]of requestLimits)if(timestamp-bucket.start>=60*60*1000)requestLimits.delete(key);
    const key=req.user.id;const bucket=requestLimits.get(key)||{start:timestamp,count:0};
    if(bucket.count>=30)return res.status(429).json({error:'Alcanzaste el límite de consultas a Hacienda por hora.'});
    if(!requestLimits.has(key)&&requestLimits.size>=1000)return res.status(429).json({error:'La integración está ocupada. Inténtalo más tarde.'});
    bucket.count++;requestLimits.set(key,bucket);next();
  };
  app.get('/api/integrations/hacienda/exchange-rate',authenticate,adminOnly,async(_req,res)=>{
    res.set('Cache-Control','private, no-store');
    try{return res.json(await getDollarExchangeRate({fetchImpl,now}));}
    catch(error){return res.status(error.status||502).json({error:error.message||'No se pudo consultar el tipo de cambio.'});}
  });
  app.post('/api/integrations/hacienda/contributors/lookup',authenticate,adminOnly,sameOrigin,limit,async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    try{return res.json(await lookupContributor(req.body?.identification,{fetchImpl,now}));}
    catch(error){return res.status(error.status||502).json({error:error.message||'No se pudo consultar el contribuyente.'});}
  });
}

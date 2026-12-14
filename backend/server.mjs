import express from 'express';
import {randomUUID} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {CHAT_AGENTS,replyToCarQuestion,routeChatAgent} from './chat-service.mjs';
import {createDatabase,installAuthRoutes} from './auth.mjs';
import {installVehicleRoutes} from './vehicles.mjs';
import {installVinRoutes} from './vin.mjs';
import {installPlateRoutes} from './plate-lookup.mjs';
import {installAppointmentRoutes} from './appointments.mjs';
import {installServiceRoutes} from './services.mjs';
import {installEstimateRoutes} from './estimates.mjs';
import {installWorkOrderRoutes} from './work-orders.mjs';
import {installCrmRoutes} from './crm.mjs';
import {installBugReportRoutes} from './bug-reports.mjs';
import {installSupplementRoutes} from './supplements.mjs';
import {installRecoveryRoutes,createRecoveryMailer} from './password-recovery.mjs';
import {installPrivacyRoutes} from './privacy.mjs';
import {installRagRoutes,retrieveApprovedVehicleEvidence} from './rag.mjs';
import {installMarketplaceRoutes} from './marketplace.mjs';
import {installHaciendaRoutes} from './hacienda.mjs';
import {installAutomationRoutes,installPreventivePlanRoutes} from './automation.mjs';
import {topicOf} from '../shared/automotive.ts';

async function finishAiExecution(db,id,userId,status,errorCode=null){
  if(!db||!id)return;
  try{await db.execute('UPDATE ai_executions SET status=?,error_code=?,finished_at=UTC_TIMESTAMP(3) WHERE id=? AND user_id=?',[status,errorCode,id,userId]);}catch{}
}

export function createApp({plateApiKey=process.env.MYCAR_PLATE_API_KEY,apiKey=process.env.GEMINI_API_KEY,model=process.env.GEMINI_MODEL,openaiApiKey=process.env.OPENAI_API_KEY,openaiModel=process.env.OPENAI_MODEL||'gpt-6.2-sol',researchModel=process.env.OPENAI_RESEARCH_MODEL||'gpt-6.2-astra',fetchImpl=fetch,db=createDatabase(),jwtSecret=process.env.JWT_SECRET,supplementsEnabled=process.env.MYCAR_SUPPLEMENTS_ENABLED==='true',privacyEnabled=process.env.MYCAR_PRIVACY_ENABLED==='true',ragEnabled=process.env.MYCAR_RAG_ENABLED==='true',marketplaceEnabled=process.env.MYCAR_MARKETPLACE_ENABLED==='true',recoveryMailer=createRecoveryMailer()}={}){
  const app=express();
  app.disable('x-powered-by');
  app.use((_req,res,next)=>{
    res.set({
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'strict-origin-when-cross-origin',
      'X-Frame-Options':'DENY',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
      'Cross-Origin-Opener-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://upload.wikimedia.org https://thumb.wikimedia.org; font-src 'self' data:; connect-src 'self' https://commons.wikimedia.org",
    });
    if(process.env.NODE_ENV==='production')res.set('Strict-Transport-Security','max-age=63072000; includeSubDomains');
    next();
  });
  app.use(express.json({limit:'64kb'}));
  app.get('/api/health',async(_req,res)=>{
    res.set('Cache-Control','no-store');
    if(!db)return res.status(503).json({status:'unavailable',database:'unconfigured'});
    try{
      await db.execute('SELECT 1 AS ok');
      return res.json({status:'ok',database:'connected'});
    }catch{
      return res.status(503).json({status:'unavailable',database:'disconnected'});
    }
  });
  const auth=installAuthRoutes(app,{db,secret:jwtSecret});
  const recovery=installRecoveryRoutes(app,{db,mailer:recoveryMailer});
  app.locals.drainRecovery=recovery.drain;
  installPrivacyRoutes(app,{db,authenticate:auth.authenticate,enabled:privacyEnabled});
  installRagRoutes(app,{db,authenticate:auth.authenticate,enabled:ragEnabled});
  installMarketplaceRoutes(app,{db,authenticate:auth.authenticate,enabled:marketplaceEnabled});
  installHaciendaRoutes(app,{authenticate:auth.authenticate,fetchImpl});
  installVehicleRoutes(app,{db,authenticate:auth.authenticate,fetchImpl});
  installVinRoutes(app,{authenticate:auth.authenticate,fetchImpl});
  installPlateRoutes(app,{authenticate:auth.authenticate,apiKey:plateApiKey,fetchImpl});
  installAppointmentRoutes(app,{db,authenticate:auth.authenticate});
  installServiceRoutes(app,{db,authenticate:auth.authenticate});
  installEstimateRoutes(app,{db,authenticate:auth.authenticate});
  installWorkOrderRoutes(app,{db,authenticate:auth.authenticate,supplementsEnabled});
  if(supplementsEnabled)installSupplementRoutes(app,{db,authenticate:auth.authenticate});
  installCrmRoutes(app,{db,authenticate:auth.authenticate});
  installBugReportRoutes(app,{db,authenticate:auth.authenticate});
  installAutomationRoutes(app,{db});
  installPreventivePlanRoutes(app,{db,authenticate:auth.authenticate});
  const provider=openaiApiKey?'openai':apiKey&&model?'gemini':'demo';
  app.get('/api/chat/status',(_req,res)=>res.json({configured:provider!=='demo',provider,scope:'automotive',agents:Object.keys(CHAT_AGENTS).length,research:provider==='openai'}));
  app.get('/api/chat/context',auth.authenticateOptional,async(req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(!db||!req.user?.roles.includes('propietario'))return res.json({personalized:false,vehicles:[],defaultVehicleId:null});
    try{
      const [vehicles]=await db.execute(`SELECT v.id,v.make,v.model,v.model_year AS modelYear,v.market,v.trim_name AS trimName,(SELECT m.value_km FROM mileage_readings m WHERE m.vehicle_id=v.id ORDER BY m.recorded_at DESC,m.value_km DESC,m.id DESC LIMIT 1) AS mileage,(SELECT m.source FROM mileage_readings m WHERE m.vehicle_id=v.id ORDER BY m.recorded_at DESC,m.value_km DESC,m.id DESC LIMIT 1) AS mileageSource FROM vehicles v WHERE v.owner_id=? ORDER BY v.created_at DESC,v.id LIMIT 50`,[req.user.id]);
      const result=vehicles.map(vehicle=>({...vehicle,mileage:vehicle.mileage===null?null:Number(vehicle.mileage)}));
      res.json({personalized:true,vehicles:result,defaultVehicleId:result[0]?.id||null});
    }catch(error){next(error);}
  });
  const limits=new Map();
  app.post('/api/chat',auth.authenticate,async(req,res)=>{
    const ip=req.ip||'local',now=Date.now();
    if(limits.size>1000)for(const[key,value]of limits){if(now-value.start>60000)limits.delete(key);}
    const previous=limits.get(ip);const bucket=previous&&now-previous.start<60000?previous:{start:now,count:0};
    bucket.count++;limits.set(ip,bucket);
    if(bucket.count>20)return res.status(429).json({error:'Has enviado muchas consultas. Espera un minuto y vuelve a intentar.'});
    const {message,history=[],agentId=null,vehicleId=null}=req.body||{};
    if(typeof message!=='string'||!message.trim()||message.length>2000||!Array.isArray(history)||history.length>20||history.some(turn=>!turn||!['user','assistant'].includes(turn.role)||typeof turn.text!=='string'||turn.text.length>12000)||agentId!==null&&(typeof agentId!=='string'||!CHAT_AGENTS[agentId])||vehicleId!==null&&(typeof vehicleId!=='string'||!/^[0-9a-f-]{36}$/i.test(vehicleId)))return res.status(400).json({error:'Escribe una consulta de hasta 2000 caracteres y un historial válido.'});
    let executionId=null,executionUserId=null;
    try{
      const roles=req.user?.roles||[];
      const inAutomotiveScope=topicOf(message.trim(),history)!=='offtopic';
      if(agentId&&(!req.user||!CHAT_AGENTS[agentId].roles.some(role=>roles.includes(role))))return res.status(403).json({error:'Este agente requiere una sesión con el rol autorizado.'});
      const routedAgent=routeChatAgent(message.trim(),{preferredAgentId:agentId,roles});
      const providerActive=Boolean(openaiApiKey||apiKey&&model);
      if(providerActive&&db){
        const [recentRequests]=await db.execute('SELECT COUNT(*) AS total FROM ai_executions WHERE user_id=? AND created_at>=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 MINUTE)',[req.user.id]);
        if(Number(recentRequests[0]?.total||0)>=20){res.set('Retry-After','60');return res.status(429).json({error:'Has enviado muchas consultas. Espera un minuto y vuelve a intentar.'});}
        if(routedAgent==='AG-09'&&openaiApiKey){
          const [recentResearch]=await db.execute('SELECT COUNT(*) AS total FROM ai_executions WHERE user_id=? AND agent_code=? AND created_at>=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 HOUR)',[req.user.id,'AG-09']);
          if(Number(recentResearch[0]?.total||0)>=8){res.set('Retry-After','3600');return res.status(429).json({error:'La investigación web tiene un límite de 8 consultas por hora para cuidar el coste de búsqueda.'});}
        }
      }
      let vehicle=null,historyRows=[],ragEvidence=[];
      if(vehicleId&&!req.user?.roles.includes('propietario'))return res.status(403).json({error:'Inicia sesión como propietario para usar los datos de tu vehículo.'});
      if(db&&req.user?.roles.includes('propietario')){
        const [vehicles]=await db.execute(`SELECT v.id,v.make,v.model,v.model_year AS modelYear,v.market,v.trim_name AS trimName,(SELECT m.value_km FROM mileage_readings m WHERE m.vehicle_id=v.id ORDER BY m.recorded_at DESC,m.value_km DESC,m.id DESC LIMIT 1) AS mileage,(SELECT m.source FROM mileage_readings m WHERE m.vehicle_id=v.id ORDER BY m.recorded_at DESC,m.value_km DESC,m.id DESC LIMIT 1) AS mileageSource FROM vehicles v WHERE v.owner_id=? AND (? IS NULL OR v.id=?) ORDER BY v.created_at DESC,v.id LIMIT 1`,[req.user.id,vehicleId,vehicleId]);
        vehicle=vehicles[0]||null;
        if(vehicleId&&!vehicle)return res.status(404).json({error:'No se encontró ese vehículo en tu garaje.'});
        if(vehicle){vehicle.mileage=vehicle.mileage===null?null:Number(vehicle.mileage);const [rows]=await db.execute(`SELECT COALESCE(m.summary,r.subject) AS summary,w.closed_at AS closedAt FROM work_orders w JOIN estimates e ON e.id=w.approved_estimate_id JOIN service_requests r ON r.id=e.request_id LEFT JOIN maintenance_records m ON m.work_order_id=w.id WHERE r.requester_id=? AND r.vehicle_id=? AND w.status='closed' ORDER BY w.closed_at DESC,w.id DESC LIMIT 12`,[req.user.id,vehicle.id]);historyRows=rows;}
      }
      if(inAutomotiveScope&&vehicle&&req.user&&ragEnabled&&['AG-01','AG-09'].includes(routedAgent)){
        try{const retrieval=await retrieveApprovedVehicleEvidence({db,userId:req.user.id,vehicle,query:message.trim().slice(0,500),enabled:true});ragEvidence=retrieval.citations;}
        catch(error){if(!['ER_BAD_FIELD_ERROR','ER_NO_SUCH_TABLE'].includes(error?.code))throw error;}
      }
      const selectedProvider=openaiApiKey?'openai':apiKey&&model?'gemini':null;
      const selectedModel=selectedProvider==='openai'?(routedAgent==='AG-09'?researchModel:openaiModel):selectedProvider==='gemini'?model:null;
      const canCallProvider=selectedProvider&&!(routedAgent==='AG-09'&&selectedProvider!=='openai');
      if(inAutomotiveScope&&db&&req.user&&canCallProvider){
        executionId=randomUUID();executionUserId=req.user.id;
        try{await db.execute("INSERT INTO ai_executions (id,agent_code,user_id,provider,model_name,status) VALUES (?,?,?,?,?,'started')",[executionId,routedAgent,req.user.id,selectedProvider,selectedModel]);}
        catch{executionId=null;executionUserId=null;}
      }
      const result=await replyToCarQuestion({message:message.trim(),history,preferredAgentId:agentId,roles,vehicle,historyRows,ragEvidence},{apiKey,model,openaiApiKey,openaiModel,researchModel,fetchImpl});
      if(executionId&&executionUserId)await finishAiExecution(db,executionId,executionUserId,['openai','gemini'].includes(result.mode)?'completed':'failed',['openai','gemini'].includes(result.mode)?null:'PROVIDER_UNAVAILABLE');
      return res.json(result);
    }
    catch{if(executionId&&executionUserId)await finishAiExecution(db,executionId,executionUserId,'failed','UPSTREAM_ERROR');return res.status(502).json({error:'No pude responder ahora. Reintenta en unos momentos; si continúa, revisa la configuración de IA del servidor.'});}
  });
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  app.use(express.static(resolve(root,'dist')));
  app.use((error,_req,res,_next)=>{if(error.status===413)return res.status(413).json({error:'La consulta es demasiado grande. Reduce el texto e intenta de nuevo.'});if(error.status===400)return res.status(400).json({error:'La solicitud no tiene un formato válido.'});console.error('Error interno de MyCar API:',error?.code||'INTERNAL_ERROR');return res.status(500).json({error:'Ocurrió un error interno. Intenta de nuevo.'});});
  return app;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const port=Number(process.env.PORT||3009);
  createApp().listen(port,'127.0.0.1',error=>{
    if(error){console.error(`No se pudo iniciar MyCar API en el puerto ${port}: ${error.code||'error de conexión'}`);process.exitCode=1;return;}
    console.log(`MyCar API local: http://127.0.0.1:${port} · IA ${process.env.GEMINI_API_KEY&&process.env.GEMINI_MODEL?'configurada':'en demostración'}`);
  });
}

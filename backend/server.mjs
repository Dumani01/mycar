import express from 'express';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {replyToCarQuestion} from './chat-service.mjs';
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
import {installRagRoutes} from './rag.mjs';
import {installMarketplaceRoutes} from './marketplace.mjs';

export function createApp({plateApiKey=process.env.MYCAR_PLATE_API_KEY,apiKey=process.env.GEMINI_API_KEY,model=process.env.GEMINI_MODEL,fetchImpl=fetch,db=createDatabase(),jwtSecret=process.env.JWT_SECRET,supplementsEnabled=process.env.MYCAR_SUPPLEMENTS_ENABLED==='true',privacyEnabled=process.env.MYCAR_PRIVACY_ENABLED==='true',ragEnabled=process.env.MYCAR_RAG_ENABLED==='true',marketplaceEnabled=process.env.MYCAR_MARKETPLACE_ENABLED==='true',recoveryMailer=createRecoveryMailer()}={}){
  const app=express();
  app.disable('x-powered-by');app.use(express.json({limit:'64kb'}));
  const auth=installAuthRoutes(app,{db,secret:jwtSecret});
  const recovery=installRecoveryRoutes(app,{db,mailer:recoveryMailer});
  app.locals.drainRecovery=recovery.drain;
  installPrivacyRoutes(app,{db,authenticate:auth.authenticate,enabled:privacyEnabled});
  installRagRoutes(app,{db,authenticate:auth.authenticate,enabled:ragEnabled});
  installMarketplaceRoutes(app,{db,authenticate:auth.authenticate,enabled:marketplaceEnabled});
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
  app.get('/api/chat/status',(_req,res)=>res.json({configured:Boolean(apiKey&&model),provider:'gemini',scope:'automotive'}));
  const limits=new Map();
  app.post('/api/chat',async(req,res)=>{
    const ip=req.ip||'local',now=Date.now();
    if(limits.size>1000)for(const[key,value]of limits){if(now-value.start>60000)limits.delete(key);}
    const previous=limits.get(ip);const bucket=previous&&now-previous.start<60000?previous:{start:now,count:0};
    bucket.count++;limits.set(ip,bucket);
    if(bucket.count>20)return res.status(429).json({error:'Has enviado muchas consultas. Espera un minuto y vuelve a intentar.'});
    const {message,history=[]}=req.body||{};
    if(typeof message!=='string'||!message.trim()||message.length>2000||!Array.isArray(history)||history.length>20||history.some(turn=>!turn||!['user','assistant'].includes(turn.role)||typeof turn.text!=='string'||turn.text.length>12000))return res.status(400).json({error:'Escribe una consulta de hasta 2000 caracteres y un historial válido.'});
    try{const result=await replyToCarQuestion({message:message.trim(),history},{apiKey,model,fetchImpl});return res.json(result);}
    catch{return res.status(502).json({error:'No pude responder ahora. Reintenta en unos momentos; si continúa, revisa la configuración de IA del servidor.'});}
  });
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  app.use(express.static(resolve(root,'dist')));
  app.use((error,_req,res,_next)=>{if(error.status===413)return res.status(413).json({error:'La consulta es demasiado grande. Reduce el texto e intenta de nuevo.'});if(error.status===400)return res.status(400).json({error:'La solicitud no tiene un formato válido.'});console.error('Error interno de MyCar API:',error);return res.status(500).json({error:'Ocurrió un error interno. Intenta de nuevo.'});});
  return app;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const port=Number(process.env.PORT||3009);
  createApp().listen(port,'127.0.0.1',error=>{
    if(error){console.error(`No se pudo iniciar MyCar API en el puerto ${port}: ${error.code||'error de conexión'}`);process.exitCode=1;return;}
    console.log(`MyCar API local: http://127.0.0.1:${port} · IA ${process.env.GEMINI_API_KEY&&process.env.GEMINI_MODEL?'configurada':'en demostración'}`);
  });
}

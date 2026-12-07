import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import mysql from 'mysql2/promise';
import {createApp} from '../backend/server.mjs';

// Instancia independiente; no lee backend/.env ni usa el servicio MYSQL80.
const started=Date.now();
const root=resolve('.');
const run=`recovery${started}`;
const directory=join(root,`.mysql-${run}`);
await mkdir(directory,{recursive:false});
const bin=process.env.MYSQL_BIN_DIR||'C:/Program Files/MySQL/MySQL Server 8.0/bin';
const password=randomBytes(32).toString('hex');
const secret=randomBytes(48).toString('hex');
const logFile=join(directory,'mysql-error.log').replaceAll('\\','/');
const dataDir=join(directory,'data');
const source='mycar_rehearsal',target='mycar_restored';
const timer=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const port=await new Promise((resolve,reject)=>{
  const socket=createServer();socket.once('error',reject);socket.listen(0,'127.0.0.1',()=>{const port=socket.address().port;socket.close(()=>resolve(port));});
});
const execute=(executable,args,{env=process.env,capture=true}={})=>new Promise((resolve,reject)=>{
  const child=spawn(executable,args,{cwd:root,env,windowsHide:true});let output='',errors='';
  child.stdout.on('data',chunk=>{if(capture)output+=chunk;});child.stderr.on('data',chunk=>errors+=chunk);
  child.once('error',reject);child.once('exit',code=>code===0?resolve(output):reject(new Error(`${executable.split(/[\\/]/).at(-1)} terminó con ${code}: ${errors.slice(-1500)}`)));
});
let instance,admin;const applications=[];
try{
  await execute(join(bin,'mysqld.exe'),['--no-defaults','--initialize-insecure',`--datadir=${dataDir}`,`--log-error=${logFile}`]);
  const serverPublicKey=(await readFile(join(dataDir,'public_key.pem'),'utf8')).replace(/\0/g,'');
  const init=join(directory,'init.sql');
  await writeFile(init,`ALTER USER 'root'@'localhost' IDENTIFIED BY '${password}';\n`,{mode:0o600});
  instance=spawn(join(bin,'mysqld.exe'),['--no-defaults',`--datadir=${dataDir}`,`--port=${port}`,'--bind-address=127.0.0.1','--mysqlx=0','--skip-log-bin','--innodb-buffer-pool-size=64M',`--log-error=${logFile}`,`--init-file=${init.replaceAll('\\','/')}`],{windowsHide:true,stdio:'ignore'});
  let startupError,lastConnectionCode;
  instance.once('error',error=>startupError=error);
  for(let attempt=0;attempt<120;attempt++){
    if(startupError)throw startupError;
    try{admin=await mysql.createConnection({host:'127.0.0.1',port,user:'root',password,serverPublicKey,multipleStatements:true,timezone:'Z'});break;}
    catch(error){lastConnectionCode=error.code;if(instance.exitCode!==null)throw new Error('La instancia aislada no pudo arrancar; revisar log local excluido de Git.');await timer(500);}
  }
  assert.ok(admin,`Tiempo de espera agotado para MySQL aislado (${lastConnectionCode}).`);
  await admin.query(`CREATE DATABASE ${source} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci; CREATE DATABASE ${target} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci; USE ${source};`);
  const files=['001_initial.sql','002_appointment_holds.sql','003_estimate_details.sql','004_vehicle_variant.sql','005_crm.sql','006_bug_reports.sql','007_appointment_changes.sql','008_auth_sessions.sql','009_supplements.sql','010_privacy_requests.sql','011_rag_sources.sql','012_marketplace.sql'];
  const migrations=[];
  for(const file of files){const sql=await readFile(join(root,'database','migrations',file),'utf8');await admin.query(sql);migrations.push({file,sha256:createHash('sha256').update(sql).digest('hex'),result:'PASS'});}
  const env={...process.env,MYCAR_SUPPLEMENTS_ENABLED:'true',MYCAR_PRIVACY_ENABLED:'true',MYCAR_RAG_ENABLED:'true',MYCAR_MARKETPLACE_ENABLED:'true',DB_HOST:'127.0.0.1',DB_PORT:String(port),DB_USER:'root',DB_PASSWORD:password,DB_NAME:source,DB_SERVER_PUBLIC_KEY:serverPublicKey,JWT_SECRET:secret};
  const schemaBefore=JSON.parse(await execute(process.execPath,['database/tests/verify_schema.mjs'],{env}));
  const flow=await execute(process.execPath,['database/tests/api_real_mysql.mjs'],{env});
  assert.match(flow,/PASS/,'No se completó el flujo API en base aislada.');
  const crmFlow=await execute(process.execPath,['database/tests/crm_real_mysql.mjs'],{env});
  assert.match(crmFlow,/PASS/,'No se completó el recorrido CRM.');
  const reportFlow=await execute(process.execPath,['database/tests/bug_reports_real_mysql.mjs'],{env});
  assert.match(reportFlow,/PASS/,'No se completó el recorrido de reportes.');
  const appointmentFlow=await execute(process.execPath,['database/tests/appointment_changes_real_mysql.mjs'],{env});
  assert.match(appointmentFlow,/PASS/,'No se completó el recorrido de cambios de agenda.');
  const sessionFlow=await execute(process.execPath,['database/tests/auth_sessions_real_mysql.mjs'],{env});
  assert.match(sessionFlow,/PASS/,'No se completó la verificación de sesiones revocables.');
  const passwordRecoveryFlow=await execute(process.execPath,['database/tests/password_recovery_real_mysql.mjs'],{env});
  assert.match(passwordRecoveryFlow,/PASS/,'No se completó la recuperación de acceso.');
  const privacyFlow=await execute(process.execPath,['database/tests/privacy_real_mysql.mjs'],{env});
  assert.match(privacyFlow,/PASS/,'No se completaron las solicitudes de privacidad.');
  const ragFlow=await execute(process.execPath,['database/tests/rag_real_mysql.mjs'],{env});
  assert.match(ragFlow,/PASS/,'No se completó la recuperación documental.');
  const marketplaceFlow=await execute(process.execPath,['database/tests/marketplace_real_mysql.mjs'],{env});
  assert.match(marketplaceFlow,/PASS/,'No se completó el marketplace.');
  const launch=async(database)=>{
    const db=mysql.createPool({host:'127.0.0.1',port,user:'root',password,serverPublicKey,database,timezone:'Z'});
    const server=createApp({db,jwtSecret:secret,supplementsEnabled:true}).listen(0,'127.0.0.1');
    await new Promise(resolve=>server.once('listening',resolve));applications.push({db,server});
    return `http://127.0.0.1:${server.address().port}`;
  };
  const call=async(base,path,body,cookie)=>{
    const response=await fetch(base+path,{method:body?'POST':'GET',headers:{'content-type':'application/json','x-mycar-request':'same-origin',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});
    assert.ok(response.ok,`Arranque API: ${path} devolvió ${response.status}`);
    return {data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  const email=`${run}@example.test`,qaPassword=randomBytes(24).toString('hex');
  const sourceApp=await launch(source);
  await call(sourceApp,'/api/auth/register',{email,password:qaPassword,fullName:'QA ensayo de restauración'});
  const login=await call(sourceApp,'/api/auth/login',{email,password:qaPassword});
  await call(sourceApp,'/api/vehicles',{make:'Toyota',model:'Corolla',modelYear:2022,plate:run.toUpperCase()},login.cookie);
  // Volcado consistente; contraseña solo en archivo local ignorado, nunca en argumentos.
  const defaults=join(directory,'client.cnf');
  await writeFile(defaults,`[client]\nhost=127.0.0.1\nport=${port}\nuser=root\npassword=${password}\nprotocol=TCP\n`,{mode:0o600});
  const dump=await execute(join(bin,'mysqldump.exe'),[`--defaults-file=${defaults}`,'--single-transaction','--hex-blob','--no-tablespaces','--set-gtid-purged=OFF',source]);
  await writeFile(join(directory,'backup.sql'),dump,{mode:0o600});
  const restoreStarted=Date.now();
  await admin.query(`USE ${target}`);await admin.query(dump);
  const restoreMs=Date.now()-restoreStarted;
  const schemaAfter=JSON.parse(await execute(process.execPath,['database/tests/verify_schema.mjs'],{env:{...env,DB_NAME:target}}));
  const [tables]=await admin.query('SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE=?',[source,'BASE TABLE']);
  const counts={};
  for(const {name} of tables){
    assert.match(name,/^[a-z_]+$/);
    const [before]=await admin.query(`SELECT * FROM ${source}.${name}`);
    const [after]=await admin.query(`SELECT * FROM ${target}.${name}`);
    const hash=rows=>createHash('sha256').update(rows.map(row=>JSON.stringify(row)).sort().join('\n')).digest('hex');
    assert.equal(hash(after),hash(before),`Diferencia de datos restaurados: ${name}`);counts[name]=before.length;
  }
  const restoredApp=await launch(target);
  const restoredLogin=await call(restoredApp,'/api/auth/login',{email,password:qaPassword});
  const restoredGarage=await call(restoredApp,'/api/vehicles',null,restoredLogin.cookie);
  assert.equal(restoredGarage.data.vehicles[0].plate,run.toUpperCase());
  const report={result:'PASS',run,verifiedAt:new Date().toISOString(),isolatedInstance:true,normalDatabaseUntouched:true,migrations,schemaBefore,schemaAfter,apiFlow:flow.trim(),crmFlow:crmFlow.trim(),reportFlow:reportFlow.trim(),appointmentFlow:appointmentFlow.trim(),sessionFlow:sessionFlow.trim(),passwordRecoveryFlow:passwordRecoveryFlow.trim(),privacyFlow:privacyFlow.trim(),ragFlow:ragFlow.trim(),marketplaceFlow:marketplaceFlow.trim(),restoredDataRows:counts,backupSha256:createHash('sha256').update(dump).digest('hex'),restoreMs,restoredApiLoginAndGarage:true,totalMs:Date.now()-started};
  await mkdir('docs/qa',{recursive:true});await writeFile(`docs/qa/${run}.json`,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
}finally{
  for(const {db,server} of applications){await new Promise(resolve=>server.close(resolve));await db.end();}
  if(admin){try{await admin.query('SHUTDOWN');}catch{}await admin.end().catch(()=>{});}
  if(instance&&instance.exitCode===null){await Promise.race([new Promise(resolve=>instance.once('exit',resolve)),timer(10000)]);if(instance.exitCode===null)instance.kill();}
}

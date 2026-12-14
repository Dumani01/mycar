import {spawn} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir,rm,stat,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';

// Manual logical backup of MyCar's private schema. Never writes to the database.
const expectedProject='qfftntgoawrglvxdwcts';
if(process.env.SUPABASE_PROJECT_REF!==expectedProject)throw new Error('Proyecto Supabase inesperado.');
for(const key of ['SUPABASE_DB_HOST','SUPABASE_DB_USER','SUPABASE_DB_PASSWORD','SUPABASE_DB_CA_FILE']){
  if(!process.env[key])throw new Error(`Falta ${key}.`);
}
const schema=process.env.SUPABASE_DB_SCHEMA||'mycar';
if(schema!=='mycar')throw new Error('Solo se permite respaldar el esquema mycar.');
const bin=process.env.PG_BIN_DIR||'';
const executable=name=>join(bin,process.platform==='win32'?`${name}.exe`:name);
const directory=resolve('.migration-private','backups');
await mkdir(directory,{recursive:true,mode:0o700});
const id=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(4).toString('hex');
const archive=join(directory,`mycar-${id}.dump`);
const manifest=join(directory,`mycar-${id}.json`);
const env={...process.env,PGPASSWORD:process.env.SUPABASE_DB_PASSWORD,PGSSLMODE:'verify-full',PGSSLROOTCERT:resolve(process.env.SUPABASE_DB_CA_FILE)};
const run=(name,args)=>new Promise((done,reject)=>{
  const child=spawn(executable(name),args,{env,windowsHide:true,stdio:'ignore'});
  child.once('error',error=>reject(new Error(`${name} no está disponible: ${error.code||error.message}`)));
  child.once('exit',code=>code===0?done():reject(new Error(`${name} terminó con código ${code}. No se publicó ningún respaldo.`)));
});
try{
  await run('pg_dump',[
    '--host',process.env.SUPABASE_DB_HOST,
    '--port',process.env.SUPABASE_DB_PORT||'5432',
    '--username',process.env.SUPABASE_DB_USER,
    '--dbname',process.env.SUPABASE_DB_NAME||'postgres',
    '--schema',schema,'--format=custom','--no-owner','--no-acl','--no-password',
    '--file',archive,
  ]);
  await run('pg_restore',['--list',archive]);
  const bytes=(await stat(archive)).size;
  if(bytes<1024)throw new Error('El archivo de respaldo está vacío o incompleto.');
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(archive))hash.update(chunk);
  const evidence={project:expectedProject,schema,createdAt:new Date().toISOString(),bytes,sha256:hash.digest('hex'),archive,archiveReadable:true,restoreRehearsed:false};
  await writeFile(manifest,JSON.stringify(evidence,null,2)+'\n',{mode:0o600,flag:'wx'});
  console.log(JSON.stringify({status:'backup-created',manifest,bytes,sha256:evidence.sha256,restoreRehearsed:false}));
}catch(error){
  await rm(archive,{force:true});
  throw error;
}

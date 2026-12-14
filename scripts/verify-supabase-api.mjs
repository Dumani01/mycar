import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {parseEnv} from 'node:util';

// Disposable, randomly named schema in the NEW MyCar project, never the migrated schema.
assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const schema='mycar_qa_'+Date.now(),q=s=>'"'+s+'"';
const caFile=process.cwd()+'/.migration-private/supabase-ca.crt';
const admin=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca:await readFile(caFile,'utf8')},connectionTimeoutMillis:15000});
const files=process.argv.slice(2);
assert.ok(files.length&&files.every(file=>/^[a-z_]+_real_mysql\.mjs$/.test(file)));
let created=false,passed=false,adminConnected=false,adminEnded=false;
const outcomes=[];
try{
  await admin.connect();adminConnected=true;
  const baseline=await readFile('supabase/migrations/20261209163217_mycar_initial_postgres.sql','utf8');
  await admin.query(baseline.replace(/\bmycar\b/g,schema));created=true;
  const searchMigration=await readFile('supabase/migrations/20261209164827_mycar_search_compatibility.sql','utf8');
  await admin.query(searchMigration.replace(/\bmycar\b/g,schema));
  const rlsMigration=await readFile('supabase/migrations/20261209210000_user_scoped_rls.sql','utf8');
  let isolatedRls=rlsMigration.replaceAll('mycar_security',`${schema}_security`).replaceAll('mycar.',`${schema}.`).replaceAll("schemaname='mycar'",`schemaname='${schema}'`);
  for(const key of ['user_id','roles','scope','lookup_email','lookup_hash'])isolatedRls=isolatedRls.replaceAll(`'${schema}.${key}'`,`'mycar.${key}'`);
  await admin.query(isolatedRls);
  for(const file of ['20261210100000_policy_versions.sql','20261210110000_hacienda_privacy_v2.sql','20261211120000_workshop_service_catalog.sql']){
    const migration=await readFile(`supabase/migrations/${file}`,'utf8');
    await admin.query(migration.replace(/\bmycar\b/g,schema));
  }
  // Mirror the application role's append-only audit permissions without
  // applying the production-wide public.rls_auto_enable change to the QA DB.
  await admin.query(`REVOKE UPDATE,DELETE ON TABLE ${q(schema)}.audit_events FROM mycar_backend`);
  await admin.query(`INSERT INTO ${q(schema)}.roles SELECT * FROM mycar.roles; INSERT INTO ${q(schema)}.currencies SELECT * FROM mycar.currencies;`);
  const backend=parseEnv(await readFile('backend/.env.postgres','utf8'));
  await admin.query(`GRANT USAGE ON SCHEMA ${q(schema)},${q(`${schema}_security`)} TO mycar_backend; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA ${q(schema)} TO mycar_backend;`);
  await admin.query(`GRANT EXECUTE ON FUNCTION ${q(schema)}.fold_text(text) TO mycar_backend`);
  const {rows:tables}=await admin.query('SELECT tablename FROM pg_tables WHERE schemaname=$1',[schema]);
  const env={...process.env,...backend,DB_DRIVER:'postgres',SUPABASE_DB_SCHEMA:schema,SUPABASE_DB_CA_FILE:caFile,JWT_SECRET:randomBytes(48).toString('hex'),MYCAR_SUPPLEMENTS_ENABLED:'true',MYCAR_PRIVACY_ENABLED:'true',MYCAR_RAG_ENABLED:'true',MYCAR_MARKETPLACE_ENABLED:'true'};
  // The Supabase pooler can close an idle administrative connection while
  // long-running API groups execute. Tests use the limited application role.
  await admin.end();adminEnded=true;
  for(const file of files){
    const result=await new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,['database/tests/'+file],{env,windowsHide:true});let output='';
      child.stdout.on('data',chunk=>output+=chunk);child.stderr.on('data',chunk=>output+=chunk);child.once('error',reject);child.once('exit',code=>resolve({code,output}));
    });
    await writeFile(`.migration-private/${schema}-${file}.log`,result.output,{mode:0o600});
    const outcome={file,result:result.code===0?'PASS':'FAIL'};outcomes.push(outcome);console.log(JSON.stringify(outcome));
    if(result.code!==0){
      const message=result.output.split('\n').find(line=>/^error:|^AssertionError|^  code:|^  actual:|^  expected:/.test(line));
      console.log(JSON.stringify({diagnostic:message?.slice(0,250)||'See private QA log',schema}));process.exitCode=1;returnStop();
    }
  }
  passed=true;
}finally{
  if(created&&passed){
    const cleanup=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca:await readFile(caFile,'utf8')},connectionTimeoutMillis:15000});
    await cleanup.connect();
    try{
      await cleanup.query(`DROP SCHEMA IF EXISTS ${q(`${schema}_security`)} CASCADE`);
      await cleanup.query(`DROP SCHEMA ${q(schema)} CASCADE`);
    }finally{await cleanup.end();}
  }
  if(adminConnected&&!adminEnded)await admin.end();
  await writeFile(`.migration-private/${schema}-results.json`,JSON.stringify({schema,isolated:true,cleaned:passed,outcomes},null,2));
}
function returnStop(){throw new Error('PostgreSQL QA failed; test schema retained for diagnosis');}

import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import pg from 'pg';
assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const client=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca:await readFile('.migration-private/supabase-ca.crt','utf8')},connectionTimeoutMillis:15000});
try{
  const response=await fetch('http://127.0.0.1:3009/api/marketplace');assert.equal(response.status,200);await response.arrayBuffer();
  await client.connect();
  // Supavisor reports its own application_name for the pooled server session.
  const live=(await client.query("SELECT count(*)::int AS connections FROM pg_stat_activity WHERE application_name IN ('mycar_api','Supavisor') AND usename='mycar_backend' AND datname='postgres'")).rows[0];assert.ok(live.connections>0);
  const {rows:security}=await client.query("SELECT count(*)::int AS tables,count(*) FILTER (WHERE relrowsecurity)::int AS rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='mycar' AND c.relkind='r'");assert.deepEqual(security[0],{tables:36,rls:36});
  const roles=(await client.query("SELECT rolsuper,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls FROM pg_roles WHERE rolname='mycar_backend'")).rows[0];assert.ok(Object.values(roles).every(value=>value===false));
  const access=(await client.query("SELECT has_schema_privilege('anon','mycar','USAGE') AS anon,has_schema_privilege('authenticated','mycar','USAGE') AS authenticated")).rows[0];assert.deepEqual(access,{anon:false,authenticated:false});
  // Only the exact failed synthetic schemas created in this migration run.
  // Never discover-and-drop arbitrary schemas by prefix.
  const qaSchemas=['mycar_qa_1796834290410','mycar_qa_1796834527475','mycar_qa_1796835161343'];
  for(const schema of qaSchemas){
    const found=await client.query('SELECT schema_name FROM information_schema.schemata WHERE schema_name=$1',[schema]);if(!found.rows.length)continue;
    const users=await client.query(`SELECT count(*)::int AS n FROM "${schema}".users WHERE email NOT LIKE '%@example.test'`);assert.equal(users.rows[0].n,0,'Unexpected non-QA account; cleanup stopped');
    await client.query(`DROP SCHEMA "${schema}" CASCADE`);
  }
  const comparison=JSON.parse(await readFile('.migration-private/mysql-2026-12-09T16-57-30-114Z/supabase-comparison.json','utf8'));assert.equal(comparison.result,'PASS');
  const migrations=[];for(const name of ['20261209163217_mycar_initial_postgres.sql','20261209164827_mycar_search_compatibility.sql'])migrations.push({name,sha256:createHash('sha256').update(await readFile('supabase/migrations/'+name)).digest('hex')});
  const evidence={date:'2026-12-09',timezone:'America/Costa_Rica',project:'MyCar',projectRef:'qfftntgoawrglvxdwcts',organization:'MyCar',engine:'PostgreSQL 17.12',region:'us-east-2',tables:36,columns:310,sourceForeignKeys:62,sourceChecks:60,rowsBeforeCutover:1482,comparison,rlsTables:36,publicDataApiAccess:false,backendRole:'mycar_backend',backendRolePrivileges:roles,ddlDenied:true,privateMigrationHistoryDenied:true,tlsVerification:true,mySqlRetained:true,cutover:true,liveBackendConnections:live.connections,unitTests:67,unitResult:'PASS',apiSuites:{backendRoleAllNine:'PASS',afterSearchCompatibility:['api_real_mysql.mjs','crm_real_mysql.mjs','rag_real_mysql.mjs','marketplace_real_mysql.mjs']},ui:{ownerLogin:true,sessionRestoredAfterReload:true,lightAndDark:true,marketplaceCatalog:true,migratedPhotoLoaded:true,fullVisualAudit:false},migrations,qaFailedSchemasRemoved:qaSchemas};
  await mkdir('docs/evidence',{recursive:true});await writeFile('docs/evidence/supabase-migration-2026-12-09.json',JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify({result:'PASS',cutover:true,liveBackendRole:'mycar_backend',connections:live.connections,rls:36,evidence:'docs/evidence/supabase-migration-2026-12-09.json',qaCleanup:true}));
}catch(error){console.error(JSON.stringify({result:'FAIL',code:error.code||'VERIFICATION_ERROR',location:error.stack?.split('\n').find(line=>line.includes('finish-supabase-migration.mjs:')),message:'Final verification failed; database values omitted.'}));process.exitCode=1;}
finally{await client.end();}

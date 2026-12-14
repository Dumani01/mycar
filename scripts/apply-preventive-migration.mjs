import {readFile} from 'node:fs/promises';
import pg from 'pg';

if(process.env.SUPABASE_PROJECT_REF!=='qfftntgoawrglvxdwcts')throw new Error('MyCar project reference required');
const client=new pg.Client({
  host:process.env.SUPABASE_DB_HOST,
  port:Number(process.env.SUPABASE_DB_PORT||5432),
  user:process.env.SUPABASE_DB_USER,
  password:process.env.SUPABASE_DB_PASSWORD,
  database:process.env.SUPABASE_DB_NAME||'postgres',
  ssl:{rejectUnauthorized:true,ca:await readFile('.migration-private/supabase-ca.crt','utf8')},
  connectionTimeoutMillis:15000,
});
let transaction=false;
try{
  await client.connect();
  await client.query('BEGIN');transaction=true;
  await client.query(await readFile('supabase/migrations/20261214120000_preventive_plans.sql','utf8'));
  const {rows}=await client.query("SELECT c.relrowsecurity AS rls,has_table_privilege('mycar_backend','mycar.preventive_plans','SELECT,INSERT,UPDATE,DELETE') AS granted FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='mycar' AND c.relname='preventive_plans'");
  if(rows.length!==1||rows[0].rls!==true||rows[0].granted!==true)throw new Error('Preventive table security verification failed');
  await client.query('COMMIT');transaction=false;
  console.log(JSON.stringify({result:'PASS',project:'MyCar',migration:'20261214120000_preventive_plans.sql',rls:true,backendGrant:true}));
}catch(error){
  if(transaction)await client.query('ROLLBACK').catch(()=>{});
  console.error(JSON.stringify({result:'FAIL',code:error.code||'MIGRATION_FAILED'}));
  process.exitCode=1;
}finally{await client.end().catch(()=>{});}

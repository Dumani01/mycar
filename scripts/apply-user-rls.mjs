import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';

assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const file='20261209210000_user_scoped_rls.sql',sql=await readFile(`supabase/migrations/${file}`,'utf8');
const client=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca:await readFile('.migration-private/supabase-ca.crt','utf8')},connectionTimeoutMillis:15000});
let transaction=false;
try{
  await client.connect();
  const existing=await client.query('SELECT version FROM mycar_migration.history WHERE version=$1',[file]);
  assert.equal(existing.rows.length,0,'Migration already applied; no changes made');
  const before=await client.query("SELECT count(*)::int AS count FROM pg_policies WHERE schemaname='mycar' AND policyname='backend_access' AND cmd='ALL' AND qual='true' AND with_check='true'");
  assert.equal(before.rows[0].count,36,'Expected the audited broad-policy baseline');
  await client.query('BEGIN');transaction=true;
  await client.query(sql);
  const checks=await client.query(`
    SELECT count(DISTINCT t.relname)::int AS tables,
      count(DISTINCT t.relname) FILTER (WHERE t.relrowsecurity)::int AS rls,
      count(DISTINCT p.tablename) FILTER (WHERE p.policyname='backend_access' AND p.cmd='ALL' AND p.qual='true' AND p.with_check='true')::int AS broad,
      count(DISTINCT p.tablename) FILTER (WHERE p.schemaname='mycar')::int AS protected
    FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace
    LEFT JOIN pg_policies p ON p.schemaname=n.nspname AND p.tablename=t.relname
    WHERE n.nspname='mycar' AND t.relkind='r'`);
  assert.deepEqual(checks.rows[0],{tables:36,rls:36,broad:0,protected:36});
  const helperAccess=await client.query("SELECT has_schema_privilege('mycar_backend','mycar_security','USAGE') AS schema_usage,has_function_privilege('mycar_backend','mycar_security.is_staff()','EXECUTE') AS helper_execute,has_function_privilege('anon','mycar_security.is_staff()','EXECUTE') AS anon_execute");
  assert.deepEqual(helperAccess.rows[0],{schema_usage:true,helper_execute:true,anon_execute:false});
  await client.query('INSERT INTO mycar_migration.history (version,migration_sha256,source_schema_sha256,source_snapshot_at,source_rows) SELECT $1,$2,source_schema_sha256,source_snapshot_at,source_rows FROM mycar_migration.history ORDER BY applied_at LIMIT 1',[file,createHash('sha256').update(sql).digest('hex')]);
  await client.query('COMMIT');transaction=false;
  console.log(JSON.stringify({result:'PASS',migration:file,...checks.rows[0],helperAccess:helperAccess.rows[0]}));
}catch(error){if(transaction)await client.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({result:'FAIL',code:error.code||'RLS_MIGRATION_FAILED',message:error.code?'RLS transaction rolled back; details omitted.':error.message}));process.exitCode=1;}
finally{await client.end();}

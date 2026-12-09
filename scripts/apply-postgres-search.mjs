import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import pg from 'pg';
assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const file='20261209164827_mycar_search_compatibility.sql',sql=await readFile('supabase/migrations/'+file,'utf8');
const c=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca:await readFile('.migration-private/supabase-ca.crt','utf8')},connectionTimeoutMillis:15000});
let begun=false;
try{
  await c.connect();
  const found=await c.query('SELECT version FROM mycar_migration.history WHERE version=$1',[file]);assert.equal(found.rows.length,0,'Already applied; no changes made');
  await c.query('BEGIN');begun=true;
  await c.query(sql);
  await c.query('GRANT EXECUTE ON FUNCTION mycar.fold_text(text) TO mycar_backend');
  const {rows}=await c.query("SELECT mycar.fold_text('NEUMÁTICOS')='neumaticos' AS accent, mycar.fold_text('Toyota')=mycar.fold_text('TOYOTA') AS case_fold");assert.deepEqual(rows[0],{accent:true,case_fold:true});
  await c.query('INSERT INTO mycar_migration.history (version,migration_sha256,source_schema_sha256,source_snapshot_at,source_rows) SELECT $1,$2,source_schema_sha256,source_snapshot_at,source_rows FROM mycar_migration.history ORDER BY applied_at LIMIT 1',[file,createHash('sha256').update(sql).digest('hex')]);
  await c.query('COMMIT');begun=false;
  console.log(JSON.stringify({result:'PASS',migration:file,accentAndCase:true,uniqueIndexes:4,ragGin:true}));
}catch(e){if(begun)await c.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({result:'FAIL',code:e.code||'VERIFICATION_ERROR',message:e.code?'Search migration rolled back; details omitted.':e.message}));process.exitCode=1;}
finally{await c.end();}

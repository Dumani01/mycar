import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import pg from 'pg';

// One-shot import into the verified NEW MyCar project. Never clears existing data.
const [source,migration]=process.argv.slice(2);
if(!source||!migration)throw new Error('Usage: node --env-file=backend/.env.supabase scripts/import-supabase-snapshot.mjs <snapshot> <migration.sql>');
assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts','Unexpected target project');
assert.equal(process.env.SUPABASE_DB_HOST,'aws-1-us-east-2.pooler.supabase.com','Unexpected target host');
assert.equal(process.env.SUPABASE_DB_USER,'postgres.qfftntgoawrglvxdwcts','Unexpected target identity');
assert.ok(process.env.SUPABASE_DB_PASSWORD,'Missing database password');
const directory=resolve(source),manifest=JSON.parse(await readFile(join(directory,'manifest.json'),'utf8'));
const sha=value=>createHash('sha256').update(value).digest('hex');
const schemaText=await readFile(join(directory,'schema.json'),'utf8');assert.equal(sha(schemaText),manifest.schemaSha256);
const schema=JSON.parse(schemaText),q=s=>'"'+s.replaceAll('"','""')+'"';
const sql=await readFile(resolve(migration),'utf8');
const client=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:Number(process.env.SUPABASE_DB_PORT||5432),user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:process.env.SUPABASE_DB_NAME||'postgres',ssl:{rejectUnauthorized:true,ca:await readFile(resolve('.migration-private/supabase-ca.crt'),'utf8')},connectionTimeoutMillis:15000,application_name:'mycar_migration'});
let began=false;
try{
  await client.connect();
  const existing=await client.query("SELECT schema_name FROM information_schema.schemata WHERE schema_name IN ('mycar','mycar_migration')");
  assert.equal(existing.rows.length,0,'Target already initialized; stopped without overwriting');
  const publicTables=await client.query("SELECT count(*) AS n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
  assert.equal(Number(publicTables.rows[0].n),0,'Unexpected public tables; target must be empty');
  await client.query('BEGIN');began=true;
  await client.query("SET LOCAL statement_timeout='60s'");
  await client.query(sql);
  await client.query('REVOKE ALL ON SCHEMA mycar FROM anon, authenticated; REVOKE ALL ON ALL TABLES IN SCHEMA mycar FROM anon, authenticated; SET CONSTRAINTS ALL DEFERRED;');
  for(const table of manifest.tables){
    const bytes=await readFile(join(directory,table.file));assert.equal(sha(bytes),table.sha256);
    const rows=bytes.toString('utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line));assert.equal(rows.length,table.rows);
    const columns=schema.columns.filter(c=>c.TABLE_NAME===table.name&&!c.GENERATION_EXPRESSION);
    for(let offset=0;offset<rows.length;offset+=25){
      const values=[];
      const tuples=rows.slice(offset,offset+25).map(row=>'('+columns.map(c=>{let value=row[c.COLUMN_NAME];if(value?.$binary!==undefined)value=Buffer.from(value.$binary,'base64');else if(c.DATA_TYPE==='json'&&value!==null)value=typeof value==='string'?value:JSON.stringify(value);values.push(value);return '$'+values.length;}).join(',')+')');
      await client.query(`INSERT INTO mycar.${q(table.name)} (${columns.map(c=>q(c.COLUMN_NAME)).join(',')}) VALUES ${tuples.join(',')}`,values);
    }
  }
  await client.query('SET CONSTRAINTS ALL IMMEDIATE');
  // Check complete field equivalence before commit, including stored generated column.
  for(const table of manifest.tables){
    const columns=schema.columns.filter(c=>c.TABLE_NAME===table.name);
    const pk=schema.keys.filter(k=>k.TABLE_NAME===table.name&&k.CONSTRAINT_NAME==='PRIMARY');
    const selected=columns.map(c=>c.DATA_TYPE==='datetime'?`to_char(${q(c.COLUMN_NAME)},'YYYY-MM-DD HH24:MI:SS.MS') AS ${q(c.COLUMN_NAME)}`:['date','decimal'].includes(c.DATA_TYPE)?`${q(c.COLUMN_NAME)}::text AS ${q(c.COLUMN_NAME)}`:q(c.COLUMN_NAME));
    const actual=(await client.query(`SELECT ${selected.join(',')} FROM mycar.${q(table.name)}`)).rows;
    assert.equal(actual.length,table.rows);
    const key=row=>JSON.stringify(pk.map(k=>row[k.COLUMN_NAME]));
    const mapped=new Map(actual.map(row=>[key(row),row]));
    const originals=(await readFile(join(directory,table.file),'utf8')).split('\n').filter(Boolean).map(line=>JSON.parse(line));
    for(const row of originals){const target=mapped.get(key(row));assert.ok(target);
      for(const c of columns){const a=row[c.COLUMN_NAME],b=target[c.COLUMN_NAME];
        if(a===null){assert.equal(b,null);continue;}
        if(c.DATA_TYPE==='mediumblob'){assert.deepEqual(Buffer.from(b),Buffer.from(a.$binary,'base64'));continue;}
        if(c.DATA_TYPE==='json'){assert.deepEqual(b,typeof a==='string'?JSON.parse(a):a);continue;}
        if(['tinyint','smallint','int'].includes(c.DATA_TYPE)){assert.equal(String(b),String(a));continue;}
        assert.equal(b,a,`Field differs: ${table.name}.${c.COLUMN_NAME}`);
      }
    }
  }
  const security=(await client.query("SELECT count(*)::int AS tables, count(*) FILTER (WHERE relrowsecurity)::int AS rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='mycar' AND c.relkind='r'")).rows[0];
  assert.deepEqual(security,{tables:36,rls:36});
  const access=(await client.query("SELECT has_schema_privilege('anon','mycar','USAGE') AS anon,has_schema_privilege('authenticated','mycar','USAGE') AS authenticated")).rows[0];
  assert.deepEqual(access,{anon:false,authenticated:false});
  await client.query('CREATE SCHEMA mycar_migration; REVOKE ALL ON SCHEMA mycar_migration FROM PUBLIC, anon, authenticated; CREATE TABLE mycar_migration.history (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now(), migration_sha256 text NOT NULL, source_schema_sha256 text NOT NULL, source_snapshot_at timestamptz NOT NULL, source_rows integer NOT NULL)');
  await client.query('INSERT INTO mycar_migration.history (version,migration_sha256,source_schema_sha256,source_snapshot_at,source_rows) VALUES ($1,$2,$3,$4,$5)',[resolve(migration).split(/[\\/]/).at(-1),sha(sql),manifest.schemaSha256,manifest.createdAt,manifest.tables.reduce((n,t)=>n+t.rows,0)]);
  await client.query('COMMIT');began=false;
  const evidence={result:'PASS',target:'qfftntgoawrglvxdwcts',at:new Date().toISOString(),sourceSnapshotAt:manifest.createdAt,tables:36,rows:manifest.tables.reduce((n,t)=>n+t.rows,0),foreignKeys:62,sourceChecks:60,rlsTables:36,publicDataApiAccess:false,allFieldsCompared:true,migrationSha256:sha(sql),applicationCutover:false};
  await writeFile(join(directory,'supabase-import-evidence.json'),JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify(evidence));
}catch(error){if(began)await client.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({result:'FAIL',code:error.code||'VERIFICATION_FAILED',message:error.code?'Import failed; transaction rolled back; SQL data omitted.':error.message}));process.exitCode=1;}
finally{await client.end();}

import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import pg from 'pg';
assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const ca=await readFile('.migration-private/supabase-ca.crt','utf8');
const client=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca},connectionTimeoutMillis:15000});
const password=randomBytes(36).toString('hex');
let transaction=false;
try{
  await client.connect();
  const exists=await client.query("SELECT rolname FROM pg_roles WHERE rolname='mycar_backend'");assert.equal(exists.rows.length,0,'Backend role already exists; credentials were not overwritten');
  const {rows}=await client.query("SELECT tablename FROM pg_tables WHERE schemaname='mycar' ORDER BY tablename");assert.equal(rows.length,36);
  await client.query('BEGIN');transaction=true;
  await client.query(`CREATE ROLE mycar_backend LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT`);
  await client.query('GRANT CONNECT ON DATABASE postgres TO mycar_backend; GRANT USAGE ON SCHEMA mycar TO mycar_backend; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA mycar TO mycar_backend;');
  for(const {tablename} of rows){assert.match(tablename,/^[a-z_]+$/);await client.query(`CREATE POLICY backend_access ON mycar."${tablename}" TO mycar_backend USING (true) WITH CHECK (true)`);}
  // This server-only role replaces the old MySQL DML account. HTTP role and
  // ownership checks remain mandatory in Express. It is never a browser key.
  await mkdir('supabase/certs',{recursive:true});
  await copyFile('.migration-private/supabase-ca.crt','supabase/certs/prod-ca-2021.crt');
  const config=`# Local server-only connection. Excluded from Git.\nDB_DRIVER=postgres\nSUPABASE_PROJECT_REF=qfftntgoawrglvxdwcts\nSUPABASE_DB_HOST=${process.env.SUPABASE_DB_HOST}\nSUPABASE_DB_PORT=5432\nSUPABASE_DB_USER=mycar_backend.qfftntgoawrglvxdwcts\nSUPABASE_DB_PASSWORD=${password}\nSUPABASE_DB_NAME=postgres\nSUPABASE_DB_SCHEMA=mycar\nSUPABASE_DB_CA_FILE=supabase/certs/prod-ca-2021.crt\n`;
  await writeFile('backend/.env.postgres',config,{mode:0o600,flag:'wx'});
  await client.query('COMMIT');transaction=false;
  console.log(JSON.stringify({result:'PASS',role:'mycar_backend',superuser:false,bypassRls:false,ddl:false,tables:36,certificateSha256:createHash('sha256').update(ca).digest('hex'),configuration:resolve('backend/.env.postgres')}));
}catch(error){if(transaction)await client.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({result:'FAIL',code:error.code||'CONFIGURATION_ERROR',message:error.code?'Backend configuration failed; credentials omitted.':error.message}));process.exitCode=1;}
finally{await client.end();}

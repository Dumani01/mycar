import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {parseEnv} from 'node:util';
import {createPostgresDatabase,withDatabaseContext} from '../backend/postgres.mjs';

assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const ca=await readFile('.migration-private/supabase-ca.crt','utf8');
const admin=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca},connectionTimeoutMillis:15000});
const runtime=parseEnv(await readFile('backend/.env.postgres','utf8'));
const db=createPostgresDatabase({...runtime,SUPABASE_DB_CA_FILE:'.migration-private/supabase-ca.crt'});
try{
  await admin.connect();
  const {rows:owners}=await admin.query("SELECT u.id,array_agg(ur.role_code ORDER BY ur.role_code) AS roles,count(v.id)::int AS vehicles FROM mycar.users u JOIN mycar.user_roles ur ON ur.user_id=u.id JOIN mycar.vehicles v ON v.owner_id=u.id WHERE ur.role_code='propietario' GROUP BY u.id ORDER BY u.id LIMIT 2");
  assert.equal(owners.length,2,'Need two existing vehicle owners to verify tenant isolation');
  const [unscoped]=await db.execute('SELECT id FROM vehicles');
  assert.equal(unscoped.length,0,'Private vehicle rows must be invisible without identity');
  for(const owner of owners){
    const [rows]=await withDatabaseContext({userId:owner.id,roles:owner.roles,scope:'user'},()=>db.execute('SELECT owner_id AS ownerId FROM vehicles'));
    assert.ok(rows.length>0);assert.ok(rows.every(row=>row.ownerId===owner.id),'Owner cannot see another account vehicle');
  }
  const [publicListings]=await withDatabaseContext({scope:'marketplace_public'},()=>db.execute('SELECT status FROM marketplace_listings'));
  assert.ok(publicListings.every(row=>row.status==='published'),'Public context returns only published listings');
  const {rows:[account]}=await admin.query('SELECT email FROM mycar.users WHERE id=$1',[owners[0].id]);
  const login=await withDatabaseContext({scope:'login',lookupEmail:account.email},()=>db.execute('SELECT u.id FROM users u LEFT JOIN user_roles r ON r.user_id=u.id WHERE u.email=? GROUP BY u.id',[account.email]));
  assert.equal(login[0].length,1,'Login lookup can read its matching account only');
  console.log(JSON.stringify({result:'PASS',ownersChecked:owners.length,unscopedVehicleRows:unscoped.length,publicListings:publicListings.length,loginLookupRows:login[0].length}));
}catch(error){console.error(JSON.stringify({result:'FAIL',code:error.code||'RLS_VERIFICATION_FAILED',message:error.code?'RLS check failed; query data omitted.':error.message}));process.exitCode=1;}
finally{await db.end();await admin.end();}

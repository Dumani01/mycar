import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createDatabase} from '../../backend/auth.mjs';
const db=createDatabase();assert.equal(db?.dialect,'postgres','Configura backend/.env.postgres');
try{
  const [[tables]]=await db.execute("SELECT COUNT(*) AS count FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='mycar' AND c.relkind='r'");assert.equal(tables.count,36);
  const [[columns]]=await db.execute("SELECT COUNT(*) AS count FROM information_schema.columns WHERE table_schema='mycar'");assert.equal(columns.count,310);
  const [[foreignKeys]]=await db.execute("SELECT COUNT(*) AS count FROM pg_catalog.pg_constraint c JOIN pg_catalog.pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='mycar' AND c.contype='f'");assert.equal(foreignKeys.count,62);
  const baseline=await readFile('supabase/migrations/20261209163217_mycar_initial_postgres.sql','utf8');
  const expectedChecks=(baseline.match(/\bCHECK\s*\(/g)||[]).length;
  const [[checks]]=await db.execute("SELECT COUNT(*) AS count FROM pg_catalog.pg_constraint c JOIN pg_catalog.pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='mycar' AND c.contype='c'");assert.equal(checks.count,expectedChecks);
  const [[rls]]=await db.execute("SELECT COUNT(*) AS count FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='mycar' AND c.relkind='r' AND c.relrowsecurity");assert.equal(rls.count,36);
  const [[fold]]=await db.execute('SELECT fold_text(?) AS folded',['NEUMÁTICOS']);assert.equal(fold.folded,'neumaticos');
  console.log(JSON.stringify({result:'PASS',driver:db.dialect,tables:36,columns:310,foreignKeys:62,checks:checks.count,sourceChecks:60,rls:36,normalizedText:true,baselineSha256:createHash('sha256').update(baseline).digest('hex')}));
}catch(error){console.error(JSON.stringify({result:'FAIL',code:error.code||'SCHEMA_MISMATCH'}));process.exitCode=1;}
finally{await db.end();}

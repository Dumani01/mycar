import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';

const [source,migration]=process.argv.slice(2);
if(!source||!migration)throw new Error('Usage: node scripts/verify-postgres-snapshot.mjs <snapshot-directory> <migration.sql>');
const directory=resolve(source),manifest=JSON.parse(await readFile(join(directory,'manifest.json'),'utf8'));
const schemaText=await readFile(join(directory,'schema.json'),'utf8');
const sha=value=>createHash('sha256').update(value).digest('hex');
assert.equal(sha(schemaText),manifest.schemaSha256);
const schema=JSON.parse(schemaText),q=s=>'"'+s.replaceAll('"','""')+'"';
const db=new PGlite();
let total=0;
try{
  await db.exec(await readFile(resolve(migration),'utf8'));
  for(const extra of process.argv.slice(4))await db.exec(await readFile(resolve(extra),'utf8'));
  await db.exec('BEGIN; SET CONSTRAINTS ALL DEFERRED;');
  for(const table of manifest.tables){
    const bytes=await readFile(join(directory,table.file));assert.equal(sha(bytes),table.sha256);
    const rows=bytes.toString('utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line));assert.equal(rows.length,table.rows);
    const columns=schema.columns.filter(c=>c.TABLE_NAME===table.name&&!c.GENERATION_EXPRESSION);
    for(const row of rows){
      const values=columns.map(c=>{const value=row[c.COLUMN_NAME];if(value?.$binary!==undefined)return Buffer.from(value.$binary,'base64');if(c.DATA_TYPE==='json'&&value!==null)return typeof value==='string'?value:JSON.stringify(value);return value;});
      await db.query(`INSERT INTO mycar.${q(table.name)} (${columns.map(c=>q(c.COLUMN_NAME)).join(',')}) VALUES (${values.map((_v,i)=>'$'+(i+1)).join(',')})`,values);
    }
    const result=await db.query(`SELECT COUNT(*) AS count FROM mycar.${q(table.name)}`);assert.equal(Number(result.rows[0].count),table.rows);total+=table.rows;
  }
  await db.exec('COMMIT;');
  const constraints=await db.query("SELECT count(*) AS count FROM information_schema.table_constraints WHERE table_schema='mycar' AND constraint_type='FOREIGN KEY'");
  assert.equal(Number(constraints.rows[0].count),62);
  // Compare every value, including JSON content, decimal scale, timestamps and BLOB bytes.
  for(const table of manifest.tables){
    const columns=schema.columns.filter(c=>c.TABLE_NAME===table.name);
    const pk=schema.keys.filter(k=>k.TABLE_NAME===table.name&&k.CONSTRAINT_NAME==='PRIMARY');
    const selected=columns.map(c=>c.DATA_TYPE==='datetime'?`to_char(${q(c.COLUMN_NAME)},'YYYY-MM-DD HH24:MI:SS.MS') AS ${q(c.COLUMN_NAME)}`:c.DATA_TYPE==='date'?`${q(c.COLUMN_NAME)}::text AS ${q(c.COLUMN_NAME)}`:c.DATA_TYPE==='decimal'?`${q(c.COLUMN_NAME)}::text AS ${q(c.COLUMN_NAME)}`:q(c.COLUMN_NAME));
    const actual=(await db.query(`SELECT ${selected.join(',')} FROM mycar.${q(table.name)}`)).rows;
    const key=row=>JSON.stringify(pk.map(k=>row[k.COLUMN_NAME]));
    const mapped=new Map(actual.map(row=>[key(row),row]));
    const originals=(await readFile(join(directory,table.file),'utf8')).split('\n').filter(Boolean).map(line=>JSON.parse(line));
    for(const row of originals){const target=mapped.get(key(row));assert.ok(target);
      for(const c of columns){let a=row[c.COLUMN_NAME],b=target[c.COLUMN_NAME];
        if(a===null){assert.equal(b,null);continue;}
        if(c.DATA_TYPE==='mediumblob'){assert.deepEqual(Buffer.from(b),Buffer.from(a.$binary,'base64'));continue;}
        if(c.DATA_TYPE==='json'){assert.deepEqual(b,typeof a==='string'?JSON.parse(a):a);continue;}
        if(['tinyint','smallint','int'].includes(c.DATA_TYPE)){assert.equal(String(b),String(a));continue;}
        assert.equal(b,a,`Value differs: ${table.name}.${c.COLUMN_NAME}`);
      }
    }
  }
  console.log(JSON.stringify({result:'PASS',engine:'PGlite (local; not hosted concurrency proof)',tables:manifest.tables.length,rows:total,foreignKeys:62,comparison:'Every field compared; source SHA-256 verified'}));
}catch(error){console.error(JSON.stringify({result:'FAIL',code:error.code||'SNAPSHOT_MISMATCH',message:'Local verification failed; private field values omitted.'}));process.exitCode=1;}
finally{await db.close();}

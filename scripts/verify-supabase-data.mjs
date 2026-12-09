import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import pg from 'pg';
assert.equal(process.env.SUPABASE_PROJECT_REF,'qfftntgoawrglvxdwcts');
const directory=resolve(process.argv[2]),manifest=JSON.parse(await readFile(join(directory,'manifest.json'),'utf8'));
const schemaText=await readFile(join(directory,'schema.json'),'utf8'),sha=value=>createHash('sha256').update(value).digest('hex');
assert.equal(sha(schemaText),manifest.schemaSha256);
const schema=JSON.parse(schemaText),q=s=>'"'+s.replaceAll('"','""')+'"';
const ca=await readFile(process.env.SUPABASE_DB_CA_FILE||'.migration-private/supabase-ca.crt','utf8');
const c=new pg.Client({host:process.env.SUPABASE_DB_HOST,port:5432,user:process.env.SUPABASE_DB_USER,password:process.env.SUPABASE_DB_PASSWORD,database:'postgres',ssl:{rejectUnauthorized:true,ca},connectionTimeoutMillis:15000});
let transaction=false;
try{
  await c.connect();await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');transaction=true;
  for(const table of manifest.tables){
    const bytes=await readFile(join(directory,table.file));assert.equal(sha(bytes),table.sha256);
    const original=bytes.toString('utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line));
    const columns=schema.columns.filter(col=>col.TABLE_NAME===table.name),pk=schema.keys.filter(k=>k.TABLE_NAME===table.name&&k.CONSTRAINT_NAME==='PRIMARY');
    const selected=columns.map(col=>col.DATA_TYPE==='datetime'?`to_char(${q(col.COLUMN_NAME)},'YYYY-MM-DD HH24:MI:SS.MS') AS ${q(col.COLUMN_NAME)}`:['date','decimal'].includes(col.DATA_TYPE)?`${q(col.COLUMN_NAME)}::text AS ${q(col.COLUMN_NAME)}`:q(col.COLUMN_NAME));
    const actual=(await c.query(`SELECT ${selected.join(',')} FROM mycar.${q(table.name)}`)).rows;
    assert.equal(actual.length,table.rows);assert.equal(original.length,table.rows);
    const key=row=>JSON.stringify(pk.map(k=>row[k.COLUMN_NAME])),byKey=new Map(actual.map(row=>[key(row),row]));
    for(const row of original){const target=byKey.get(key(row));assert.ok(target);
      for(const col of columns){const a=row[col.COLUMN_NAME],b=target[col.COLUMN_NAME];
        if(a===null){assert.equal(b,null);continue;}
        if(col.DATA_TYPE==='mediumblob'){assert.deepEqual(Buffer.from(b),Buffer.from(a.$binary,'base64'));continue;}
        if(col.DATA_TYPE==='json'){assert.deepEqual(b,typeof a==='string'?JSON.parse(a):a);continue;}
        if(['tinyint','smallint','int'].includes(col.DATA_TYPE)){assert.equal(String(b),String(a));continue;}
        assert.equal(b,a);
      }
    }
  }
  await c.query('COMMIT');transaction=false;
  const evidence={result:'PASS',target:'qfftntgoawrglvxdwcts',at:new Date().toISOString(),snapshotAt:manifest.createdAt,tables:36,rows:manifest.tables.reduce((n,t)=>n+t.rows,0),comparison:'All fields, JSON, decimals, literal dates and photo bytes',readOnly:true};
  await writeFile(join(directory,'supabase-comparison.json'),JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence));
}catch(e){if(transaction)await c.query('ROLLBACK').catch(()=>{});console.error(JSON.stringify({result:'FAIL',code:e.code||'DATA_MISMATCH',message:'Comparison failed; row values and credentials omitted. Do not cut over.'}));process.exitCode=1;}
finally{await c.end();}

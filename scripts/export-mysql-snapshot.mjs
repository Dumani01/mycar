import mysql from 'mysql2/promise';
import {mkdir,writeFile,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';

// Read-only source export. No credentials or personal rows are written to stdout.
// Keep dateStrings: historic DATETIME values contain mixed local/UTC provenance.
const directory=resolve('.migration-private',`mysql-${new Date().toISOString().replace(/[:.]/g,'-')}`);
const quote=value=>'`'+String(value).replaceAll('`','``')+'`';
const hash=value=>createHash('sha256').update(value).digest('hex');
let db;
try{
  db=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,serverPublicKey:process.env.DB_SERVER_PUBLIC_KEY?.replace(/\\n/g,'\n'),dateStrings:true,supportBigNumbers:true,bigNumberStrings:true,decimalNumbers:false,jsonStrings:true});
  const [tables]=await db.execute("SELECT TABLE_NAME AS name, ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME");
  if(tables.length!==36||tables.some(t=>t.engine!=='InnoDB'))throw new Error('Source must contain the 36 expected InnoDB tables; export stopped.');
  const [columns]=await db.execute('SELECT * FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION');
  const [keys]=await db.execute('SELECT * FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,CONSTRAINT_NAME,ORDINAL_POSITION');
  const [indexes]=await db.execute('SELECT * FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX');
  const [checks]=await db.execute('SELECT t.TABLE_NAME,c.CONSTRAINT_NAME,c.CHECK_CLAUSE FROM information_schema.CHECK_CONSTRAINTS c JOIN information_schema.TABLE_CONSTRAINTS t ON t.CONSTRAINT_SCHEMA=c.CONSTRAINT_SCHEMA AND t.CONSTRAINT_NAME=c.CONSTRAINT_NAME WHERE c.CONSTRAINT_SCHEMA=DATABASE() ORDER BY t.TABLE_NAME,c.CONSTRAINT_NAME');
  const [timezone]=await db.query('SELECT @@session.time_zone AS session_zone, @@system_time_zone AS system_zone, TIMESTAMPDIFF(SECOND,UTC_TIMESTAMP(),NOW()) AS offset_seconds');
  await mkdir(directory,{recursive:true,mode:0o700});
  const schema={tables,columns,keys,indexes,checks};
  const schemaText=JSON.stringify(schema,null,2)+'\n';
  await writeFile(join(directory,'schema.json'),schemaText,{mode:0o600,flag:'wx'});
  await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
  await db.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
  const manifest={format:1,createdAt:new Date().toISOString(),project:'MyCar',sourceEngine:'mysql',timezone:timezone[0],datePolicy:'Preserve literal DATETIME; no global timezone correction',schemaSha256:hash(schemaText),tables:[]};
  let ddl='-- MyCar source definitions; data is stored separately as typed JSONL.\n';
  for(const {name} of tables){
    const [definition]=await db.query(`SHOW CREATE TABLE ${quote(name)}`);
    ddl+=definition[0]['Create Table']+';\n\n';
    const primary=keys.filter(k=>k.TABLE_NAME===name&&k.CONSTRAINT_NAME==='PRIMARY').map(k=>quote(k.COLUMN_NAME));
    if(!primary.length)throw new Error('A source table has no primary key.');
    const [rows]=await db.query(`SELECT * FROM ${quote(name)} ORDER BY ${primary.join(',')}`);
    const file=name+'.jsonl',handle=await open(join(directory,file),'wx',0o600),digest=createHash('sha256');
    let bytes=0;
    try{for(const row of rows){const encoded=JSON.stringify(row,(_key,value)=>value?.type==='Buffer'&&Array.isArray(value.data)?{$binary:Buffer.from(value.data).toString('base64')}:value)+'\n';digest.update(encoded);bytes+=Buffer.byteLength(encoded);await handle.write(encoded);}}
    finally{await handle.close();}
    manifest.tables.push({name,file,rows:rows.length,bytes,sha256:digest.digest('hex')});
  }
  await db.rollback();
  await writeFile(join(directory,'source-schema.sql'),ddl,{mode:0o600,flag:'wx'});
  await writeFile(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{mode:0o600,flag:'wx'});
  console.log(JSON.stringify({result:'PASS',directory,tables:manifest.tables.length,rows:manifest.tables.reduce((n,t)=>n+t.rows,0),schemaSha256:manifest.schemaSha256}));
}catch(error){console.error(JSON.stringify({result:'FAIL',code:error.code||'EXPORT_ERROR',message:error.code?'Source export failed; no credentials logged.':error.message}));process.exitCode=1;}
finally{await db?.end();}
